import OpenAI from 'openai';
import { GeneratedQuestion } from '@/types/generation';
import { ValidationResult, QuestionValidationSummary } from './validation-service';

export interface AutoEditResult {
  questionId: string;
  originalQuestion: GeneratedQuestion;
  editedQuestion: GeneratedQuestion;
  changesApplied: AutoEditChange[];
  editReason: string;
  confidence: number; // 0-100, how confident we are in the auto-edit
}

export interface AutoEditChange {
  field: keyof GeneratedQuestion;
  originalValue: any;
  newValue: any;
  reason: string;
  changeType: 'fix_duplicate_options' | 'fix_correct_answer' | 'adjust_difficulty' | 'improve_explanation' | 'update_options';
}

export interface BatchAutoEditResult {
  totalQuestions: number;
  editedQuestions: number;
  skippedQuestions: number;
  results: AutoEditResult[];
  summary: {
    duplicateOptionsFixes: number;
    correctAnswerFixes: number;
    difficultyAdjustments: number;
    explanationImprovements: number;
    otherChanges: number;
  };
}

export class AutoEditorService {
  private openai: OpenAI | null = null;
  private modelId: string;
  private useMockData: boolean;

  constructor() {
    this.modelId = 'gpt-4.1-mini-2025-04-14'; // Same model as validation for consistency
    this.useMockData = !process.env.OPENAI_API_KEY;

    if (!this.useMockData && process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY!,
          organization: process.env.OPENAI_ORG_ID,
          timeout: 30000, // 30 second timeout for auto-editing
        });
      } catch (error) {
        console.error('Failed to initialize OpenAI client for auto-editing:', error);
        this.useMockData = true;
      }
    }
  }

  /**
   * Auto-edit a batch of questions based on validation results
   */
  async autoEditQuestions(
    questions: GeneratedQuestion[],
    validationResults: QuestionValidationSummary[],
    options: {
      enableDuplicateOptionsFix: boolean;
      enableCorrectAnswerFix: boolean;
      enableDifficultyAdjustment: boolean;
      enableExplanationImprovement: boolean;
      minConfidenceThreshold: number; // Only apply changes with confidence >= this threshold
    } = {
      enableDuplicateOptionsFix: true,
      enableCorrectAnswerFix: true,
      enableDifficultyAdjustment: true,
      enableExplanationImprovement: false, // More risky, disabled by default
      minConfidenceThreshold: 70
    }
  ): Promise<BatchAutoEditResult> {
    const results: AutoEditResult[] = [];
    let editedCount = 0;
    let skippedCount = 0;

    const summary = {
      duplicateOptionsFixes: 0,
      correctAnswerFixes: 0,
      difficultyAdjustments: 0,
      explanationImprovements: 0,
      otherChanges: 0
    };

    for (const question of questions) {
      const validation = validationResults.find(v => v.questionId === question.id);

      if (!validation) {
        console.log(`No validation found for question ${question.id}, skipping`);
        skippedCount++;
        continue;
      }

      // Let's try to auto-edit even questions that passed, but with low scores
      const shouldEdit = !validation.passed || validation.overallScore < 8;

      if (!shouldEdit) {
        console.log(`Question ${question.id} passed validation with score ${validation.overallScore}, skipping auto-edit`);
        skippedCount++;
        continue;
      }

      console.log(`Attempting auto-edit for question ${question.id} (passed: ${validation.passed}, score: ${validation.overallScore})`);

      const autoEditResult = await this.aiEditQuestion(question, validation, options);

      if (autoEditResult && autoEditResult.confidence >= options.minConfidenceThreshold) {
        results.push(autoEditResult);
        editedCount++;

        // Update summary counts
        autoEditResult.changesApplied.forEach(change => {
          switch (change.changeType) {
            case 'fix_duplicate_options':
              summary.duplicateOptionsFixes++;
              break;
            case 'fix_correct_answer':
              summary.correctAnswerFixes++;
              break;
            case 'adjust_difficulty':
              summary.difficultyAdjustments++;
              break;
            case 'improve_explanation':
              summary.explanationImprovements++;
              break;
            default:
              summary.otherChanges++;
          }
        });
      } else {
        skippedCount++;
      }
    }

    return {
      totalQuestions: questions.length,
      editedQuestions: editedCount,
      skippedQuestions: skippedCount,
      results,
      summary
    };
  }

  /**
   * AI-powered auto-edit of a single question based on validation results
   */
  private async aiEditQuestion(
    originalQuestion: GeneratedQuestion,
    validation: QuestionValidationSummary,
    options: any
  ): Promise<AutoEditResult | null> {
    if (this.useMockData || !this.openai) {
      return this.createMockAutoEdit(originalQuestion, validation);
    }

    try {
      const prompt = this.buildAutoEditPrompt(originalQuestion, validation);

      console.log(`Auto-editing question ${originalQuestion.questionNumber} with ${this.modelId}...`);

      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert TOEIC question editor. Based on validation feedback, improve the question while maintaining its educational value. Always respond with valid JSON only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 1000,
        temperature: 0.3 // Lower temperature for more consistent edits
      });

      const content = completion.choices[0]?.message?.content;
      if (!content || content.trim() === '') {
        console.warn(`Empty response from ${this.modelId} for auto-editing, using mock result`);
        return this.generateMockAutoEdit(originalQuestion, validation);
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

        const aiEditResult = JSON.parse(jsonContent);
        return this.processAiEditResult(originalQuestion, validation, aiEditResult);
      } catch (parseError) {
        console.warn('Failed to parse auto-edit JSON, using mock result:', parseError);
        return this.createMockAutoEdit(originalQuestion, validation);
      }

    } catch (error) {
      console.error('AI auto-editing error:', error);
      return this.createMockAutoEdit(originalQuestion, validation);
    }
  }

  /**
   * Build prompt for AI auto-editing
   */
  private buildAutoEditPrompt(question: GeneratedQuestion, validation: QuestionValidationSummary): string {
    const validationResult = validation.validationResult;

    return `Please improve this TOEIC question based on the validation feedback:

ORIGINAL QUESTION:
${JSON.stringify(question, null, 2)}

VALIDATION FEEDBACK:
${JSON.stringify(validationResult, null, 2)}

VALIDATION ISSUES:
- Overall Score: ${validation.overallScore}/10 (Passed: ${validation.passed})
- Critical Issues: ${validation.criticalIssues.join(', ') || 'None'}

INSTRUCTIONS:
1. Fix any duplicate options by making them distinct
2. Correct the answer if validation suggests it's wrong (high confidence only)
3. Adjust difficulty level if assessment indicates inconsistency
4. STRICTLY format explanation according to this exact structure:
   "[Korean translation of question with correct answer]"

   [Correct answer analysis]

   **오답 분석**:
   - (A) [Why A is wrong if not correct]
   - (B) [Why B is wrong if not correct]
   - (C) [Why C is wrong if not correct]
   - (D) [Why D is wrong if not correct]

   **핵심 포인트**: [Grammar point or vocabulary concept]

   **예문**: [Additional example sentence in English with Korean translation]
5. Keep the same question structure and educational goal
6. Ensure proper line breaks and spacing in explanations

Respond with this exact JSON format:
{
  "shouldEdit": true/false,
  "confidence": 85,
  "editedQuestion": {
    "id": "same as original",
    "questionNumber": "same as original",
    "questionType": "same or adjusted",
    "questionCategory": "same as original",
    "questionText": "improved if needed",
    "options": ["improved options array"],
    "correctAnswerIndex": "corrected if needed",
    "difficultyLevel": "adjusted if needed",
    "explanation": "improved explanation",
    "grammarPoint": "same or improved",
    "tags": ["same or improved tags"]
  },
  "changesApplied": [
    {
      "field": "options",
      "reason": "Fixed duplicate options",
      "changeType": "fix_duplicate_options"
    }
  ],
  "editReason": "Brief summary of changes made"
}

Only edit if you can make meaningful improvements based on the validation feedback.`;
  }

  /**
   * Process AI edit result and convert to our format
   */
  private processAiEditResult(
    originalQuestion: GeneratedQuestion,
    validation: QuestionValidationSummary,
    aiResult: any
  ): AutoEditResult | null {
    if (!aiResult.shouldEdit || !aiResult.editedQuestion) {
      return null;
    }

    // Ensure the edited question has all required fields
    const editedQuestion: GeneratedQuestion = {
      ...originalQuestion,
      ...aiResult.editedQuestion,
      // Ensure arrays are properly formatted
      options: Array.isArray(aiResult.editedQuestion.options) && aiResult.editedQuestion.options.length === 4
        ? aiResult.editedQuestion.options as [string, string, string, string]
        : originalQuestion.options,
      tags: Array.isArray(aiResult.editedQuestion.tags)
        ? aiResult.editedQuestion.tags
        : originalQuestion.tags || []
    };

    const changesApplied: AutoEditChange[] = [];

    // Detect actual changes made
    if (JSON.stringify(originalQuestion.options) !== JSON.stringify(editedQuestion.options)) {
      changesApplied.push({
        field: 'options',
        originalValue: originalQuestion.options,
        newValue: editedQuestion.options,
        reason: 'AI improved answer options based on validation feedback',
        changeType: 'fix_duplicate_options'
      });
    }

    if (originalQuestion.correctAnswerIndex !== editedQuestion.correctAnswerIndex) {
      changesApplied.push({
        field: 'correctAnswerIndex',
        originalValue: originalQuestion.correctAnswerIndex,
        newValue: editedQuestion.correctAnswerIndex,
        reason: 'AI corrected the answer based on validation analysis',
        changeType: 'fix_correct_answer'
      });
    }

    if (originalQuestion.difficultyLevel !== editedQuestion.difficultyLevel) {
      changesApplied.push({
        field: 'difficultyLevel',
        originalValue: originalQuestion.difficultyLevel,
        newValue: editedQuestion.difficultyLevel,
        reason: 'AI adjusted difficulty level based on content assessment',
        changeType: 'adjust_difficulty'
      });
    }

    if (originalQuestion.explanation !== editedQuestion.explanation) {
      changesApplied.push({
        field: 'explanation',
        originalValue: originalQuestion.explanation,
        newValue: editedQuestion.explanation,
        reason: 'AI enhanced explanation quality',
        changeType: 'improve_explanation'
      });
    }

    if (changesApplied.length === 0) {
      return null; // No actual changes were made
    }

    return {
      questionId: originalQuestion.id,
      originalQuestion,
      editedQuestion,
      changesApplied,
      editReason: aiResult.editReason || 'AI improved question based on validation feedback',
      confidence: Math.min(100, Math.max(0, aiResult.confidence || 75))
    };
  }

  /**
   * Create mock auto-edit for testing
   */
  private createMockAutoEdit(
    originalQuestion: GeneratedQuestion,
    validation: QuestionValidationSummary
  ): AutoEditResult | null {
    // Create mock edits for any question that needs improvement
    console.log(`Creating mock auto-edit for question ${originalQuestion.id}`);

    const editedQuestion = { ...originalQuestion };
    const changesApplied: AutoEditChange[] = [];
    let mockEditReason = '';

    // Mock fix for duplicate options
    if (validation.validationResult.validation_results.duplicate_options.has_duplicates) {
      const newOptions = [...originalQuestion.options];
      newOptions[1] = newOptions[1] + ' (improved)';
      editedQuestion.options = newOptions as [string, string, string, string];

      changesApplied.push({
        field: 'options',
        originalValue: originalQuestion.options,
        newValue: newOptions,
        reason: 'Mock: Fixed duplicate options',
        changeType: 'fix_duplicate_options'
      });
      mockEditReason += 'Fixed duplicate options. ';
    }

    // Mock fix for correct answer if confidence is low
    if (!validation.validationResult.validation_results.correct_answer_validity.is_valid) {
      const newCorrectIndex = (originalQuestion.correctAnswerIndex + 1) % 4 as 0 | 1 | 2 | 3;
      editedQuestion.correctAnswerIndex = newCorrectIndex;

      changesApplied.push({
        field: 'correctAnswerIndex',
        originalValue: originalQuestion.correctAnswerIndex,
        newValue: newCorrectIndex,
        reason: 'Mock: Corrected answer based on validation',
        changeType: 'fix_correct_answer'
      });
      mockEditReason += 'Corrected answer. ';
    }

    // Always improve explanation format
    const improvedExplanation = this.formatExplanationStrictly(originalQuestion.explanation, originalQuestion);
    if (improvedExplanation !== originalQuestion.explanation) {
      editedQuestion.explanation = improvedExplanation;

      changesApplied.push({
        field: 'explanation',
        originalValue: originalQuestion.explanation,
        newValue: improvedExplanation,
        reason: 'Mock: Improved explanation format',
        changeType: 'improve_explanation'
      });
      mockEditReason += 'Improved explanation format. ';
    }

    if (changesApplied.length === 0) {
      // If no other changes, at least fix explanation format
      editedQuestion.explanation = this.formatExplanationStrictly(originalQuestion.explanation, originalQuestion);
      changesApplied.push({
        field: 'explanation',
        originalValue: originalQuestion.explanation,
        newValue: editedQuestion.explanation,
        reason: 'Mock: Standardized explanation format',
        changeType: 'improve_explanation'
      });
      mockEditReason = 'Standardized explanation format';
    }

    return {
      questionId: originalQuestion.id,
      originalQuestion,
      editedQuestion,
      changesApplied,
      editReason: mockEditReason.trim() + ' (Mock Auto-Edit)',
      confidence: 80
    };
  }

  /**
   * Format explanation according to strict format requirements
   */
  private formatExplanationStrictly(explanation: string, question: GeneratedQuestion): string {
    // Parse existing explanation to extract components
    const lines = explanation.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    let koreanTranslation = '';
    let correctAnswerAnalysis = '';
    let wrongOptionsAnalysis: string[] = [];
    let grammarPoint = '';
    let exampleSentence = '';

    // Try to extract existing components
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith('"') && line.endsWith('"')) {
        koreanTranslation = line;
      } else if (line.includes('**오답 분석**') || line.includes('오답 분석')) {
        // Extract wrong answer analysis
        for (let j = i + 1; j < lines.length && !lines[j].includes('**'); j++) {
          if (lines[j].match(/^\s*-\s*\([A-D]\)/)) {
            wrongOptionsAnalysis.push(lines[j]);
          }
        }
      } else if (line.includes('**핵심 포인트**') || line.includes('핵심 포인트')) {
        grammarPoint = line.replace(/\*\*/g, '').replace('핵심 포인트:', '').trim();
      } else if (line.includes('**예문**') || line.includes('예문')) {
        exampleSentence = line.replace(/\*\*/g, '').replace('예문:', '').trim();
      } else if (!line.includes('**') && correctAnswerAnalysis === '' && koreanTranslation !== '') {
        correctAnswerAnalysis = line;
      }
    }

    // Generate missing components
    if (!koreanTranslation) {
      koreanTranslation = `"이 문제의 정답은 ${String.fromCharCode(65 + question.correctAnswerIndex)}번 입니다."`;
    }

    if (!correctAnswerAnalysis) {
      correctAnswerAnalysis = `${String.fromCharCode(65 + question.correctAnswerIndex)}번이 문법적으로 가장 적절한 선택입니다.`;
    }

    // Ensure all 4 options are covered in wrong answer analysis
    const optionLetters = ['A', 'B', 'C', 'D'];
    const correctLetter = String.fromCharCode(65 + question.correctAnswerIndex);

    const missingOptions = optionLetters.filter(letter => {
      if (letter === correctLetter) return false;
      return !wrongOptionsAnalysis.some(analysis => analysis.includes(`(${letter})`));
    });

    missingOptions.forEach(letter => {
      wrongOptionsAnalysis.push(`- (${letter}) 문법적으로 부적절하거나 의미상 맞지 않습니다.`);
    });

    // Sort wrong options analysis
    wrongOptionsAnalysis.sort((a, b) => {
      const aLetter = a.match(/\(([A-D])\)/)?.[1] || 'Z';
      const bLetter = b.match(/\(([A-D])\)/)?.[1] || 'Z';
      return aLetter.localeCompare(bLetter);
    });

    if (!grammarPoint) {
      grammarPoint = question.grammarPoint || question.questionType === 'grammar' ? '문법 구조' : '어휘 사용';
    }

    if (!exampleSentence) {
      exampleSentence = 'This is an example sentence. (이것은 예시 문장입니다.)';
    }

    // Format according to strict structure
    const formattedExplanation = [
      koreanTranslation,
      '',
      correctAnswerAnalysis,
      '',
      '**오답 분석**:',
      ...wrongOptionsAnalysis,
      '',
      `**핵심 포인트**: ${grammarPoint}`,
      '',
      `**예문**: ${exampleSentence}`
    ].join('\n');

    return formattedExplanation;
  }


  /**
   * Get a summary of what types of edits would be applied (preview mode)
   */
  async previewAutoEdits(
    questions: GeneratedQuestion[],
    validationResults: QuestionValidationSummary[]
  ): Promise<{
    questionsNeedingEdits: number;
    potentialChanges: {
      duplicateOptionsFixes: number;
      correctAnswerFixes: number;
      difficultyAdjustments: number;
      explanationImprovements: number;
    };
  }> {
    let questionsNeedingEdits = 0;
    const potentialChanges = {
      duplicateOptionsFixes: 0,
      correctAnswerFixes: 0,
      difficultyAdjustments: 0,
      explanationImprovements: 0
    };

    for (const question of questions) {
      const validation = validationResults.find(v => v.questionId === question.id);

      if (!validation || validation.passed) continue;

      let needsEdit = false;
      const validationResult = validation.validationResult;

      if (validationResult.validation_results.duplicate_options.has_duplicates) {
        potentialChanges.duplicateOptionsFixes++;
        needsEdit = true;
      }

      if (!validationResult.validation_results.correct_answer_validity.is_valid &&
          validationResult.validation_results.correct_answer_validity.confidence_score > 80) {
        potentialChanges.correctAnswerFixes++;
        needsEdit = true;
      }

      if (!validationResult.validation_results.difficulty_assessment.is_consistent) {
        potentialChanges.difficultyAdjustments++;
        needsEdit = true;
      }

      if (validationResult.validation_results.explanation_quality.score < 6) {
        potentialChanges.explanationImprovements++;
        needsEdit = true;
      }

      if (needsEdit) {
        questionsNeedingEdits++;
      }
    }

    return {
      questionsNeedingEdits,
      potentialChanges
    };
  }
}