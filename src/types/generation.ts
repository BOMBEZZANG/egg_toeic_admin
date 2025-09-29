export interface GeneratedQuestion {
  id: string;
  questionNumber: number;
  questionType: 'grammar' | 'vocabulary';
  questionCategory: string;
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex: 0 | 1 | 2 | 3;
  difficultyLevel: 1 | 2 | 3;
  explanation: string;
  grammarPoint: string;
  tags: string[];
}

export interface GenerationRequest {
  mode: 'exam' | 'practice';
  quantity: number;
  difficultyLevel?: 1 | 2 | 3;  // Made optional for mixed levels
  questionType: 'grammar' | 'vocabulary' | 'mixed';
  testNumber?: number;  // For exam mode
  date?: string;        // For practice mode
  specificTopics?: string[];
  avoidTopics?: string[];
  customInstructions?: string;
  templateId?: string;
  startQuestionNumber?: number; // For continuous numbering in templates
}

export interface ValidationError {
  index: number;
  field: string;
  message: string;
}

export interface ValidationResult {
  passed: boolean;
  errors: ValidationError[];
}

export interface GenerationMetadata {
  generationId: string;
  timestamp: Date;
  model: string;
  promptTemplate: string;
  tokensUsed: number;
  estimatedCost: number;
  generationTime: number;
}

export interface GenerationResponse {
  questions: GeneratedQuestion[];
  metadata: GenerationMetadata;
  validation: ValidationResult;
}

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  category: 'exam' | 'practice' | 'custom';
  template: string;
  variables: TemplateVariable[];
  examples: GeneratedQuestion[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
  successRate: number;
  usageCount: number;
}

export interface TemplateVariable {
  name: string;
  description: string;
  defaultValue?: string;
  required: boolean;
  type: 'string' | 'number' | 'array';
}

export interface BulkGenerationConfig {
  totalQuestions: number;
  batchSize: number;
  mode: 'exam' | 'practice';
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary' | 'mixed';
  testNumber?: number;
  date?: string;
  delay?: number; // delay between batches in ms
}

export interface GenerationResult {
  batchNumber: number;
  questions: GeneratedQuestion[];
  metadata: GenerationMetadata;
  validation: ValidationResult;
  success: boolean;
  error?: string;
}

export interface CostMetrics {
  currentSession: number;
  dailyCost: number;
  monthlyCost: number;
  questionsGenerated: number;
  dailyTokens: number;
  successRate: number;
  approvedQuestions: number;
  totalTokens: number;
  averageCostPerQuestion: number;
}

export interface GenerationHistory {
  id: string;
  timestamp: Date;
  request: GenerationRequest;
  response: GenerationResponse;
  userId: string;
  userName: string;
  saved: boolean;
  approved: number;
  rejected: number;
}

export interface GenerationStats {
  totalGenerated: number;
  successRate: number;
  averageCost: number;
  mostUsedTemplates: Array<{ template: PromptTemplate; count: number }>;
  generationsByType: Record<'grammar' | 'vocabulary' | 'mixed', number>;
  generationsByDifficulty: Record<1 | 2 | 3, number>;
  recentActivity: GenerationHistory[];
}