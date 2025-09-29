import OpenAI from 'openai';
import Decimal from 'decimal.js';
import {
  GenerationRequest,
  GenerationResponse,
  GeneratedQuestion,
  ValidationResult,
  ValidationError,
  GenerationMetadata,
} from '@/types/generation';
import { ValidationService, BatchValidationResult } from './validation-service';
import { ValidationProgress } from '@/types/validation';

export class GPTService {
  private openai: OpenAI | null = null;
  private modelId: string;
  private useMockData: boolean;
  private validationService: ValidationService;

  constructor() {
    this.modelId = process.env.OPENAI_MODEL_ID || 'ft:gpt-4.1-2025-04-14:personal:egg-toeic-gen-v1:CIteboiT';
    this.useMockData = !process.env.OPENAI_API_KEY;
    this.validationService = new ValidationService();

    if (!this.useMockData && process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY!,
          organization: process.env.OPENAI_ORG_ID,
          timeout: 60000, // 60 second timeout for batched requests
        });
      } catch (error) {
        console.error('Failed to initialize OpenAI client:', error);
        this.useMockData = true;
      }
    }
  }

  async generateQuestions(request: GenerationRequest): Promise<GenerationResponse> {
    if (this.useMockData || !this.openai) {
      return this.generateMockResponse(request);
    }

    const prompt = this.buildPrompt(request);
    const startTime = Date.now();
    const quantity = request.quantity || 4; // Default to 4 questions

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert TOEIC test question creator. Generate high-quality TOEIC Part 5 questions with proper grammar points, difficulty levels, and comprehensive bilingual explanations including Korean translations for Korean students. Always return a valid JSON array with detailed explanations."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: Math.min(quantity * 800, 16384), // ~800 tokens per question for detailed explanations, max 16k
        temperature: 0.7,
      });

      const content = completion.choices[0].message.content;
      if (!content) {
        throw new Error('No content received from OpenAI');
      }

      const questions = this.parseQuestions(content, request);
      const validation = await this.validateQuestions(questions);

      return {
        questions,
        metadata: {
          generationId: crypto.randomUUID(),
          timestamp: new Date(),
          model: this.modelId,
          promptTemplate: request.templateId || 'default',
          tokensUsed: completion.usage?.total_tokens || 0,
          estimatedCost: this.calculateCost(completion.usage),
          generationTime: Date.now() - startTime,
        },
        validation,
      };
    } catch (error) {
      console.error('Generation error:', error);
      console.error('Generation error details:', {
        request,
        modelId: this.modelId,
        useMockData: this.useMockData,
        hasOpenAI: !!this.openai,
        errorType: error instanceof Error ? error.constructor.name : typeof error,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : 'No stack trace'
      });

      // If this is an API error, provide more specific information
      if (error instanceof Error) {
        if (error.message.includes('429') || error.message.includes('rate limit')) {
          throw new Error(`Rate limit exceeded. Please wait a moment and try again.`);
        } else if (error.message.includes('401') || error.message.includes('unauthorized')) {
          throw new Error(`API authentication failed. Please check your OpenAI API key.`);
        } else if (error.message.includes('timeout')) {
          throw new Error(`Request timed out. The AI service may be overloaded.`);
        } else if (error.message.includes('JSON')) {
          throw new Error(`AI returned invalid response format. This may be due to complex formatting requirements.`);
        }
      }

      throw new Error(`Generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private buildPrompt(request: GenerationRequest): string {
    const { testNumber, date, specificTopics, avoidTopics, customInstructions } = request;
    const quantity = request.quantity || 4; // Default to 4 questions
    const difficultyLevel = request.difficultyLevel || 2; // Default to intermediate level
    const questionType = request.questionType || 'mixed'; // Default to mixed type
    const mode = request.mode || 'practice'; // Default to practice mode

    // Base prompt structure
    let prompt = `Create ${quantity} high-quality TOEIC Part 5 questions with the following specifications:

REQUIREMENTS:
- Question Type: ${questionType === 'mixed' ? 'Mix of grammar and vocabulary' : questionType}
- Difficulty Level: ${difficultyLevel} (1=Beginner, 2=Intermediate, 3=Advanced)
- Mode: ${mode}`;

    // Add ID generation rules based on mode
    if (mode === 'exam') {
      const testNum = testNumber || 1;
      const idPrefix = `EXAM_T${testNum}_L${difficultyLevel}`;
      const typeAbbrev = questionType === 'vocabulary' ? 'VOC' : 
                        questionType === 'grammar' ? 'GRAM' : 
                        'MIXED';
      prompt += `
- Question IDs: Start from ${idPrefix}_${typeAbbrev}_Q1 to Q${quantity}`;
    } else {
      const dateFormatted = date?.replace(/-/g, '_') || new Date().toISOString().slice(0, 10).replace(/-/g, '_');
      prompt += `
- Question IDs: Start from PRAC_${dateFormatted}_Q1 to Q${quantity}`;
    }

    prompt += `
- Question Numbers: 1 to ${quantity}
- Correct Answer Distribution: Ensure balanced distribution of correct answers across all options (A, B, C, D) - avoid having most answers as option A`;

    // Add topic constraints
    if (specificTopics && specificTopics.length > 0) {
      prompt += `
- Focus Topics: ${specificTopics.join(', ')}`;
    }

    if (avoidTopics && avoidTopics.length > 0) {
      prompt += `
- Avoid Topics: ${avoidTopics.join(', ')}`;
    }

    // Add custom instructions
    if (customInstructions) {
      prompt += `
- Special Instructions: ${customInstructions}`;
    }

    // Important distribution note and explanation requirements
    prompt += `

IMPORTANT: For balanced assessment, distribute correct answers evenly:
- If generating 4 questions: use correctAnswerIndex 0, 1, 2, 3 (one each)
- If generating 8 questions: use correctAnswerIndex 0, 1, 2, 3, 0, 1, 2, 3 (cycle through)
- If generating 12 questions: use correctAnswerIndex 0, 1, 2, 3 pattern repeated 3 times
- Never have more than 25% of questions with the same correctAnswerIndex

EXPLANATION REQUIREMENTS:
The 'explanation' field must be detailed and include:
1. **Korean Translation**: First provide the Korean translation of the complete question sentence (with the correct answer filled in) in quotes
2. **Answer Analysis**: Explain why the correct answer is right
3. **Wrong Options**: Explain why each incorrect option is wrong
4. **Grammar/Vocabulary Point**: Identify the key concept being tested
5. **Example Usage**: Provide an additional example sentence using the same concept

EXPLANATION FORMAT - Try to follow this structure (but ensure valid JSON):
"[Korean translation of question with correct answer]"

[Correct answer analysis]

**오답 분석**:
- (A) [Why A is wrong if not correct]
- (B) [Why B is wrong if not correct]
- (C) [Why C is wrong if not correct]
- (D) [Why D is wrong if not correct]

**핵심 포인트**: [Grammar point or vocabulary concept]

**예문**: [Additional example sentence in English with Korean translation]

NOTE: Format explanations nicely, but prioritize returning valid JSON structure

Return ONLY a valid JSON array containing all ${quantity} questions. Do not include any explanation or additional text outside the JSON.`;

    return prompt;
  }

  private parseQuestions(content: string, request: GenerationRequest): GeneratedQuestion[] {
    try {
      // Clean the content to extract JSON
      const cleanContent = content.trim()
        .replace(/^```json\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/^```\s*/i, '')
        .trim();

      const parsed = JSON.parse(cleanContent);
      const questions = Array.isArray(parsed) ? parsed : [parsed];

      // Ensure all required fields and format IDs correctly
      return questions.map((q, index) => {
        const questionNumber = (request.startQuestionNumber || 1) + index;
        let id = q.id;

        // Generate proper ID if missing or incorrect
        if (!id || typeof id !== 'string') {
          if (request.mode === 'exam') {
            const typeAbbrev = (q.questionType === 'grammar' ? 'GRAM' : 'VOC');
            const testNum = request.testNumber || 1;
            const level = request.difficultyLevel || 2;
            id = `EXAM_T${testNum}_L${level}_${typeAbbrev}_Q${questionNumber}`;
          } else {
            const dateFormatted = request.date?.replace(/-/g, '_') || new Date().toISOString().slice(0, 10).replace(/-/g, '_');
            id = `PRAC_${dateFormatted}_Q${questionNumber}`;
          }
        }

        // Ensure balanced distribution of correct answer indices
        const fallbackCorrectIndex = (typeof q.correctAnswerIndex === 'number' && q.correctAnswerIndex >= 0 && q.correctAnswerIndex <= 3)
          ? q.correctAnswerIndex as 0 | 1 | 2 | 3
          : (index % 4) as 0 | 1 | 2 | 3; // Cycle through 0, 1, 2, 3 for balanced distribution

        return {
          id,
          questionNumber,
          questionType: q.questionType || (Math.random() > 0.5 ? 'grammar' : 'vocabulary'),
          questionCategory: q.questionCategory || 'General',
          questionText: q.questionText || '',
          options: Array.isArray(q.options) && q.options.length === 4
            ? q.options as [string, string, string, string]
            : ['Option A', 'Option B', 'Option C', 'Option D'],
          correctAnswerIndex: fallbackCorrectIndex,
          difficultyLevel: request.difficultyLevel || 2, // Default to intermediate level if not specified
          explanation: q.explanation || 'No explanation provided.',
          grammarPoint: q.grammarPoint || q.questionCategory || 'General',
          tags: Array.isArray(q.tags) ? q.tags : [],
        };
      });
    } catch (error) {
      console.error('JSON parsing error:', error);
      throw new Error('Failed to parse generated questions from GPT response');
    }
  }

  private async validateQuestions(questions: GeneratedQuestion[]): Promise<ValidationResult> {
    const errors: ValidationError[] = [];

    questions.forEach((q, index) => {
      // Validate required fields
      if (!q.questionText || q.questionText.trim() === '') {
        errors.push({ index, field: 'questionText', message: 'Question text is required' });
      }

      if (!q.questionText.includes('____')) {
        errors.push({ index, field: 'questionText', message: 'Question must contain a blank (____) for the answer' });
      }

      if (!q.options || q.options.length !== 4) {
        errors.push({ index, field: 'options', message: 'Must have exactly 4 options' });
      }

      if (q.correctAnswerIndex === undefined || q.correctAnswerIndex < 0 || q.correctAnswerIndex > 3) {
        errors.push({ index, field: 'correctAnswerIndex', message: 'Invalid correct answer index (must be 0, 1, 2, or 3)' });
      }

      if (!q.explanation || q.explanation.trim() === '') {
        errors.push({ index, field: 'explanation', message: 'Explanation is required' });
      }

      // Check for duplicate options
      if (q.options && new Set(q.options).size !== 4) {
        errors.push({ index, field: 'options', message: 'All options must be unique' });
      }

      // Validate option length
      if (q.options && q.options.some(option => !option || option.trim() === '')) {
        errors.push({ index, field: 'options', message: 'All options must have content' });
      }
    });

    // Check for duplicate question texts
    const questionTexts = questions.map(q => q.questionText);
    const duplicateTexts = questionTexts.filter((text, index) => questionTexts.indexOf(text) !== index);
    if (duplicateTexts.length > 0) {
      duplicateTexts.forEach(text => {
        const indices = questionTexts.map((t, i) => t === text ? i : -1).filter(i => i !== -1);
        indices.forEach(index => {
          errors.push({ index, field: 'questionText', message: 'Duplicate question text found' });
        });
      });
    }

    return {
      passed: errors.length === 0,
      errors,
    };
  }

  private calculateCost(usage?: { prompt_tokens: number; completion_tokens: number }): number {
    if (!usage) return 0;

    const inputCostPerToken = parseFloat(process.env.OPENAI_COST_PER_1K_TOKENS_INPUT || '0.03') / 1000;
    const outputCostPerToken = parseFloat(process.env.OPENAI_COST_PER_1K_TOKENS_OUTPUT || '0.06') / 1000;

    const inputCost = new Decimal(usage.prompt_tokens).mul(inputCostPerToken);
    const outputCost = new Decimal(usage.completion_tokens).mul(outputCostPerToken);

    return inputCost.add(outputCost).toDecimalPlaces(4).toNumber();
  }

  private generateMockResponse(request: GenerationRequest): GenerationResponse {
    const questions: GeneratedQuestion[] = [];
    const quantity = request.quantity || 4; // Default to 4 questions
    const mode = request.mode || 'practice'; // Default to practice mode

    for (let i = 1; i <= quantity; i++) {
      const questionNumber = (request.startQuestionNumber || 1) + i - 1;

      const isGrammar = request.questionType === 'grammar' ||
        (request.questionType === 'mixed' && Math.random() > 0.5) ||
        (request.questionType === undefined && Math.random() > 0.5);

      let id: string;
      if (mode === 'exam') {
        const typeAbbrev = request.questionType === 'vocabulary' ? 'VOC' :
                         request.questionType === 'grammar' ? 'GRAM' :
                         isGrammar ? 'GRAM' : 'VOC';
        const testNum = request.testNumber || 1;
        const level = request.difficultyLevel || 2;
        id = `EXAM_T${testNum}_L${level}_${typeAbbrev}_Q${questionNumber}`;
      } else {
        const dateFormatted = request.date?.replace(/-/g, '_') || new Date().toISOString().slice(0, 10).replace(/-/g, '_');
        id = `PRAC_${dateFormatted}_Q${questionNumber}`;
      }

      // Ensure balanced distribution of correct answer indices
      const correctAnswerIndex = ((i - 1) % 4) as 0 | 1 | 2 | 3; // Cycle through 0, 1, 2, 3

      // Generate simple mock data without predefined samples
      questions.push({
        id,
        questionNumber,
        questionType: isGrammar ? 'grammar' : 'vocabulary',
        questionCategory: isGrammar ? 'Grammar Point' : 'Vocabulary Theme',
        questionText: `Mock question ${questionNumber}: ____ is the correct answer.`,
        options: ['Option A', 'Option B', 'Option C', 'Option D'] as [string, string, string, string],
        correctAnswerIndex,
        difficultyLevel: request.difficultyLevel || 2, // Default to intermediate level if not specified
        explanation: `"이것은 모의 질문 ${questionNumber}의 정답입니다."

이 옵션이 문법적으로 가장 적절하며 문맥에 맞습니다.

**오답 분석**:
- (A) 문법적으로 부적절합니다 (정답이 아닌 경우)
- (B) 의미상 맞지 않습니다 (정답이 아닌 경우)
- (C) 시제가 맞지 않습니다 (정답이 아닌 경우)
- (D) 형태가 부적절합니다 (정답이 아닌 경우)

**핵심 포인트**: 모의 문법 요소

**예문**: This is an example sentence. (이것은 예시 문장입니다.)`,
        grammarPoint: isGrammar ? 'Mock Grammar Point' : 'Mock Vocabulary',
        tags: ['mock', 'test'],
      });
    }

    return {
      questions,
      metadata: {
        generationId: crypto.randomUUID(),
        timestamp: new Date(),
        model: 'mock-model',
        promptTemplate: request.templateId || 'default',
        tokensUsed: quantity * 600, // Increased for detailed explanations
        estimatedCost: quantity * 0.025, // Adjusted cost for longer content
        generationTime: 500, // 500ms for faster response
      },
      validation: {
        passed: true,
        errors: [],
      },
    };
  }

  async generateBatchedQuestionsWithValidation(
    requests: GenerationRequest[],
    onProgress?: (progress: {
      phase: 'generation' | 'validation';
      completed: number;
      total: number;
      currentBatch: string;
      validationProgress?: ValidationProgress;
    }) => void,
    randomizeOrder?: boolean
  ): Promise<GenerationResponse & { validationResult: BatchValidationResult }> {
    // Phase 1: Generation
    onProgress?.({
      phase: 'generation',
      completed: 0,
      total: requests.length,
      currentBatch: 'Starting generation...'
    });

    const generationResult = await this.generateBatchedQuestions(requests, (genProgress) => {
      onProgress?.({
        phase: 'generation',
        completed: genProgress.completed,
        total: genProgress.total,
        currentBatch: genProgress.currentBatch
      });
    });

    // Randomize question order if requested (for templates)
    if (randomizeOrder && generationResult.questions.length > 1) {
      // Fisher-Yates shuffle algorithm
      const shuffledQuestions = [...generationResult.questions];
      for (let i = shuffledQuestions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledQuestions[i], shuffledQuestions[j]] = [shuffledQuestions[j], shuffledQuestions[i]];
      }

      // Reassign sequential question numbers after shuffling
      shuffledQuestions.forEach((question, index) => {
        question.questionNumber = index + 1;

        // Update question ID to reflect new question number for exam mode
        if (question.id.includes('EXAM_')) {
          const idParts = question.id.split('_');
          if (idParts.length >= 5) {
            idParts[4] = `Q${index + 1}`;
            question.id = idParts.join('_');
          }
        } else if (question.id.includes('PRAC_')) {
          const idParts = question.id.split('_');
          if (idParts.length >= 3) {
            idParts[2] = `Q${index + 1}`;
            question.id = idParts.join('_');
          }
        }
      });

      generationResult.questions = shuffledQuestions;
    }

    // Phase 2: Validation
    onProgress?.({
      phase: 'validation',
      completed: 0,
      total: generationResult.questions.length,
      currentBatch: 'Starting validation...'
    });

    const validationResult = await this.validationService.validateQuestionBatch(
      generationResult.questions,
      (valProgress) => {
        onProgress?.({
          phase: 'validation',
          completed: valProgress.completed,
          total: valProgress.total,
          currentBatch: 'Validating questions...',
          validationProgress: valProgress
        });
      }
    );

    // Attach individual validation results to each question
    const questionsWithValidation = generationResult.questions.map((question) => {
      const questionValidation = validationResult.questions.find(
        v => v.questionId === question.id
      );

      const validationData = questionValidation ? {
        validationResult: questionValidation.validationResult,
        overallScore: questionValidation.overallScore,
        passed: questionValidation.passed,
        criticalIssues: questionValidation.criticalIssues
      } : null;

      console.log(`Attaching validation to question ${question.id}:`, {
        found: !!questionValidation,
        validationData: validationData ? 'present' : 'null'
      });

      return {
        ...question,
        validation: validationData
      };
    });

    console.log('Questions with validation summary:', {
      totalQuestions: questionsWithValidation.length,
      questionsWithValidation: questionsWithValidation.filter(q => q.validation).length,
      questionsWithoutValidation: questionsWithValidation.filter(q => !q.validation).length
    });

    return {
      ...generationResult,
      questions: questionsWithValidation,
      validationResult
    };
  }

  async generateBatchedQuestions(requests: GenerationRequest[], onProgress?: (progress: { completed: number; total: number; currentBatch: string }) => void): Promise<GenerationResponse> {
    if (this.useMockData || !this.openai) {
      return this.generateBatchedMockResponse(requests);
    }

    const allQuestions: GeneratedQuestion[] = [];
    const startTime = Date.now();
    let totalTokensUsed = 0;
    let totalCost = 0;

    // Group requests by difficulty level to optimize batching
    const groupedRequests = this.groupRequestsForBatching(requests);

    for (let i = 0; i < groupedRequests.length; i++) {
      const batch = groupedRequests[i];
      const batchDescription = `Level ${batch.difficultyLevel} ${batch.questionType} (${batch.quantity} questions)`;

      onProgress?.({
        completed: i,
        total: groupedRequests.length,
        currentBatch: batchDescription
      });

      try {
        const response = await this.generateQuestions(batch);
        allQuestions.push(...response.questions);
        totalTokensUsed += response.metadata.tokensUsed;
        totalCost += response.metadata.estimatedCost;

        // Small delay between batches to be respectful to the API
        if (i < groupedRequests.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`Batch ${i + 1} failed:`, error);
        console.error('Full error details:', {
          batchNumber: i + 1,
          batchDescription,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : 'No stack trace'
        });

        // For now, try to continue with a mock response for this batch instead of failing completely
        console.warn(`Falling back to mock data for failed batch ${i + 1}`);
        try {
          const mockResponse = this.generateMockResponse(batch);
          allQuestions.push(...mockResponse.questions);
          totalTokensUsed += mockResponse.metadata.tokensUsed;
          totalCost += mockResponse.metadata.estimatedCost;
        } catch (mockError) {
          console.error('Mock generation also failed:', mockError);
          throw new Error(`Failed to generate batch ${i + 1}: ${batchDescription}. Details: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    }

    onProgress?.({
      completed: groupedRequests.length,
      total: groupedRequests.length,
      currentBatch: 'Completed'
    });

    // Validate all questions together
    const validation = await this.validateQuestions(allQuestions);

    return {
      questions: allQuestions,
      metadata: {
        generationId: crypto.randomUUID(),
        timestamp: new Date(),
        model: this.modelId,
        promptTemplate: requests[0]?.templateId || 'batched',
        tokensUsed: totalTokensUsed,
        estimatedCost: totalCost,
        generationTime: Date.now() - startTime,
      },
      validation,
    };
  }

  private groupRequestsForBatching(requests: GenerationRequest[]): GenerationRequest[] {
    // Combine similar requests to reduce API calls
    const grouped = new Map<string, GenerationRequest>();

    for (const request of requests) {
      const key = `${request.difficultyLevel}-${request.questionType}-${request.mode}`;

      if (grouped.has(key)) {
        const existing = grouped.get(key)!;
        existing.quantity = (existing.quantity || 0) + (request.quantity || 4);
      } else {
        grouped.set(key, { ...request });
      }
    }

    return Array.from(grouped.values());
  }

  private generateBatchedMockResponse(requests: GenerationRequest[]): GenerationResponse {
    const totalQuantity = requests.reduce((sum, req) => sum + (req.quantity || 4), 0);
    const firstRequest = requests[0];

    // Generate mock response with total quantity
    return this.generateMockResponse({
      ...firstRequest,
      quantity: totalQuantity,
      templateId: 'batched'
    });
  }

  async checkRateLimit(): Promise<boolean> {
    // In production, implement proper rate limiting logic
    // For now, always return true
    return true;
  }

  async getUsageStats(): Promise<{
    tokensUsed: number;
    requestsToday: number;
    costToday: number;
  }> {
    // Mock implementation - in production, fetch from database
    return {
      tokensUsed: 0,
      requestsToday: 0,
      costToday: 0,
    };
  }
}