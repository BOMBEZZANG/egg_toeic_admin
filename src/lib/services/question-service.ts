import { adminDb, isFirebaseConfigured } from '@/lib/firebase/admin';
import { Question, QuestionHistory, FilterOptions, BulkImportResult } from '@/types/question';
import { questionSchema } from '@/lib/validations/question';

export class QuestionService {
  private db = adminDb();
  private useMockData = !isFirebaseConfigured();

  async getQuestions(filters: FilterOptions = {}): Promise<Question[]> {
    // Return mock data if Firebase is not configured
    if (this.useMockData || !this.db) {
      return this.getMockQuestions(filters);
    }

    try {
      // If no mode filter is specified, query all collections (Part 5 + Part 6)
      if (!filters.mode) {
        const [examSnapshot, practiceSnapshot, part6ExamSnapshot, part6PracticeSnapshot] = await Promise.all([
          this.db.collection('examQuestions').get(),
          this.db.collection('practiceQuestions').get(),
          this.db.collection('part6examQuestions').get(),
          this.db.collection('part6practiceQuestions').get()
        ]);

        const examQuestions = examSnapshot.docs.map(doc => this.mapDocToQuestion(doc));

        const practiceQuestions = practiceSnapshot.docs.map(doc => this.mapDocToQuestion(doc));
        const part6ExamQuestions = part6ExamSnapshot.docs.map(doc => this.mapDocToQuestion(doc));
        const part6PracticeQuestions = part6PracticeSnapshot.docs.map(doc => this.mapDocToQuestion(doc));

        const allQuestions = [...examQuestions, ...practiceQuestions, ...part6ExamQuestions, ...part6PracticeQuestions];

        // Apply filters in memory
        return this.applyFiltersInMemory(allQuestions, filters);
      }

      // Query both Part 5 and Part 6 collections for the specified mode
      const part5Collection = filters.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
      const part6Collection = filters.mode === 'exam' ? 'part6examQuestions' : 'part6practiceQuestions';

      // Query both collections in parallel
      const [part5Snapshot, part6Snapshot] = await Promise.all([
        this.buildQuery(this.db.collection(part5Collection), filters).get(),
        this.buildQuery(this.db.collection(part6Collection), filters).get()
      ]);

      const questions = [
        ...part5Snapshot.docs.map(doc => this.mapDocToQuestion(doc)),
        ...part6Snapshot.docs.map(doc => this.mapDocToQuestion(doc))
      ];

      // Apply search filter in memory (since Firestore doesn't support full-text search)
      if (filters.search) {
        const searchTerm = filters.search.toLowerCase();
        return questions.filter(question =>
          question.questionText.toLowerCase().includes(searchTerm) ||
          question.explanation.toLowerCase().includes(searchTerm) ||
          question.tags.some(tag => tag.toLowerCase().includes(searchTerm))
        );
      }

      return questions;
    } catch (error) {
      console.error('Error fetching questions:', error);
      throw new Error('Failed to fetch questions');
    }
  }

  // Helper method to build query with filters
  private buildQuery(query: any, filters: FilterOptions): any {
    let builtQuery = query;

    // Apply status filter
    if (filters.status) {
      builtQuery = builtQuery.where('status', '==', filters.status);
    }

    // Apply difficulty level filter
    if (filters.difficultyLevel) {
      builtQuery = builtQuery.where('difficultyLevel', '==', filters.difficultyLevel);
    }

    // Apply question type filter
    if (filters.questionType) {
      builtQuery = builtQuery.where('questionType', '==', filters.questionType);
    }

    // Apply tags filter (array-contains for any of the tags)
    if (filters.tags && filters.tags.length > 0) {
      builtQuery = builtQuery.where('tags', 'array-contains-any', filters.tags);
    }

    // Apply ordering and pagination
    builtQuery = builtQuery.orderBy('updatedAt', 'desc');

    if (filters.offset) {
      builtQuery = builtQuery.offset(filters.offset);
    }

    if (filters.limit) {
      builtQuery = builtQuery.limit(filters.limit);
    }

    return builtQuery;
  }

  // Helper method to map Firestore document to Question object
  private mapDocToQuestion(doc: any): Question {
    const data = doc.data();
    const id = doc.id;

    // Auto-detect part based on ID prefix
    const part = id.startsWith('Part6_') ? 'part6' : 'part5';

    return {
      id,
      ...data,
      part, // Add part field based on ID
      // Convert Firestore objects back to arrays
      options: Array.isArray(data.options) ? data.options : Object.values(data.options || {}),
      tags: Array.isArray(data.tags) ? data.tags : Object.values(data.tags || {}),
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
      publishedAt: data.publishedAt?.toDate(),
    } as Question;
  }

  async getQuestion(id: string): Promise<Question | null> {
    // Return mock data if Firebase is not configured
    if (this.useMockData || !this.db) {
      const questions = this.getMockQuestions();
      return questions.find(q => q.id === id) || null;
    }

    try {
      // Determine collection based on ID format
      let collection: string;
      if (id.startsWith('Part6_EXAM_')) {
        collection = 'part6examQuestions';
      } else if (id.startsWith('Part6_PRAC_')) {
        collection = 'part6practiceQuestions';
      } else if (id.startsWith('EXAM_')) {
        collection = 'examQuestions';
      } else {
        collection = 'practiceQuestions';
      }

      const doc = await this.db.collection(collection).doc(id).get();

      if (!doc.exists) {
        return null;
      }

      // Use mapDocToQuestion helper to include 'part' field
      return this.mapDocToQuestion(doc);
    } catch (error) {
      console.error('Error fetching question:', error);
      throw new Error('Failed to fetch question');
    }
  }

  async createQuestion(data: Omit<Question, 'id' | 'createdAt' | 'updatedAt' | 'version'>): Promise<string> {
    // Return mock response if Firebase is not configured
    if (this.useMockData || !this.db) {
      const id = this.generateQuestionId(data);
      console.log('Mock: Created question with ID:', id);
      return id;
    }

    try {
      // Validate data
      const validatedData = questionSchema.parse(data);

      // Determine collection
      const collection = data.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';

      // Generate appropriate ID
      const id = this.generateQuestionId(data);

      // Prepare question data
      const questionData: Omit<Question, 'id'> = {
        ...validatedData,
        createdAt: new Date(),
        updatedAt: new Date(),
        version: 1,
        status: 'draft',
      };

      // Save to Firestore
      await this.db.collection(collection).doc(id).set(questionData);

      // Create history entry
      await this.createHistoryEntry(id, 'create', null, questionData);

      return id;
    } catch (error) {
      console.error('Error creating question:', error);
      throw new Error('Failed to create question');
    }
  }

  async updateQuestion(id: string, updates: Partial<Question>): Promise<void> {
    // Return mock response if Firebase is not configured
    if (this.useMockData || !this.db) {
      console.log('Mock: Updated question', id, 'with data:', updates);
      return;
    }

    try {
      // Determine collection based on ID format
      let collection: string;
      if (id.startsWith('Part6_EXAM_')) {
        collection = 'part6examQuestions';
      } else if (id.startsWith('Part6_PRAC_')) {
        collection = 'part6practiceQuestions';
      } else if (id.startsWith('EXAM_')) {
        collection = 'examQuestions';
      } else {
        collection = 'practiceQuestions';
      }

      // Get current version
      const doc = await this.db.collection(collection).doc(id).get();
      if (!doc.exists) {
        throw new Error('Question not found');
      }

      const current = doc.data() as Question;

      // Prepare updated data
      const updatedData = {
        ...updates,
        updatedAt: new Date(),
        version: current.version + 1,
      };

      // Update in Firestore
      await this.db.collection(collection).doc(id).update(updatedData);

      // Create history entry
      await this.createHistoryEntry(id, 'update', current, { ...current, ...updatedData });
    } catch (error) {
      console.error('Error updating question:', error);
      throw new Error('Failed to update question');
    }
  }

  async deleteQuestion(id: string): Promise<void> {
    // Return mock response if Firebase is not configured
    if (this.useMockData || !this.db) {
      console.log('Mock: Deleted question', id);
      return;
    }

    try {
      // Determine collection based on ID format
      let collection: string;
      if (id.startsWith('Part6_EXAM_')) {
        collection = 'part6examQuestions';
      } else if (id.startsWith('Part6_PRAC_')) {
        collection = 'part6practiceQuestions';
      } else if (id.startsWith('EXAM_')) {
        collection = 'examQuestions';
      } else {
        collection = 'practiceQuestions';
      }

      // Get current version for history
      const doc = await this.db.collection(collection).doc(id).get();
      if (!doc.exists) {
        throw new Error('Question not found');
      }

      const current = doc.data() as Question;

      // Soft delete by updating status
      await this.db.collection(collection).doc(id).update({
        status: 'deleted',
        updatedAt: new Date(),
      });

      // Create history entry
      await this.createHistoryEntry(id, 'delete', current, { ...current, status: 'deleted' });
    } catch (error) {
      console.error('Error deleting question:', error);
      throw new Error('Failed to delete question');
    }
  }

  async bulkImport(questions: Omit<Question, 'id' | 'createdAt' | 'updatedAt' | 'version'>[]): Promise<BulkImportResult> {
    console.log(`Attempting to bulk import ${questions.length} questions...`);
    console.log(`Using mock data: ${this.useMockData}, DB available: ${!!this.db}`);

    // Return mock success if Firebase is not configured
    if (this.useMockData || !this.db) {
      console.log('Using mock mode for bulk import');
      const results: BulkImportResult = { success: 0, failed: 0, errors: [] };

      for (let i = 0; i < questions.length; i++) {
        try {
          const question = questions[i];

          // Validate each question
          const validatedData = questionSchema.parse(question);

          // Mock successful save with published status
          results.success++;
          console.log(`Mock saved question: ${question.id || 'generated-id'} as published`);

        } catch (error) {
          results.failed++;
          results.errors.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      return results;
    }

    // Import metadata admin service for generating metadata
    const { metadataAdminService } = await import('./metadata-admin-service');

    const batch = this.db.batch();
    const results: BulkImportResult = { success: 0, failed: 0, errors: [] };
    const validatedQuestions: Question[] = [];

    for (let i = 0; i < questions.length; i++) {
      try {
        const question = questions[i];

        console.log(`🔍 Processing question ${i + 1}:`, {
          id: question.id,
          mode: question.mode,
          questionType: question.questionType,
          testNumber: question.testNumber,
          date: question.date,
          hasQuestionText: !!question.questionText,
          hasOptions: !!question.options,
          hasExplanation: !!question.explanation
        });

        // Validate each question
        const validatedData = questionSchema.parse(question);

        // Detect Part 6 questions and preserve their IDs
        const isPart6 = question.id && question.id.startsWith('Part6_');

        // Generate ID or use existing Part 6 ID
        const id = isPart6 ? question.id : this.generateQuestionId(question, i);

        // Determine collection based on Part and mode
        let collection: string;
        if (isPart6) {
          collection = question.mode === 'exam' ? 'part6examQuestions' : 'part6practiceQuestions';
        } else {
          collection = question.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
        }

        console.log(`${isPart6 ? 'Using existing' : 'Generated'} ID for question ${i + 1}: ${id} (${question.difficultyLevel}-${question.questionType}, collection: ${collection})`);

        // Prepare question data and remove undefined values
        const questionData = this.cleanDataForFirestore({
          ...validatedData,
          id,
          createdAt: new Date(),
          updatedAt: new Date(),
          version: 1,
          status: 'published', // Changed from 'draft' to 'published' for Flutter app
        });

        // Log Part 6 specific fields to verify they're being saved
        if (isPart6) {
          console.log(`  📦 Part 6 fields for ${id}:`, {
            passageId: questionData.passageId,
            passageNumber: questionData.passageNumber,
            hasPassageText: !!questionData.passageText,
            passageTextLength: questionData.passageText?.length
          });
        }

        // Add to batch
        batch.set(this.db.collection(collection).doc(id), questionData);
        validatedQuestions.push(questionData as Question);
        results.success++;

      } catch (error) {
        console.error(`❌ Validation failed for question ${i + 1}:`, error);
        results.failed++;
        results.errors.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    try {
      console.log(`Committing batch with ${results.success} questions to Firebase...`);
      await batch.commit();
      console.log(`Successfully committed ${results.success} questions to Firebase`);

      // Generate metadata after successful commit
      try {
        console.log('🔄 Starting metadata generation for imported questions...');
        console.log(`📊 Processing ${validatedQuestions.length} questions for metadata`);
        await this.generateMetadataForImportedQuestions(validatedQuestions);
        console.log('✅ Metadata generation completed successfully');
      } catch (metadataError) {
        console.error('❌ Failed to generate metadata (questions still saved):', metadataError);
        console.error('Metadata error details:', {
          error: metadataError instanceof Error ? metadataError.message : metadataError,
          stack: metadataError instanceof Error ? metadataError.stack : undefined
        });
        // Don't fail the entire import if metadata generation fails
      }

      return results;
    } catch (error) {
      console.error('Failed to commit bulk import:', error);
      throw new Error('Failed to commit bulk import');
    }
  }

  private async generateMetadataForImportedQuestions(questions: Question[]): Promise<void> {
    console.log('🔍 Metadata generation debug info:');
    console.log(`- Questions received: ${questions.length}`);

    if (questions.length === 0) {
      console.log('⚠️ No questions to process for metadata');
      return;
    }

    // Log question details for debugging
    questions.forEach((q, i) => {
      console.log(`Question ${i + 1}: mode=${q.mode}, date=${q.date}, testNumber=${q.testNumber}, id=${q.id}`);
    });

    const { metadataAdminService } = await import('./metadata-admin-service');
    console.log('✅ Metadata admin service imported successfully');

    // Group questions by mode and date/round
    const practiceQuestionsByDate = new Map<string, Question[]>();
    const examQuestionsByRound = new Map<string, Question[]>();

    for (const question of questions) {
      console.log(`Processing question: mode=${question.mode}, date=${question.date}, testNumber=${question.testNumber}`);

      if (question.mode === 'practice' && question.date) {
        const existing = practiceQuestionsByDate.get(question.date) || [];
        existing.push(question);
        practiceQuestionsByDate.set(question.date, existing);
        console.log(`✅ Added practice question to date ${question.date}`);
      } else if (question.mode === 'exam' && question.testNumber) {
        const roundKey = `ROUND_${question.testNumber}`;
        const existing = examQuestionsByRound.get(roundKey) || [];
        existing.push(question);
        examQuestionsByRound.set(roundKey, existing);
        console.log(`✅ Added exam question to round ${roundKey}`);
      } else {
        console.warn(`⚠️ Question skipped - mode: ${question.mode}, date: ${question.date}, testNumber: ${question.testNumber}`);
      }
    }

    console.log(`📊 Grouped questions:`, {
      practiceGroups: practiceQuestionsByDate.size,
      examGroups: examQuestionsByRound.size
    });

    // Generate metadata for practice questions
    for (const [date, practiceQuestions] of practiceQuestionsByDate) {
      try {
        // Detect if these are Part6 practice questions
        const isPart6Practice = practiceQuestions.length > 0 &&
                                practiceQuestions[0].id.startsWith('Part6_PRAC_');

        console.log(`🔄 Generating metadata for ${isPart6Practice ? 'Part6' : 'Part5'} practice date: ${date} with ${practiceQuestions.length} questions`);

        if (isPart6Practice) {
          // Use Part6-specific metadata function
          await metadataAdminService.uploadPart6PracticeSetWithMetadata(date, practiceQuestions);
        } else {
          // Use Part5 metadata function
          await metadataAdminService.uploadPracticeSetWithMetadata(date, practiceQuestions);
        }

        console.log(`✅ Successfully generated ${isPart6Practice ? 'Part6' : 'Part5'} metadata for practice date: ${date}`);
      } catch (error) {
        console.error(`❌ Failed to generate metadata for practice date ${date}:`, error);
      }
    }

    // Generate metadata for exam questions
    for (const [roundKey, examQuestions] of examQuestionsByRound) {
      try {
        const testNumber = examQuestions[0].testNumber!;
        console.log(`🔄 Generating metadata for exam round: ${roundKey} with ${examQuestions.length} questions`);
        await metadataAdminService.uploadExamRoundWithMetadata(roundKey, testNumber, examQuestions);
        console.log(`✅ Successfully generated metadata for exam round: ${roundKey}`);
      } catch (error) {
        console.error(`❌ Failed to generate metadata for exam round ${roundKey}:`, error);
      }
    }

    console.log('🏁 Metadata generation process completed');
  }

  private cleanDataForFirestore(data: any): any {
    const cleaned: any = {};

    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined && value !== null) {
        if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
          // Recursively clean nested objects
          cleaned[key] = this.cleanDataForFirestore(value);
        } else {
          cleaned[key] = value;
        }
      }
    }

    return cleaned;
  }

  async updateQuestionStatus(id: string, status: Question['status'], comment?: string): Promise<void> {
    try {
      const updates: Partial<Question> = {
        status,
        updatedAt: new Date(),
      };

      if (status === 'published') {
        updates.publishedAt = new Date();
      }

      await this.updateQuestion(id, updates);

      // If there's a comment, save it as a separate review comment
      if (comment) {
        await this.db.collection('reviewComments').add({
          questionId: id,
          comment,
          status,
          createdAt: new Date(),
          createdBy: 'admin', // TODO: Get from auth context
        });
      }
    } catch (error) {
      console.error('Error updating question status:', error);
      throw new Error('Failed to update question status');
    }
  }

  private generateQuestionId(question: Partial<Question>, index?: number): string {
    const timestamp = Date.now();
    const uniqueSuffix = index !== undefined ? `_${index}` : '';

    if (question.mode === 'exam') {
      const type = question.questionType === 'grammar' ? 'GRAM' : 'VOC';
      return `EXAM_T${question.testNumber}_L${question.difficultyLevel}_${type}_Q${timestamp}${uniqueSuffix}`;
    } else {
      const dateStr = question.date?.replace(/-/g, '_') || new Date().toISOString().split('T')[0].replace(/-/g, '_');
      return `PRAC_${dateStr}_Q${timestamp}${uniqueSuffix}`;
    }
  }

  private async createHistoryEntry(
    questionId: string,
    changeType: QuestionHistory['changeType'],
    previous: any,
    current: any
  ): Promise<void> {
    try {
      const historyEntry: Omit<QuestionHistory, 'id'> = {
        questionId,
        changeType,
        previousVersion: previous,
        newVersion: current,
        timestamp: new Date(),
        changedBy: 'admin', // TODO: Get from auth context
        changes: this.calculateChanges(previous, current),
      };

      await this.db.collection('questionHistory').add(historyEntry);
    } catch (error) {
      console.error('Error creating history entry:', error);
      // Don't throw here to avoid breaking the main operation
    }
  }

  private calculateChanges(previous: any, current: any): any[] {
    if (!previous) return [];

    const changes: any[] = [];
    const keys = new Set([...Object.keys(previous || {}), ...Object.keys(current || {})]);

    for (const key of keys) {
      if (previous[key] !== current[key]) {
        changes.push({
          field: key,
          oldValue: previous[key],
          newValue: current[key],
        });
      }
    }

    return changes;
  }

  // Mock data methods for development without Firebase
  private applyFiltersInMemory(questions: Question[], filters: FilterOptions): Question[] {
    let filteredQuestions = [...questions];

    // Apply status filter
    if (filters.status) {
      filteredQuestions = filteredQuestions.filter(q => q.status === filters.status);
    }

    // Apply difficulty level filter
    if (filters.difficultyLevel) {
      filteredQuestions = filteredQuestions.filter(q => q.difficultyLevel === filters.difficultyLevel);
    }

    // Apply question type filter
    if (filters.questionType) {
      filteredQuestions = filteredQuestions.filter(q => q.questionType === filters.questionType);
    }

    // Apply tags filter (array-contains-any logic)
    if (filters.tags && filters.tags.length > 0) {
      filteredQuestions = filteredQuestions.filter(q =>
        q.tags.some(tag => filters.tags!.includes(tag))
      );
    }

    // Apply search filter
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      filteredQuestions = filteredQuestions.filter(question =>
        question.questionText.toLowerCase().includes(searchTerm) ||
        question.explanation.toLowerCase().includes(searchTerm) ||
        question.tags.some(tag => tag.toLowerCase().includes(searchTerm))
      );
    }

    // Apply ordering
    filteredQuestions.sort((a, b) => {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    // Apply pagination
    if (filters.offset || filters.limit) {
      const start = filters.offset || 0;
      const end = filters.limit ? start + filters.limit : filteredQuestions.length;
      filteredQuestions = filteredQuestions.slice(start, end);
    }

    return filteredQuestions;
  }

  private getMockQuestions(filters: FilterOptions = {}): Question[] {
    const mockQuestions: Question[] = [
      {
        id: 'EXAM_T1_L2_GRAM_Q001',
        mode: 'exam',
        part: 'part5',
        questionText: 'Choose the correct form of the verb to complete the sentence: "She _____ to the store yesterday."',
        options: ['go', 'goes', 'went', 'going'],
        correctAnswerIndex: 2,
        difficultyLevel: 2,
        questionType: 'grammar',
        grammarPoint: 'Past Tense',
        explanation: 'The sentence describes an action that happened in the past, so we use the past tense form "went".',
        tags: ['past-tense', 'verbs', 'basic-grammar'],
        testNumber: 1,
        status: 'published',
        createdAt: new Date('2024-01-15'),
        createdBy: 'admin',
        updatedAt: new Date('2024-01-16'),
        updatedBy: 'admin',
        publishedAt: new Date('2024-01-16'),
        version: 2,
      },
      {
        id: 'EXAM_T1_L1_VOC_Q002',
        mode: 'exam',
        part: 'part5',
        questionText: 'What does "collaborate" mean?',
        options: ['to compete', 'to work together', 'to separate', 'to ignore'],
        correctAnswerIndex: 1,
        difficultyLevel: 1,
        questionType: 'vocabulary',
        explanation: '"Collaborate" means to work together with others to achieve a common goal.',
        tags: ['vocabulary', 'workplace', 'teamwork'],
        testNumber: 1,
        status: 'approved',
        createdAt: new Date('2024-01-14'),
        createdBy: 'admin',
        updatedAt: new Date('2024-01-15'),
        updatedBy: 'admin',
        version: 1,
      },
      {
        id: 'PRAC_2024_01_20_Q003',
        mode: 'practice',
        part: 'part5',
        questionText: 'Complete the sentence: "The meeting has been _____ until next week."',
        options: ['postponed', 'advanced', 'cancelled', 'shortened'],
        correctAnswerIndex: 0,
        difficultyLevel: 2,
        questionType: 'vocabulary',
        explanation: '"Postponed" means to delay or move to a later time.',
        tags: ['business-english', 'meetings', 'vocabulary'],
        date: '2024-01-20',
        status: 'in_review',
        createdAt: new Date('2024-01-19'),
        createdBy: 'admin',
        updatedAt: new Date('2024-01-19'),
        updatedBy: 'admin',
        version: 1,
      },
      {
        id: 'PRAC_2024_01_21_Q004',
        mode: 'practice',
        part: 'part5',
        questionText: 'Which sentence is grammatically correct?',
        options: [
          'He don\'t like coffee.',
          'He doesn\'t like coffee.',
          'He not like coffee.',
          'He no like coffee.'
        ],
        correctAnswerIndex: 1,
        difficultyLevel: 1,
        questionType: 'grammar',
        grammarPoint: 'Subject-Verb Agreement',
        explanation: 'With third person singular subjects like "he", we use "doesn\'t" for negation.',
        tags: ['grammar', 'negation', 'basic'],
        date: '2024-01-21',
        status: 'draft',
        createdAt: new Date('2024-01-20'),
        createdBy: 'admin',
        updatedAt: new Date('2024-01-20'),
        updatedBy: 'admin',
        version: 1,
      },
    ];

    // Apply filters to mock data
    let filtered = mockQuestions;

    if (filters.mode) {
      filtered = filtered.filter(q => q.mode === filters.mode);
    }

    if (filters.status) {
      filtered = filtered.filter(q => q.status === filters.status);
    }

    if (filters.difficultyLevel) {
      filtered = filtered.filter(q => q.difficultyLevel === filters.difficultyLevel);
    }

    if (filters.questionType) {
      filtered = filtered.filter(q => q.questionType === filters.questionType);
    }

    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(q =>
        q.questionText.toLowerCase().includes(searchLower) ||
        q.explanation.toLowerCase().includes(searchLower) ||
        q.tags.some(tag => tag.toLowerCase().includes(searchLower))
      );
    }

    if (filters.tags && filters.tags.length > 0) {
      filtered = filtered.filter(q =>
        filters.tags!.some(tag => q.tags.includes(tag))
      );
    }

    // Apply pagination
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;

    return filtered.slice(offset, offset + limit);
  }
}