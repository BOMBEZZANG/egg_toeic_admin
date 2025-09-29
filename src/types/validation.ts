export interface ValidationResult {
  validation_results: {
    duplicate_options: {
      has_duplicates: boolean;
      duplicated_items: string[];
    };
    correct_answer_validity: {
      is_valid: boolean;
      confidence_score: number;
      actual_correct_option: string;
      reasoning: string;
    };
    explanation_quality: {
      score: number;
      is_korean: boolean;
      feedback: string;
      suggestions: string[];
    };
    difficulty_assessment: {
      stated_level: number;
      assessed_level: number;
      is_consistent: boolean;
    };
    overall_quality: {
      score: number;
      strengths: string[];
      weaknesses: string[];
      improvement_suggestions: string[];
    };
  };
  validation_passed: boolean;
  requires_regeneration: boolean;
  priority_issues: string[];
}

export interface QuestionValidationSummary {
  questionId: string;
  questionNumber: number;
  validationResult: ValidationResult;
  overallScore: number;
  passed: boolean;
  criticalIssues: string[];
}

export interface BatchValidationResult {
  questions: QuestionValidationSummary[];
  batchSummary: {
    totalQuestions: number;
    passedQuestions: number;
    failedQuestions: number;
    averageScore: number;
    commonIssues: string[];
  };
  overallPassed: boolean;
}

export interface ValidationProgress {
  completed: number;
  total: number;
  currentQuestion: string;
}

export type ValidationStatus = 'pending' | 'validating' | 'completed' | 'failed';

export interface ValidationState {
  status: ValidationStatus;
  progress?: ValidationProgress;
  result?: BatchValidationResult;
  error?: string;
}