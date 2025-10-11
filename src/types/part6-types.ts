/**
 * TOEIC Part 6 전용 타입 정의
 * Part 5 구조를 참고하여 Part 6에 맞게 확장
 */

// ============================================
// Part 6 Passage 타입
// ============================================

export interface Part6Passage {
  // Passage 식별 정보
  passageId: string;              // 예: "EXAM_T1_P6_PASSAGE_1" 또는 "PRAC_2025_10_09_P6_PASSAGE_1"
  passageNumber: number;          // 1-4 (시험지 내 passage 순서)
  
  // Passage 내용
  passageText: string;            // 지문 본문 (빈칸 포함) - English
  passageTextKorean?: string;     // 한글 번역 (빈칸 포함) - Korean
  
  // Passage 메타데이터
  documentType: string;           // "email", "letter", "memo", "notice", "article" 등
  title: string;                  // 문서 제목
  questionRange: string;          // "131-134", "135-138" 등
  
  // 연결된 문제들
  questions: Part6Question[];     // 정확히 4개의 문제
}

// ============================================
// Part 6 Question 타입 (Part 5 기반)
// ============================================

export interface Part6Question {
  // 기본 식별 정보 (Part 5와 동일)
  id: string;                     // 예: "EXAM_T1_L2_GRAM_Q131" 또는 "PRAC_2025_10_09_Q131"
  passageId: string;              // 어느 Passage에 속하는지
  questionNumber: number;         // 131-146 (Part 6 문제 번호)
  
  // 문제 타입 (Part 6 특화)
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
  questionCategory?: string;      // 세부 카테고리 (예: "verb tense", "preposition" 등)
  
  // 문제 내용
  questionText: string;           // 문제 텍스트 (sentence-insertion의 경우 삽입할 문장)
  options: [string, string, string, string];  // 4개의 선택지
  correctAnswerIndex: 0 | 1 | 2 | 3;          // 정답 인덱스 (0-3)
  correctAnswer: string;          // 정답 텍스트
  
  // 난이도 및 설명
  difficultyLevel: 1 | 2 | 3;     // 1=쉬움, 2=중간, 3=어려움
  explanation: string;            // 상세 해설 (한글)
  grammarPoint?: string;          // 문법 포인트
  tags: string[];                 // 태그 배열
  
  // 상세 해설 구조화 (선택)
  detailedExplanation?: {
    problemAnalysis: string;      // 문제 분석
    wrongAnswerNote: string[];    // 오답 노트 (각 선택지별)
    keyPoint: string;             // 핵심 포인트
    exampleSentence: string;      // 예문
    tags: string[];               // 세부 태그
  };
  
  // 메타데이터 (Part 5와 동일)
  status?: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt?: Date | string;
  updatedAt?: Date | string;
  createdBy?: string;
  updatedBy?: string;
  version?: number;
}

// ============================================
// Part 6 Generation Request
// ============================================

export interface Part6GenerationRequest {
  // 생성 모드
  mode: 'exam' | 'practice';
  template: 'exam-16' | 'practice-4';  // exam: 4 passages (16 questions), practice: 1 passage (4 questions)
  
  // 시험/연습 정보
  testNumber?: number;            // exam 모드일 때 필수
  date?: string;                  // practice 모드일 때 필수 (YYYY-MM-DD)
  
  // 생성 옵션 (선택)
  topics?: string[];              // 원하는 주제들
  documentTypes?: string[];       // 원하는 문서 타입들
  difficulty?: 1 | 2 | 3;         // 난이도
}

// ============================================
// Part 6 Generation Response
// ============================================

export interface Part6GenerationResponse {
  passages: Part6Passage[];       // 생성된 Passage 배열
  rawContent: string;             // 원본 GPT 응답 (디버깅용)
  
  metadata: {
    generatedAt: string;          // 생성 시각
    model: string;                // 사용 모델
    totalTokens: number;          // 사용 토큰
    mode: string;                 // 생성 모드
    testNumber?: number;          // 시험 번호
    date?: string;                // 날짜
    passageCount: number;         // Passage 개수
    questionCount: number;        // 총 문제 개수
  };
}

// ============================================
// Part 6 Bulk Import Result
// ============================================

export interface Part6BulkImportResult {
  success: number;                // 성공한 문제 수
  failed: number;                 // 실패한 문제 수
  errors: string[];               // 에러 메시지 배열
  duplicates?: number;            // 중복 문제 수
  passageIds: string[];           // 저장된 Passage ID들
}

// ============================================
// Helper Types
// ============================================

/**
 * Part 6 문제 생성을 위한 설정
 */
export interface PassageConfig {
  topic: string;                  // 주제 (예: "technology, workplace")
  documentType: string;           // 문서 타입 (예: "email")
  difficulty?: 1 | 2 | 3;         // 난이도
  startQuestionNum: number;       // 시작 문제 번호 (131, 135, 139, 143)
}

/**
 * Part 6 전용 필터 옵션
 */
export interface Part6FilterOptions {
  mode?: 'exam' | 'practice';
  status?: Part6Question['status'];
  difficultyLevel?: number[];
  questionType?: ('grammar' | 'vocabulary' | 'sentence-insertion')[];
  documentType?: string[];
  passageNumber?: number[];
  tags?: string[];
  search?: string;
  dateRange?: [Date, Date];
  limit?: number;
  offset?: number;
}

