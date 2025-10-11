import OpenAI from 'openai';
import type { Part6Passage, Part6Question } from '@/types/part6-types';

/**
 * Post-processing result for a single passage
 */
export interface PassageProcessingResult {
  passageId: string;
  passageNumber: number;
  originalPassageText: string;
  translatedPassageText: string;
  questions: QuestionProcessingResult[];
}

/**
 * Post-processing result for a single question
 */
export interface QuestionProcessingResult {
  questionId: string;
  questionNumber: number;
  originalExplanation: string;
  generatedExplanation: string;
}

/**
 * Batch post-processing result
 */
export interface Part6PostProcessingResult {
  passages: PassageProcessingResult[];
  summary: {
    totalPassages: number;
    totalQuestions: number;
    translatedPassages: number;
    explanationsGenerated: number;
  };
}

/**
 * Part 6 Post-Processing Service
 * Handles translation of passages (ENG -> KOR) and explanation generation
 */
export class Part6PostProcessingService {
  private openai: OpenAI | null = null;
  private modelId: string;
  private useMockData: boolean;

  constructor() {
    this.modelId = 'gpt-4.1-mini-2025-04-14'; // Using gpt-4.1-mini for post-processing
    this.useMockData = !process.env.OPENAI_API_KEY;

    if (!this.useMockData && process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY!,
          organization: process.env.OPENAI_ORG_ID,
          timeout: 60000, // 60 second timeout for translation
        });
      } catch (error) {
        console.error('Failed to initialize OpenAI client for Part 6 post-processing:', error);
        this.useMockData = true;
      }
    }
  }

  /**
   * Translate a passage from English to Korean
   */
  async translatePassage(passageText: string, passageTitle: string): Promise<string> {
    if (this.useMockData || !this.openai) {
      return `[MOCK 번역] ${passageText}`;
    }

    const prompt = `Translate the following TOEIC Part 6 passage from English to Korean.
Maintain the exact same structure, including all blank markers (___131___, ___132___, etc.).
The translation should be natural and appropriate for Korean TOEIC test takers.

Title: ${passageTitle}

Passage:
${passageText}

Important:
1. Keep all blank markers (___XXX___) exactly as they appear
2. Translate naturally to Korean
3. Maintain formatting and line breaks
4. Return ONLY the translated passage, no additional commentary`;

    try {
      console.log(`Translating passage "${passageTitle}" to Korean...`);

      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert Korean-English translator specializing in TOEIC test materials. Translate passages accurately while maintaining all formatting and blank markers."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 2000,
        temperature: 0.3 // Lower temperature for more consistent translation
      });

      const translatedText = completion.choices[0]?.message?.content?.trim();
      if (!translatedText) {
        console.warn('Empty translation response, using mock translation');
        return `[번역 실패] ${passageText}`;
      }

      return translatedText;

    } catch (error) {
      console.error('Translation error:', error);
      return `[번역 오류] ${passageText}`;
    }
  }

  /**
   * Generate explanation for a question in Korean (SHORT VERSION - 2-3 sentences)
   */
  async generateExplanation(
    question: Part6Question,
    passageText: string,
    passageTitle: string
  ): Promise<string> {
    if (this.useMockData || !this.openai) {
      return `정답은 ${question.correctAnswer}입니다.`;
    }

    const prompt = `Generate a SHORT and CONCISE Korean explanation for this TOEIC Part 6 question.

PASSAGE CONTEXT:
Title: ${passageTitle}
${passageText}

QUESTION:
Q${question.questionNumber}: ${question.questionText}
Type: ${question.questionType}

OPTIONS:
${question.options.map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`).join('\n')}

CORRECT ANSWER: ${question.correctAnswer} (Option ${String.fromCharCode(65 + question.correctAnswerIndex)})

IMPORTANT: Generate a SHORT explanation in Korean (2-3 sentences ONLY).
The explanation should:
1. State the correct answer briefly
2. Explain the core reason why it's correct (grammar rule, context, or meaning)
3. Keep it simple and focused - NO lengthy explanations

Example format:
"정답은 [answer]입니다. [핵심 이유 1-2문장]."

Write ONLY 2-3 sentences in Korean. Be concise and direct.`;

    try {
      console.log(`Generating explanation for Q${question.questionNumber} (${question.questionType})...`);

      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert TOEIC instructor who writes SHORT, CONCISE explanations in Korean. Keep explanations to 2-3 sentences maximum, focusing only on the core reasoning."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 300, // Reduced for shorter explanations
        temperature: 0.3 // Lower temperature for more consistent, concise output
      });

      const explanation = completion.choices[0]?.message?.content?.trim();
      if (!explanation) {
        console.warn('Empty explanation response, using mock explanation');
        return `[설명 생성 실패] 정답: ${question.correctAnswer}`;
      }

      return explanation;

    } catch (error) {
      console.error('Explanation generation error:', error);
      return `[설명 생성 오류] 정답: ${question.correctAnswer}`;
    }
  }

  /**
   * Process a single passage (translate + generate explanations for all questions)
   */
  async processPassage(
    passage: Part6Passage,
    onProgress?: (progress: {
      step: 'translating' | 'explaining';
      questionCompleted?: number;
      totalQuestions: number;
      currentQuestion?: string;
    }) => void
  ): Promise<PassageProcessingResult> {
    // Step 1: Translate the passage
    onProgress?.({ step: 'translating', totalQuestions: passage.questions.length });
    const translatedPassageText = await this.translatePassage(passage.passageText, passage.title);

    // Small delay between translation and explanations
    await new Promise(resolve => setTimeout(resolve, 500));

    // Step 2: Generate explanations for all questions
    const questionResults: QuestionProcessingResult[] = [];
    for (let i = 0; i < passage.questions.length; i++) {
      const question = passage.questions[i];

      onProgress?.({
        step: 'explaining',
        questionCompleted: i,
        totalQuestions: passage.questions.length,
        currentQuestion: `Q${question.questionNumber} - ${question.questionType}`
      });

      try {
        const generatedExplanation = await this.generateExplanation(
          question,
          passage.passageText,
          passage.title
        );

        questionResults.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          originalExplanation: question.explanation,
          generatedExplanation
        });

        // Small delay between questions
        if (i < passage.questions.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Failed to generate explanation for Q${question.questionNumber}:`, error);
        questionResults.push({
          questionId: question.id,
          questionNumber: question.questionNumber,
          originalExplanation: question.explanation,
          generatedExplanation: `[설명 생성 실패] 정답: ${question.correctAnswer}`
        });
      }
    }

    onProgress?.({
      step: 'explaining',
      questionCompleted: passage.questions.length,
      totalQuestions: passage.questions.length
    });

    return {
      passageId: passage.passageId,
      passageNumber: passage.passageNumber,
      originalPassageText: passage.passageText,
      translatedPassageText,
      questions: questionResults
    };
  }

  /**
   * Process multiple passages (batch translation + explanation generation)
   */
  async processPassageBatch(
    passages: Part6Passage[],
    onProgress?: (progress: {
      passageCompleted: number;
      totalPassages: number;
      currentStep: 'translating' | 'explaining';
      currentPassage: string;
      questionProgress?: string;
    }) => void
  ): Promise<Part6PostProcessingResult> {
    const processedPassages: PassageProcessingResult[] = [];
    let totalExplanations = 0;

    for (let i = 0; i < passages.length; i++) {
      const passage = passages[i];

      const passageResult = await this.processPassage(passage, (questionProgress) => {
        onProgress?.({
          passageCompleted: i,
          totalPassages: passages.length,
          currentStep: questionProgress.step,
          currentPassage: `Passage ${passage.passageNumber} - ${passage.title}`,
          questionProgress: questionProgress.currentQuestion
        });
      });

      processedPassages.push(passageResult);
      totalExplanations += passageResult.questions.length;

      onProgress?.({
        passageCompleted: i + 1,
        totalPassages: passages.length,
        currentStep: 'explaining',
        currentPassage: `Passage ${passage.passageNumber} complete`
      });
    }

    return {
      passages: processedPassages,
      summary: {
        totalPassages: passages.length,
        totalQuestions: passages.reduce((sum, p) => sum + p.questions.length, 0),
        translatedPassages: processedPassages.length,
        explanationsGenerated: totalExplanations
      }
    };
  }

  /**
   * Apply post-processing results to passages (keeps both English and Korean)
   */
  applyProcessingResults(
    passages: Part6Passage[],
    processingResult: Part6PostProcessingResult
  ): Part6Passage[] {
    const updatedPassages = passages.map(passage => {
      const processedPassage = processingResult.passages.find(
        p => p.passageId === passage.passageId
      );

      if (!processedPassage) return passage;

      // Update questions with generated explanations
      const updatedQuestions = passage.questions.map(question => {
        const processedQuestion = processedPassage.questions.find(
          q => q.questionId === question.id
        );

        if (!processedQuestion) return question;

        // Update question with generated explanation (short Korean version)
        return {
          ...question,
          explanation: processedQuestion.generatedExplanation
        };
      });

      return {
        ...passage,
        passageText: processedPassage.originalPassageText, // Keep English original
        passageTextKorean: processedPassage.translatedPassageText, // Add Korean translation
        questions: updatedQuestions
      };
    });

    return updatedPassages;
  }
}
