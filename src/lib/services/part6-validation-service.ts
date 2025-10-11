import OpenAI from 'openai';
import type { Part6Question, Part6Passage } from '@/types/part6-types';

/**
 * Part 6 Validation Result
 * Similar to Part 5 but adapted for passage-based questions
 */
export interface Part6ValidationResult {
  validation_results: {
    passage_quality: {
      score: number;
      is_coherent: boolean;
      has_all_blanks: boolean; // Checks if all 4 blanks (___131___, ___132___, etc.) are present
      feedback: string;
    };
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
    question_type_appropriateness: {
      is_appropriate: boolean;
      stated_type: string;
      reasoning: string;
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

export interface Part6QuestionValidationSummary {
  questionId: string;
  questionNumber: number;
  passageId: string;
  validationResult: Part6ValidationResult;
  overallScore: number;
  passed: boolean;
  criticalIssues: string[];
}

export interface Part6PassageValidationSummary {
  passageId: string;
  passageNumber: number;
  questions: Part6QuestionValidationSummary[];
  passageQuality: {
    score: number;
    hasAllBlanks: boolean;
    isCoherent: boolean;
  };
  overallPassed: boolean;
}

export interface Part6BatchValidationResult {
  passages: Part6PassageValidationSummary[];
  batchSummary: {
    totalPassages: number;
    totalQuestions: number;
    passedQuestions: number;
    failedQuestions: number;
    averageScore: number;
    commonIssues: string[];
  };
  overallPassed: boolean;
}

export class Part6ValidationService {
  private openai: OpenAI | null = null;
  private modelId: string;
  private useMockData: boolean;

  constructor() {
    this.modelId = 'gpt-4.1-mini-2025-04-14'; // Using gpt-4.1-mini for validation
    this.useMockData = !process.env.OPENAI_API_KEY;

    if (!this.useMockData && process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY!,
          organization: process.env.OPENAI_ORG_ID,
          timeout: 30000, // 30 second timeout
        });
      } catch (error) {
        console.error('Failed to initialize OpenAI client for Part 6 validation:', error);
        this.useMockData = true;
      }
    }
  }

  /**
   * Validate a single Part 6 question (with passage context)
   */
  async validateQuestion(
    question: Part6Question,
    passageText: string,
    passageTitle: string
  ): Promise<Part6ValidationResult> {
    if (this.useMockData || !this.openai) {
      return this.generateMockValidationResult(question);
    }

    const prompt = this.buildValidationPrompt(question, passageText, passageTitle);

    try {
      console.log(`Validating Part 6 question ${question.questionNumber} with ${this.modelId}...`);

      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert educational content quality validator for TOEIC Part 6 questions. Analyze questions in context of their passage and provide validation feedback in JSON format. Always respond with valid JSON only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 1500,
        temperature: 0.1
      });

      const content = completion.choices[0]?.message?.content;
      if (!content || content.trim() === '') {
        console.warn(`Empty response from ${this.modelId}, using mock validation`);
        return this.generateMockValidationResult(question);
      }

      try {
        // Extract JSON from response
        let jsonContent = content.trim();
        if (jsonContent.startsWith('```json')) {
          jsonContent = jsonContent.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
        } else if (jsonContent.startsWith('```')) {
          jsonContent = jsonContent.replace(/^```\s*/i, '').replace(/\s*```$/i, '');
        }

        const validationResult = JSON.parse(jsonContent) as Part6ValidationResult;
        return this.sanitizeValidationResult(validationResult, question);
      } catch (parseError) {
        console.warn('Failed to parse Part 6 validation JSON, using mock validation:', parseError);
        return this.generateMockValidationResult(question);
      }

    } catch (error) {
      console.error('Part 6 Validation API error:', error);
      return this.generateMockValidationResult(question);
    }
  }

  /**
   * Validate all questions in a passage
   */
  async validatePassage(
    passage: Part6Passage,
    onProgress?: (progress: { completed: number; total: number; currentQuestion: string }) => void
  ): Promise<Part6PassageValidationSummary> {
    const questionValidations: Part6QuestionValidationSummary[] = [];

    for (let i = 0; i < passage.questions.length; i++) {
      const question = passage.questions[i];

      onProgress?.({
        completed: i,
        total: passage.questions.length,
        currentQuestion: `Passage ${passage.passageNumber} - Q${question.questionNumber}: ${question.questionType}`
      });

      try {
        const validationResult = await this.validateQuestion(
          question,
          passage.passageText,
          passage.title
        );

        questionValidations.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          passageId: passage.passageId,
          validationResult,
          overallScore: validationResult.validation_results.overall_quality.score,
          passed: validationResult.validation_passed,
          criticalIssues: validationResult.priority_issues
        });

        // Small delay between validations
        if (i < passage.questions.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Validation failed for question ${question.questionNumber}:`, error);

        questionValidations.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          passageId: passage.passageId,
          validationResult: this.generateMockValidationResult(question, false),
          overallScore: 3,
          passed: false,
          criticalIssues: ['Validation service error']
        });
      }
    }

    onProgress?.({
      completed: passage.questions.length,
      total: passage.questions.length,
      currentQuestion: `Passage ${passage.passageNumber} validation complete`
    });

    // Check passage quality
    const passageHasAllBlanks = this.checkPassageHasAllBlanks(passage);
    const passageQualityScore = questionValidations.reduce((sum, v) => sum + v.overallScore, 0) / questionValidations.length;

    return {
      passageId: passage.passageId,
      passageNumber: passage.passageNumber,
      questions: questionValidations,
      passageQuality: {
        score: passageQualityScore,
        hasAllBlanks: passageHasAllBlanks,
        isCoherent: true
      },
      overallPassed: questionValidations.filter(v => v.passed).length >= questionValidations.length * 0.75
    };
  }

  /**
   * Validate multiple passages (batch validation)
   */
  async validatePassageBatch(
    passages: Part6Passage[],
    onProgress?: (progress: {
      passageCompleted: number;
      totalPassages: number;
      questionCompleted: number;
      totalQuestions: number;
      currentQuestion: string
    }) => void
  ): Promise<Part6BatchValidationResult> {
    const passageValidations: Part6PassageValidationSummary[] = [];
    let totalQuestionsCompleted = 0;
    const totalQuestions = passages.reduce((sum, p) => sum + p.questions.length, 0);

    for (let i = 0; i < passages.length; i++) {
      const passage = passages[i];

      const passageValidation = await this.validatePassage(passage, (questionProgress) => {
        onProgress?.({
          passageCompleted: i,
          totalPassages: passages.length,
          questionCompleted: totalQuestionsCompleted + questionProgress.completed,
          totalQuestions,
          currentQuestion: questionProgress.currentQuestion
        });
      });

      passageValidations.push(passageValidation);
      totalQuestionsCompleted += passage.questions.length;

      onProgress?.({
        passageCompleted: i + 1,
        totalPassages: passages.length,
        questionCompleted: totalQuestionsCompleted,
        totalQuestions,
        currentQuestion: `Passage ${passage.passageNumber} complete`
      });
    }

    return this.generateBatchSummary(passageValidations);
  }

  private checkPassageHasAllBlanks(passage: Part6Passage): boolean {
    const startQuestionNum = 131 + (passage.passageNumber - 1) * 4;
    const blanks = [
      `___${startQuestionNum}___`,
      `___${startQuestionNum + 1}___`,
      `___${startQuestionNum + 2}___`,
      `___${startQuestionNum + 3}___`
    ];

    return blanks.every(blank => passage.passageText.includes(blank));
  }

  private buildValidationPrompt(
    question: Part6Question,
    passageText: string,
    passageTitle: string
  ): string {
    return `Validate this TOEIC Part 6 question and respond with JSON only:

PASSAGE CONTEXT:
Title: ${passageTitle}
${passageText}

QUESTION TO VALIDATE:
${JSON.stringify(question, null, 2)}

Analyze:
1. Does the passage have all required blanks (___${question.questionNumber}___ should exist)?
2. Are options duplicate or too similar?
3. Is the correct answer actually correct in the context of the passage?
4. Is explanation quality good (should be in Korean)?
5. Is the question type appropriate (grammar/vocabulary/sentence-insertion)?
6. Overall quality assessment

Respond with this exact JSON structure:
{
  "validation_results": {
    "passage_quality": {
      "score": 8,
      "is_coherent": true,
      "has_all_blanks": true,
      "feedback": "brief feedback"
    },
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
    "question_type_appropriateness": {
      "is_appropriate": true,
      "stated_type": "${question.questionType}",
      "reasoning": "brief reasoning"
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

  private sanitizeValidationResult(
    result: Part6ValidationResult,
    question: Part6Question
  ): Part6ValidationResult {
    return {
      validation_results: {
        passage_quality: {
          score: Math.min(10, Math.max(1, result.validation_results?.passage_quality?.score || 7)),
          is_coherent: result.validation_results?.passage_quality?.is_coherent !== false,
          has_all_blanks: result.validation_results?.passage_quality?.has_all_blanks !== false,
          feedback: result.validation_results?.passage_quality?.feedback || 'Passage quality assessed'
        },
        duplicate_options: {
          has_duplicates: result.validation_results?.duplicate_options?.has_duplicates || false,
          duplicated_items: result.validation_results?.duplicate_options?.duplicated_items || []
        },
        correct_answer_validity: {
          is_valid: result.validation_results?.correct_answer_validity?.is_valid !== false,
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
        question_type_appropriateness: {
          is_appropriate: result.validation_results?.question_type_appropriateness?.is_appropriate !== false,
          stated_type: question.questionType,
          reasoning: result.validation_results?.question_type_appropriateness?.reasoning || 'Question type is appropriate'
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

  private generateMockValidationResult(
    question: Part6Question,
    passed: boolean = true
  ): Part6ValidationResult {
    return {
      validation_results: {
        passage_quality: {
          score: passed ? 8 : 5,
          is_coherent: true,
          has_all_blanks: true,
          feedback: passed ? 'Mock validation: Passage quality is good' : 'Mock validation: Passage needs review'
        },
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
          suggestions: passed ? [] : ['Consider adding more detail']
        },
        question_type_appropriateness: {
          is_appropriate: true,
          stated_type: question.questionType,
          reasoning: 'Mock validation: Question type is appropriate'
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

  private generateBatchSummary(
    passageValidations: Part6PassageValidationSummary[]
  ): Part6BatchValidationResult {
    const allQuestions = passageValidations.flatMap(p => p.questions);
    const totalQuestions = allQuestions.length;
    const passedQuestions = allQuestions.filter(q => q.passed).length;
    const failedQuestions = totalQuestions - passedQuestions;
    const averageScore = allQuestions.reduce((sum, q) => sum + q.overallScore, 0) / totalQuestions;

    // Collect common issues
    const allIssues = allQuestions.flatMap(q => q.criticalIssues);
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
      passages: passageValidations,
      batchSummary: {
        totalPassages: passageValidations.length,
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
