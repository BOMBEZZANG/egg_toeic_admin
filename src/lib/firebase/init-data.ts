// Firebase data initialization utilities
import { adminDb } from './admin';
import { Question } from '@/types/question';

export async function initializeFirebaseData() {
  const db = adminDb();

  if (!db) {
    console.error('Firebase not configured. Cannot initialize data.');
    return false;
  }

  try {
    // Check if data already exists
    const questionsSnapshot = await db.collection('examQuestions').limit(1).get();

    if (!questionsSnapshot.empty) {
      console.log('Firebase already has data. Skipping initialization.');
      return true;
    }

    // Initialize with sample data
    const sampleQuestions: Omit<Question, 'id'>[] = [
      {
        mode: 'exam',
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
        createdBy: 'system',
        updatedAt: new Date('2024-01-16'),
        updatedBy: 'system',
        publishedAt: new Date('2024-01-16'),
        version: 2,
      },
      {
        mode: 'exam',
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
        createdBy: 'system',
        updatedAt: new Date('2024-01-15'),
        updatedBy: 'system',
        version: 1,
      },
    ];

    // Add sample questions
    const batch = db.batch();

    sampleQuestions.forEach((question, index) => {
      const collection = question.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
      const id = `EXAM_T${question.testNumber}_L${question.difficultyLevel}_${question.questionType === 'grammar' ? 'GRAM' : 'VOC'}_Q${index + 1}`;

      batch.set(db.collection(collection).doc(id), {
        ...question,
        id,
      });
    });

    // Initialize tags
    const sampleTags = [
      { name: 'grammar', category: 'grammar', usageCount: 5 },
      { name: 'vocabulary', category: 'topic', usageCount: 3 },
      { name: 'past-tense', category: 'grammar', usageCount: 2 },
      { name: 'workplace', category: 'topic', usageCount: 1 },
      { name: 'beginner', category: 'difficulty', usageCount: 8 },
      { name: 'intermediate', category: 'difficulty', usageCount: 4 },
    ];

    sampleTags.forEach((tag, index) => {
      batch.set(db.collection('tags').doc(`tag_${index + 1}`), {
        ...tag,
        id: `tag_${index + 1}`,
        createdAt: new Date(),
        color: getRandomColor(),
      });
    });

    await batch.commit();
    console.log('✅ Firebase initialized with sample data');
    return true;

  } catch (error) {
    console.error('❌ Error initializing Firebase data:', error);
    return false;
  }
}

function getRandomColor(): string {
  const colors = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
    '#ec4899', '#f43f5e'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}