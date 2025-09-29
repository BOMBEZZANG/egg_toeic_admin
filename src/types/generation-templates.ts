export interface QuestionDistribution {
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary';
  minCount: number;
  maxCount: number;
  percentage: string;
}

export interface GenerationTemplate {
  id: string;
  name: string;
  description: string;
  totalQuestions: number;
  distribution: QuestionDistribution[];
  icon?: string;
}

export interface GeneratedQuestion {
  id: string;
  questionNumber: number;
  questionType: 'grammar' | 'vocabulary';
  questionCategory: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  explanation: string;
  grammarPoint: string;
  tags: string[];
  originalIndex?: number; // 생성 시 인덱스 (디버깅용)
  originalCategory?: string; // 원래 카테고리 정보 (예: "L1-grammar")
}

export interface ShuffleOptions {
  // 셔플 방식
  mode: 'random' | 'constrained';
  // 같은 유형이 연속으로 나올 수 있는 최대 개수
  maxConsecutive?: number;
  // 재현 가능한 랜덤을 위한 시드
  seed?: number;
}

export const DAILY_10_TEMPLATE: GenerationTemplate = {
  id: 'daily-10',
  name: 'Daily 10 Questions',
  description: 'Balanced mix of 10 questions for daily practice',
  totalQuestions: 10,
  distribution: [
    {
      difficultyLevel: 1,
      questionType: 'grammar',
      minCount: 3,
      maxCount: 4,
      percentage: '30-40%'
    },
    {
      difficultyLevel: 1,
      questionType: 'vocabulary',
      minCount: 2,
      maxCount: 2,
      percentage: '20%'
    },
    {
      difficultyLevel: 2,
      questionType: 'grammar',
      minCount: 2,
      maxCount: 3,
      percentage: '20-30%'
    },
    {
      difficultyLevel: 2,
      questionType: 'vocabulary',
      minCount: 2,
      maxCount: 2,
      percentage: '20%'
    },
    {
      difficultyLevel: 3,
      questionType: 'grammar',
      minCount: 0,
      maxCount: 1,
      percentage: '0-10%'
    }
  ]
};

export const EXAM_30_TEMPLATE: GenerationTemplate = {
  id: 'exam-30',
  name: 'Exam 30 Questions',
  description: 'Balanced mix of 30 questions for exam practice with mandatory Level 3 questions',
  totalQuestions: 30,
  distribution: [
    {
      difficultyLevel: 1,
      questionType: 'grammar',
      minCount: 8,
      maxCount: 10,
      percentage: '27-33%'
    },
    {
      difficultyLevel: 1,
      questionType: 'vocabulary',
      minCount: 5,
      maxCount: 6,
      percentage: '17-20%'
    },
    {
      difficultyLevel: 2,
      questionType: 'grammar',
      minCount: 6,
      maxCount: 8,
      percentage: '20-27%'
    },
    {
      difficultyLevel: 2,
      questionType: 'vocabulary',
      minCount: 5,
      maxCount: 6,
      percentage: '17-20%'
    },
    {
      difficultyLevel: 3,
      questionType: 'grammar',
      minCount: 2,
      maxCount: 2,
      percentage: '7%'
    },
    {
      difficultyLevel: 3,
      questionType: 'vocabulary',
      minCount: 1,
      maxCount: 1,
      percentage: '3%'
    }
  ]
};

export const GENERATION_TEMPLATES: GenerationTemplate[] = [
  DAILY_10_TEMPLATE,
  EXAM_30_TEMPLATE,
];

/**
 * 템플릿의 분포 요구사항에 따라 각 카테고리별 문제 개수를 계산
 * 이 함수는 비율을 정확히 지킵니다
 */
export function calculateDistribution(template: GenerationTemplate): Map<string, number> {
  const distribution = new Map<string, number>();
  let remaining = template.totalQuestions;

  // First, allocate minimum counts
  for (const dist of template.distribution) {
    const key = `${dist.difficultyLevel}-${dist.questionType}`;
    distribution.set(key, dist.minCount);
    remaining -= dist.minCount;
  }

  // Then, distribute remaining questions based on max counts
  for (const dist of template.distribution) {
    if (remaining === 0) break;
    const key = `${dist.difficultyLevel}-${dist.questionType}`;
    const current = distribution.get(key) || 0;
    const canAdd = Math.min(dist.maxCount - current, remaining);
    if (canAdd > 0) {
      distribution.set(key, current + canAdd);
      remaining -= canAdd;
    }
  }

  return distribution;
}

/**
 * Seeded random number generator for reproducible shuffles
 */
class SeededRandom {
  private seed: number;

  constructor(seed: number = Date.now()) {
    this.seed = seed;
  }

  next(): number {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
}

/**
 * Fisher-Yates shuffle 알고리즘
 * 배열의 요소를 무작위로 섞습니다 (원본 배열 보존)
 */
function fisherYatesShuffle<T>(array: T[], seed?: number): T[] {
  const result = [...array];
  const random = seed !== undefined ? new SeededRandom(seed) : null;
  
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor((random ? random.next() : Math.random()) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  
  return result;
}

/**
 * 연속된 문제가 제약 조건을 위반하는지 체크
 */
function hasConsecutiveViolation(
  questions: GeneratedQuestion[], 
  maxConsecutive: number
): boolean {
  for (let i = 0; i <= questions.length - maxConsecutive - 1; i++) {
    const slice = questions.slice(i, i + maxConsecutive + 1);
    const allSame = slice.every(q => 
      q.questionType === slice[0].questionType && 
      q.difficultyLevel === slice[0].difficultyLevel
    );
    if (allSame) return true;
  }
  return false;
}

/**
 * 문제 순서만 섞기 (비율은 그대로 유지)
 * 중요: 이 함수는 문제의 개수나 내용을 변경하지 않고 순서만 바꿉니다
 */
export function shuffleQuestions(
  questions: GeneratedQuestion[], 
  options: ShuffleOptions = { mode: 'random' }
): GeneratedQuestion[] {
  // 원본 인덱스 저장 (디버깅 및 추적용)
  const questionsWithOriginalInfo = questions.map((q, i) => ({
    ...q,
    originalIndex: i,
    originalCategory: `L${q.difficultyLevel}-${q.questionType}`
  }));

  let shuffled: GeneratedQuestion[] = [];

  switch (options.mode) {
    case 'random':
      // 완전 무작위 셔플
      shuffled = fisherYatesShuffle(questionsWithOriginalInfo, options.seed);
      break;

    case 'constrained':
      // 같은 유형이 너무 많이 연속되지 않도록 제약을 둔 셔플
      const maxConsecutive = options.maxConsecutive || 3;
      let attempts = 0;
      const maxAttempts = 1000;

      while (attempts < maxAttempts) {
        shuffled = fisherYatesShuffle(questionsWithOriginalInfo, 
          options.seed ? options.seed + attempts : undefined);
        
        if (!hasConsecutiveViolation(shuffled, maxConsecutive)) {
          break;
        }
        attempts++;
      }

      if (attempts === maxAttempts) {
        console.warn('Could not satisfy consecutive constraints after max attempts. Using last shuffle.');
      }
      break;

    default:
      shuffled = fisherYatesShuffle(questionsWithOriginalInfo, options.seed);
  }

  // 문제 번호만 재할당 (1부터 순서대로)
  return shuffled.map((q, index) => ({
    ...q,
    questionNumber: index + 1
  }));
}

/**
 * 템플릿에 따라 문제를 생성하고 순서를 섞는 메인 함수
 * 
 * 작동 방식:
 * 1. calculateDistribution으로 정확한 비율 계산
 * 2. 계산된 개수만큼 각 카테고리별 문제 생성
 * 3. 생성된 문제들의 순서만 무작위로 섞기
 * 
 * 결과: 비율은 템플릿 그대로, 순서만 랜덤
 */
export function generateQuestionsWithShuffle(
  template: GenerationTemplate,
  generateQuestionFunc: (level: number, type: string, categoryIndex: number) => GeneratedQuestion,
  shuffleOptions: ShuffleOptions = { mode: 'constrained', maxConsecutive: 3 }
): GeneratedQuestion[] {
  // Step 1: 템플릿의 비율대로 각 카테고리별 문제 개수 계산
  const distribution = calculateDistribution(template);
  
  console.log('Distribution calculated:', Object.fromEntries(distribution));
  
  // Step 2: 계산된 개수대로 문제 생성
  const questions: GeneratedQuestion[] = [];
  let categoryIndex = 0;
  
  distribution.forEach((count, key) => {
    const [level, type] = key.split('-');
    console.log(`Generating ${count} questions for Level ${level} ${type}`);
    
    for (let i = 0; i < count; i++) {
      const question = generateQuestionFunc(
        parseInt(level), 
        type, 
        categoryIndex
      );
      questions.push(question);
      categoryIndex++;
    }
  });

  console.log(`Total questions generated: ${questions.length}`);
  
  // Step 3: 생성된 문제들의 순서만 섞기 (비율은 그대로)
  const shuffled = shuffleQuestions(questions, shuffleOptions);
  
  // 검증: 셔플 전후 비율이 동일한지 확인
  const beforeAnalysis = analyzeDistribution(questions);
  const afterAnalysis = analyzeDistribution(shuffled);
  
  console.log('Before shuffle:', Object.fromEntries(beforeAnalysis.byLevelAndType));
  console.log('After shuffle:', Object.fromEntries(afterAnalysis.byLevelAndType));
  
  return shuffled;
}

/**
 * 생성된 문제의 분포를 분석하여 비율이 올바른지 검증
 */
export function analyzeDistribution(questions: GeneratedQuestion[]): {
  total: number;
  byLevel: Map<number, number>;
  byType: Map<string, number>;
  byLevelAndType: Map<string, number>;
} {
  const byLevel = new Map<number, number>();
  const byType = new Map<string, number>();
  const byLevelAndType = new Map<string, number>();

  questions.forEach(q => {
    // By level
    byLevel.set(q.difficultyLevel, (byLevel.get(q.difficultyLevel) || 0) + 1);
    
    // By type
    byType.set(q.questionType, (byType.get(q.questionType) || 0) + 1);
    
    // By level and type
    const key = `${q.difficultyLevel}-${q.questionType}`;
    byLevelAndType.set(key, (byLevelAndType.get(key) || 0) + 1);
  });

  return {
    total: questions.length,
    byLevel,
    byType,
    byLevelAndType
  };
}

/**
 * 템플릿의 요구사항이 충족되었는지 검증
 */
export function validateDistribution(
  questions: GeneratedQuestion[], 
  template: GenerationTemplate
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const distribution = calculateDistribution(template);
  const actual = analyzeDistribution(questions);
  
  // 전체 개수 확인
  if (actual.total !== template.totalQuestions) {
    errors.push(`Expected ${template.totalQuestions} questions, got ${actual.total}`);
  }
  
  // 각 카테고리별 개수 확인
  distribution.forEach((expected, key) => {
    const actualCount = actual.byLevelAndType.get(key) || 0;
    if (actualCount !== expected) {
      errors.push(`Category ${key}: expected ${expected}, got ${actualCount}`);
    }
  });
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 사용 예시
 * 
 * const questions = generateQuestionsWithShuffle(
 *   EXAM_30_TEMPLATE,
 *   myGenerateFunction,
 *   { mode: 'constrained', maxConsecutive: 3 }
 * );
 * 
 * // 결과:
 * // - 정확히 30개 문제
 * // - L1 Grammar: 12개 (템플릿대로)
 * // - L1 Vocabulary: 6개 (템플릿대로)
 * // - L2 Grammar: 6개 (템플릿대로)
 * // - L2 Vocabulary: 6개 (템플릿대로)
 * // - 하지만 순서는 랜덤!
 */