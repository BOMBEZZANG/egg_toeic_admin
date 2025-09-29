import { FirestoreError } from 'firebase/firestore';

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ApiError {
  message: string;
  code: string;
  details?: any;
  timestamp: string;
  operation?: string;
}

export class MetadataValidationError extends Error {
  public readonly errors: ValidationError[];
  public readonly code: string;

  constructor(errors: ValidationError[], message = 'Validation failed') {
    super(message);
    this.name = 'MetadataValidationError';
    this.errors = errors;
    this.code = 'VALIDATION_ERROR';
  }
}

export class BatchOperationError extends Error {
  public readonly batchId: string;
  public readonly failedItems: number;
  public readonly code: string;

  constructor(batchId: string, failedItems: number, message: string) {
    super(message);
    this.name = 'BatchOperationError';
    this.batchId = batchId;
    this.failedItems = failedItems;
    this.code = 'BATCH_OPERATION_ERROR';
  }
}

export class MetadataServiceError extends Error {
  public readonly code: string;
  public readonly operation: string;
  public readonly retryable: boolean;

  constructor(message: string, code: string, operation: string, retryable = false) {
    super(message);
    this.name = 'MetadataServiceError';
    this.code = code;
    this.operation = operation;
    this.retryable = retryable;
  }
}

export const ERROR_CODES = {
  // Validation errors
  REQUIRED_FIELD: 'REQUIRED_FIELD',
  INVALID_FORMAT: 'INVALID_FORMAT',
  INVALID_RANGE: 'INVALID_RANGE',
  DUPLICATE_VALUE: 'DUPLICATE_VALUE',
  INVALID_TYPE: 'INVALID_TYPE',

  // Firestore errors
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  DEADLINE_EXCEEDED: 'DEADLINE_EXCEEDED',
  RESOURCE_EXHAUSTED: 'RESOURCE_EXHAUSTED',
  UNAVAILABLE: 'UNAVAILABLE',

  // Business logic errors
  INSUFFICIENT_QUOTA: 'INSUFFICIENT_QUOTA',
  INVALID_OPERATION: 'INVALID_OPERATION',
  CONCURRENCY_ERROR: 'CONCURRENCY_ERROR',
  DATA_CORRUPTION: 'DATA_CORRUPTION',

  // System errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT_ERROR: 'TIMEOUT_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export const ERROR_MESSAGES = {
  [ERROR_CODES.REQUIRED_FIELD]: 'This field is required',
  [ERROR_CODES.INVALID_FORMAT]: 'Invalid format provided',
  [ERROR_CODES.INVALID_RANGE]: 'Value is outside acceptable range',
  [ERROR_CODES.DUPLICATE_VALUE]: 'Duplicate value not allowed',
  [ERROR_CODES.INVALID_TYPE]: 'Invalid data type',
  [ERROR_CODES.PERMISSION_DENIED]: 'Permission denied. Check Firebase security rules.',
  [ERROR_CODES.NOT_FOUND]: 'Requested resource not found',
  [ERROR_CODES.ALREADY_EXISTS]: 'Resource already exists',
  [ERROR_CODES.DEADLINE_EXCEEDED]: 'Operation timed out. Please try again.',
  [ERROR_CODES.RESOURCE_EXHAUSTED]: 'Too many requests. Please try again later.',
  [ERROR_CODES.UNAVAILABLE]: 'Service temporarily unavailable. Please try again.',
  [ERROR_CODES.INSUFFICIENT_QUOTA]: 'Insufficient quota for this operation',
  [ERROR_CODES.INVALID_OPERATION]: 'Invalid operation for current state',
  [ERROR_CODES.CONCURRENCY_ERROR]: 'Concurrency conflict. Please retry.',
  [ERROR_CODES.DATA_CORRUPTION]: 'Data corruption detected',
  [ERROR_CODES.NETWORK_ERROR]: 'Network error occurred',
  [ERROR_CODES.TIMEOUT_ERROR]: 'Operation timed out',
  [ERROR_CODES.INTERNAL_ERROR]: 'Internal server error',
} as const;

// Validation utilities
export const validators = {
  required: (value: any, fieldName: string): ValidationError | null => {
    if (value === null || value === undefined || value === '') {
      return {
        field: fieldName,
        message: ERROR_MESSAGES[ERROR_CODES.REQUIRED_FIELD],
        code: ERROR_CODES.REQUIRED_FIELD,
      };
    }
    return null;
  },

  string: (value: any, fieldName: string): ValidationError | null => {
    if (typeof value !== 'string') {
      return {
        field: fieldName,
        message: 'Must be a string',
        code: ERROR_CODES.INVALID_TYPE,
      };
    }
    return null;
  },

  number: (value: any, fieldName: string): ValidationError | null => {
    if (typeof value !== 'number' || isNaN(value)) {
      return {
        field: fieldName,
        message: 'Must be a valid number',
        code: ERROR_CODES.INVALID_TYPE,
      };
    }
    return null;
  },

  positiveInteger: (value: any, fieldName: string): ValidationError | null => {
    const numberError = validators.number(value, fieldName);
    if (numberError) return numberError;

    if (!Number.isInteger(value) || value <= 0) {
      return {
        field: fieldName,
        message: 'Must be a positive integer',
        code: ERROR_CODES.INVALID_RANGE,
      };
    }
    return null;
  },

  range: (value: any, min: number, max: number, fieldName: string): ValidationError | null => {
    const numberError = validators.number(value, fieldName);
    if (numberError) return numberError;

    if (value < min || value > max) {
      return {
        field: fieldName,
        message: `Must be between ${min} and ${max}`,
        code: ERROR_CODES.INVALID_RANGE,
      };
    }
    return null;
  },

  array: (value: any, fieldName: string): ValidationError | null => {
    if (!Array.isArray(value)) {
      return {
        field: fieldName,
        message: 'Must be an array',
        code: ERROR_CODES.INVALID_TYPE,
      };
    }
    return null;
  },

  nonEmptyArray: (value: any, fieldName: string): ValidationError | null => {
    const arrayError = validators.array(value, fieldName);
    if (arrayError) return arrayError;

    if (value.length === 0) {
      return {
        field: fieldName,
        message: 'Array cannot be empty',
        code: ERROR_CODES.INVALID_RANGE,
      };
    }
    return null;
  },

  dateString: (value: any, fieldName: string): ValidationError | null => {
    const stringError = validators.string(value, fieldName);
    if (stringError) return stringError;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(value)) {
      return {
        field: fieldName,
        message: 'Must be in YYYY-MM-DD format',
        code: ERROR_CODES.INVALID_FORMAT,
      };
    }

    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return {
        field: fieldName,
        message: 'Must be a valid date',
        code: ERROR_CODES.INVALID_FORMAT,
      };
    }

    return null;
  },

  enum: <T extends string>(value: any, allowedValues: T[], fieldName: string): ValidationError | null => {
    if (!allowedValues.includes(value)) {
      return {
        field: fieldName,
        message: `Must be one of: ${allowedValues.join(', ')}`,
        code: ERROR_CODES.INVALID_FORMAT,
      };
    }
    return null;
  },

  questionType: (value: any, fieldName: string): ValidationError | null => {
    return validators.enum(value, ['grammar', 'vocabulary'], fieldName);
  },

  difficultyLevel: (value: any, fieldName: string): ValidationError | null => {
    const numberError = validators.number(value, fieldName);
    if (numberError) return numberError;

    if (![1, 2, 3].includes(value)) {
      return {
        field: fieldName,
        message: 'Must be 1, 2, or 3',
        code: ERROR_CODES.INVALID_RANGE,
      };
    }
    return null;
  },

  questionMode: (value: any, fieldName: string): ValidationError | null => {
    return validators.enum(value, ['practice', 'exam'], fieldName);
  },

  examDifficulty: (value: any, fieldName: string): ValidationError | null => {
    return validators.enum(value, ['beginner', 'intermediate', 'advanced'], fieldName);
  },
};

// Error handling utilities
export function handleFirestoreError(error: FirestoreError, operation: string): never {
  console.error(`Firestore error in ${operation}:`, error);

  const errorCodeMap: Record<string, string> = {
    'permission-denied': ERROR_CODES.PERMISSION_DENIED,
    'not-found': ERROR_CODES.NOT_FOUND,
    'already-exists': ERROR_CODES.ALREADY_EXISTS,
    'deadline-exceeded': ERROR_CODES.DEADLINE_EXCEEDED,
    'resource-exhausted': ERROR_CODES.RESOURCE_EXHAUSTED,
    'unavailable': ERROR_CODES.UNAVAILABLE,
  };

  const mappedCode = errorCodeMap[error.code] || ERROR_CODES.INTERNAL_ERROR;
  const message = ERROR_MESSAGES[mappedCode] || error.message;

  throw new MetadataServiceError(message, mappedCode, operation, ['unavailable', 'deadline-exceeded'].includes(error.code));
}

export function createApiError(
  message: string,
  code: string,
  operation?: string,
  details?: any
): ApiError {
  return {
    message,
    code,
    details,
    timestamp: new Date().toISOString(),
    operation,
  };
}

export function validatePracticeSetRequest(data: any): ValidationError[] {
  const errors: ValidationError[] = [];

  // Required fields
  [
    validators.required(data.date, 'date'),
    validators.dateString(data.date, 'date'),
    validators.required(data.questionCount, 'questionCount'),
    validators.positiveInteger(data.questionCount, 'questionCount'),
    validators.required(data.level1Count, 'level1Count'),
    validators.positiveInteger(data.level1Count, 'level1Count'),
    validators.required(data.level2Count, 'level2Count'),
    validators.positiveInteger(data.level2Count, 'level2Count'),
    validators.required(data.grammarCount, 'grammarCount'),
    validators.positiveInteger(data.grammarCount, 'grammarCount'),
    validators.required(data.vocabularyCount, 'vocabularyCount'),
    validators.positiveInteger(data.vocabularyCount, 'vocabularyCount'),
    validators.required(data.source, 'source'),
    validators.enum(data.source, ['gpt', 'manual', 'csv'], 'source'),
    validators.required(data.userId, 'userId'),
    validators.string(data.userId, 'userId'),
  ].forEach(error => error && errors.push(error));

  // Business logic validation
  if (data.level1Count + data.level2Count !== data.questionCount) {
    errors.push({
      field: 'levelCounts',
      message: 'Level counts must sum to total question count',
      code: ERROR_CODES.INVALID_RANGE,
    });
  }

  if (data.grammarCount + data.vocabularyCount !== data.questionCount) {
    errors.push({
      field: 'typeCounts',
      message: 'Grammar and vocabulary counts must sum to total question count',
      code: ERROR_CODES.INVALID_RANGE,
    });
  }

  // Optional fields
  if (data.categories && !Array.isArray(data.categories)) {
    errors.push({
      field: 'categories',
      message: 'Categories must be an array',
      code: ERROR_CODES.INVALID_TYPE,
    });
  }

  if (data.customPrompt && typeof data.customPrompt !== 'string') {
    errors.push({
      field: 'customPrompt',
      message: 'Custom prompt must be a string',
      code: ERROR_CODES.INVALID_TYPE,
    });
  }

  return errors;
}

export function validateExamRoundRequest(data: any): ValidationError[] {
  const errors: ValidationError[] = [];

  // Required fields
  [
    validators.required(data.roundId, 'roundId'),
    validators.string(data.roundId, 'roundId'),
    validators.required(data.roundNumber, 'roundNumber'),
    validators.positiveInteger(data.roundNumber, 'roundNumber'),
    validators.required(data.questionCount, 'questionCount'),
    validators.positiveInteger(data.questionCount, 'questionCount'),
    validators.required(data.level1Count, 'level1Count'),
    validators.positiveInteger(data.level1Count, 'level1Count'),
    validators.required(data.level2Count, 'level2Count'),
    validators.positiveInteger(data.level2Count, 'level2Count'),
    validators.required(data.grammarCount, 'grammarCount'),
    validators.positiveInteger(data.grammarCount, 'grammarCount'),
    validators.required(data.vocabularyCount, 'vocabularyCount'),
    validators.positiveInteger(data.vocabularyCount, 'vocabularyCount'),
    validators.required(data.difficulty, 'difficulty'),
    validators.examDifficulty(data.difficulty, 'difficulty'),
    validators.required(data.timeLimit, 'timeLimit'),
    validators.positiveInteger(data.timeLimit, 'timeLimit'),
    validators.required(data.passingScore, 'passingScore'),
    validators.range(data.passingScore, 0, 100, 'passingScore'),
    validators.required(data.source, 'source'),
    validators.enum(data.source, ['gpt', 'manual', 'csv'], 'source'),
    validators.required(data.userId, 'userId'),
    validators.string(data.userId, 'userId'),
  ].forEach(error => error && errors.push(error));

  // Business logic validation
  if (data.level1Count + data.level2Count !== data.questionCount) {
    errors.push({
      field: 'levelCounts',
      message: 'Level counts must sum to total question count',
      code: ERROR_CODES.INVALID_RANGE,
    });
  }

  if (data.grammarCount + data.vocabularyCount !== data.questionCount) {
    errors.push({
      field: 'typeCounts',
      message: 'Grammar and vocabulary counts must sum to total question count',
      code: ERROR_CODES.INVALID_RANGE,
    });
  }

  // Round ID format validation
  if (data.roundId && !/^[A-Za-z0-9_-]+$/.test(data.roundId)) {
    errors.push({
      field: 'roundId',
      message: 'Round ID can only contain letters, numbers, hyphens, and underscores',
      code: ERROR_CODES.INVALID_FORMAT,
    });
  }

  // Optional fields
  if (data.customPrompt && typeof data.customPrompt !== 'string') {
    errors.push({
      field: 'customPrompt',
      message: 'Custom prompt must be a string',
      code: ERROR_CODES.INVALID_TYPE,
    });
  }

  return errors;
}

export function validateQuestionData(question: any, index: number = 0): ValidationError[] {
  const errors: ValidationError[] = [];
  const prefix = index > 0 ? `questions[${index}].` : '';

  [
    validators.required(question.questionText, `${prefix}questionText`),
    validators.string(question.questionText, `${prefix}questionText`),
    validators.required(question.options, `${prefix}options`),
    validators.nonEmptyArray(question.options, `${prefix}options`),
    validators.required(question.correctAnswerIndex, `${prefix}correctAnswerIndex`),
    validators.range(question.correctAnswerIndex, 0, 3, `${prefix}correctAnswerIndex`),
    validators.required(question.difficultyLevel, `${prefix}difficultyLevel`),
    validators.difficultyLevel(question.difficultyLevel, `${prefix}difficultyLevel`),
    validators.required(question.questionType, `${prefix}questionType`),
    validators.questionType(question.questionType, `${prefix}questionType`),
    validators.required(question.explanation, `${prefix}explanation`),
    validators.string(question.explanation, `${prefix}explanation`),
    validators.required(question.tags, `${prefix}tags`),
    validators.nonEmptyArray(question.tags, `${prefix}tags`),
  ].forEach(error => error && errors.push(error));

  // Validate options array
  if (Array.isArray(question.options)) {
    if (question.options.length !== 4) {
      errors.push({
        field: `${prefix}options`,
        message: 'Must have exactly 4 options',
        code: ERROR_CODES.INVALID_RANGE,
      });
    } else {
      question.options.forEach((option: any, optionIndex: number) => {
        if (!option || typeof option !== 'string' || option.trim() === '') {
          errors.push({
            field: `${prefix}options[${optionIndex}]`,
            message: 'Option cannot be empty',
            code: ERROR_CODES.REQUIRED_FIELD,
          });
        }
      });
    }
  }

  return errors;
}

// Retry utility for operations
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (error instanceof MetadataServiceError && !error.retryable) {
        throw error;
      }

      if (attempt === maxAttempts) {
        break;
      }

      // Exponential backoff
      await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
    }
  }

  throw lastError!;
}

// Logging utility for errors
export function logError(error: Error, context: string, metadata?: any): void {
  const logEntry = {
    timestamp: new Date().toISOString(),
    context,
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
    metadata,
  };

  console.error('Error logged:', JSON.stringify(logEntry, null, 2));
}

export default {
  ERROR_CODES,
  ERROR_MESSAGES,
  validators,
  handleFirestoreError,
  createApiError,
  validatePracticeSetRequest,
  validateExamRoundRequest,
  validateQuestionData,
  withRetry,
  logError,
  MetadataValidationError,
  BatchOperationError,
  MetadataServiceError,
};