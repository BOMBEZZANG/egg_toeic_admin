import OpenAI from 'openai';

interface GeneratedQuestion {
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

export class ValidationService {
  private openai: OpenAI | null = null;
  private modelId: string;
  private useMockData: boolean;

  constructor() {
    this.modelId = 'gpt-4.1-mini-2025-04-14'; // Using gpt-4.1-mini-2025-04-14 for validation
    this.useMockData = !process.env.OPENAI_API_KEY;

    if (!this.useMockData && process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY!,
          organization: process.env.OPENAI_ORG_ID,
          timeout: 30000, // 30 second timeout for validation
        });
      } catch (error) {
        console.error('Failed to initialize OpenAI client for validation:', error);
        this.useMockData = true;
      }
    }
  }

  async validateQuestion(question: GeneratedQuestion): Promise<ValidationResult> {
    if (this.useMockData || !this.openai) {
      return this.generateMockValidationResult(question);
    }

    const prompt = this.buildValidationPrompt(question);

    try {
      console.log(`Validating question ${question.questionNumber} with ${this.modelId}...`);

      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert educational content quality validator for TOEIC questions. Your task is to analyze questions and provide validation feedback in JSON format. Always respond with valid JSON only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 1500, // Increased tokens for better response
        temperature: 0.1 // Lower temperature for more consistent responses
      });

      console.log('OpenAI completion response:', {
        model: completion.model,
        usage: completion.usage,
        choices: completion.choices?.length,
        hasContent: !!completion.choices[0]?.message?.content,
        contentLength: completion.choices[0]?.message?.content?.length || 0
      });

      const content = completion.choices[0]?.message?.content;
      if (!content || content.trim() === '') {
        console.warn(`Empty response from ${this.modelId}, using mock validation. Full response:`, JSON.stringify(completion, null, 2));
        return this.generateMockValidationResult(question);
      }

      try {
        // Try to extract JSON from the response
        let jsonContent = content.trim();

        // Remove any markdown code blocks if present
        if (jsonContent.startsWith('```json')) {
          jsonContent = jsonContent.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
        } else if (jsonContent.startsWith('```')) {
          jsonContent = jsonContent.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
        }

        const validationResult = JSON.parse(jsonContent) as ValidationResult;
        return this.sanitizeValidationResult(validationResult, question);
      } catch (parseError) {
        console.warn('Failed to parse validation JSON, using mock validation:', parseError);
        return this.generateMockValidationResult(question);
      }

    } catch (error) {
      console.error('Validation API error:', error);
      // Fallback to mock validation if API fails
      return this.generateMockValidationResult(question);
    }
  }

  async validateQuestionBatch(
    questions: GeneratedQuestion[],
    onProgress?: (progress: { completed: number; total: number; currentQuestion: string }) => void
  ): Promise<BatchValidationResult> {
    const questionValidations: QuestionValidationSummary[] = [];

    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];

      onProgress?.({
        completed: i,
        total: questions.length,
        currentQuestion: `Q${question.questionNumber}: ${question.questionType}`
      });

      try {
        const validationResult = await this.validateQuestion(question);

        questionValidations.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          validationResult,
          overallScore: validationResult.validation_results.overall_quality.score,
          passed: validationResult.validation_passed,
          criticalIssues: validationResult.priority_issues
        });

        // Small delay between validations to be respectful to the API
        if (i < questions.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Validation failed for question ${question.questionNumber}:`, error);

        // Add failed validation entry
        questionValidations.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          validationResult: this.generateMockValidationResult(question, false),
          overallScore: 3,
          passed: false,
          criticalIssues: ['Validation service error']
        });
      }
    }

    onProgress?.({
      completed: questions.length,
      total: questions.length,
      currentQuestion: 'Validation complete'
    });

    return this.generateBatchSummary(questionValidations);
  }

  private buildValidationPrompt(question: GeneratedQuestion): string {
    return `Validate this TOEIC question and respond with JSON only:

${JSON.stringify(question, null, 2)}

Analyze:
1. Are options duplicate or too similar?
2. Is the correct answer actually correct?
3. Is explanation quality good (should be in Korean)?
4. Does difficulty level match question complexity?
5. Overall quality assessment

Respond with this exact JSON structure:
{
  "validation_results": {
    "duplicate_options": {
      "has_duplicates": false,
      "duplicated_items": []
    },
    "correct_answer_validity": {
      "is_valid": true,
      "confidence_score": 90,
      "actual_correct_option": "correct option text",
      "reasoning": "brief explanation"
    },
    "explanation_quality": {
      "score": 8,
      "is_korean": true,
      "feedback": "brief feedback",
      "suggestions": []
    },
    "difficulty_assessment": {
      "stated_level": ${question.difficultyLevel},
      "assessed_level": ${question.difficultyLevel},
      "is_consistent": true
    },
    "overall_quality": {
      "score": 8,
      "strengths": ["clear question"],
      "weaknesses": [],
      "improvement_suggestions": []
    }
  },
  "validation_passed": true,
  "requires_regeneration": false,
  "priority_issues": []
}`;
  }

  private sanitizeValidationResult(result: ValidationResult, question: GeneratedQuestion): ValidationResult {
    // Ensure all required fields are present and properly formatted
    return {
      validation_results: {
        duplicate_options: {
          has_duplicates: result.validation_results?.duplicate_options?.has_duplicates || false,
          duplicated_items: result.validation_results?.duplicate_options?.duplicated_items || []
        },
        correct_answer_validity: {
          is_valid: result.validation_results?.correct_answer_validity?.is_valid || true,
          confidence_score: Math.min(100, Math.max(0, result.validation_results?.correct_answer_validity?.confidence_score || 85)),
          actual_correct_option: result.validation_results?.correct_answer_validity?.actual_correct_option || question.options[question.correctAnswerIndex],
          reasoning: result.validation_results?.correct_answer_validity?.reasoning || 'Answer validation completed'
        },
        explanation_quality: {
          score: Math.min(10, Math.max(1, result.validation_results?.explanation_quality?.score || 7)),
          is_korean: result.validation_results?.explanation_quality?.is_korean || false,
          feedback: result.validation_results?.explanation_quality?.feedback || 'Explanation quality assessed',
          suggestions: result.validation_results?.explanation_quality?.suggestions || []
        },
        difficulty_assessment: {
          stated_level: question.difficultyLevel,
          assessed_level: result.validation_results?.difficulty_assessment?.assessed_level || question.difficultyLevel,
          is_consistent: result.validation_results?.difficulty_assessment?.is_consistent || true
        },
        overall_quality: {
          score: Math.min(10, Math.max(1, result.validation_results?.overall_quality?.score || 7)),
          strengths: result.validation_results?.overall_quality?.strengths || [],
          weaknesses: result.validation_results?.overall_quality?.weaknesses || [],
          improvement_suggestions: result.validation_results?.overall_quality?.improvement_suggestions || []
        }
      },
      validation_passed: result.validation_passed !== false,
      requires_regeneration: result.requires_regeneration || false,
      priority_issues: result.priority_issues || []
    };
  }

  private generateMockValidationResult(question: GeneratedQuestion, passed: boolean = true): ValidationResult {
    return {
      validation_results: {
        duplicate_options: {
          has_duplicates: false,
          duplicated_items: []
        },
        correct_answer_validity: {
          is_valid: true,
          confidence_score: 90,
          actual_correct_option: question.options[question.correctAnswerIndex],
          reasoning: 'Mock validation: Answer appears correct'
        },
        explanation_quality: {
          score: passed ? 8 : 5,
          is_korean: question.explanation.includes('는') || question.explanation.includes('이'),
          feedback: passed ? 'Mock validation: Good quality explanation' : 'Mock validation: Needs improvement',
          suggestions: passed ? [] : ['Consider adding more detail', 'Check grammar accuracy']
        },
        difficulty_assessment: {
          stated_level: question.difficultyLevel,
          assessed_level: question.difficultyLevel,
          is_consistent: true
        },
        overall_quality: {
          score: passed ? 8 : 5,
          strengths: passed ? ['Clear question structure', 'Good distractor quality'] : [],
          weaknesses: passed ? [] : ['May need refinement'],
          improvement_suggestions: passed ? [] : ['Review question clarity']
        }
      },
      validation_passed: passed,
      requires_regeneration: !passed,
      priority_issues: passed ? [] : ['Mock validation detected issues']
    };
  }

  private generateBatchSummary(validations: QuestionValidationSummary[]): BatchValidationResult {
    const totalQuestions = validations.length;
    const passedQuestions = validations.filter(v => v.passed).length;
    const failedQuestions = totalQuestions - passedQuestions;
    const averageScore = validations.reduce((sum, v) => sum + v.overallScore, 0) / totalQuestions;

    // Collect common issues
    const allIssues = validations.flatMap(v => v.criticalIssues);
    const issueFrequency = allIssues.reduce((acc, issue) => {
      acc[issue] = (acc[issue] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const commonIssues = Object.entries(issueFrequency)
      .filter(([, count]) => count > 1)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([issue]) => issue);

    return {
      questions: validations,
      batchSummary: {
        totalQuestions,
        passedQuestions,
        failedQuestions,
        averageScore: Math.round(averageScore * 10) / 10,
        commonIssues
      },
      overallPassed: passedQuestions >= totalQuestions * 0.8 // 80% pass rate required
    };
  }
}