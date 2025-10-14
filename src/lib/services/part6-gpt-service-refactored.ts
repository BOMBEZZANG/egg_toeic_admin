import OpenAI from 'openai';
import type {
  Part6GenerationRequest as RequestFromTypes,
  Part6GenerationResponse,
  Part6Passage,
  Part6Question
} from '@/types/part6-types';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL_ID = "ft:gpt-4.1-2025-04-14:personal:egg-toeic-part6-v2:COINB2Yx";

/**
 * TOEIC Part 6 문제 생성을 위한 시스템 프롬프트
 */
const SYSTEM_PROMPT = `You are an expert TOEIC Part 6 question generator. When given a topic and document type, you create a complete TOEIC Part 6 passage with exactly 4 questions (numbered consecutively). Each passage should be 100-200 words.

CRITICAL QUESTION TYPE REQUIREMENTS (MUST FOLLOW EXACTLY):
**Each passage MUST have EXACTLY this structure:**
- Question 1: Grammar OR Vocabulary question (word/phrase insertion)
- Question 2: Grammar OR Vocabulary question (word/phrase insertion)
- Question 3: Grammar OR Vocabulary question (word/phrase insertion)
- Question 4: SENTENCE-INSERTION question (complete sentence insertion)

**SENTENCE-INSERTION RULES:**
- ALWAYS place the sentence-insertion question as the LAST question (Question 4) in every passage
- NEVER place sentence-insertion as Question 1, 2, or 3
- The sentence-insertion question tests the ability to choose a complete sentence that fits logically into the passage
- All 4 options for sentence-insertion must be COMPLETE sentences, not just words or phrases

**GRAMMAR/VOCABULARY RULES:**
- Questions 1, 2, 3 must be grammar or vocabulary questions
- These test word/phrase choice, verb tense, prepositions, conjunctions, etc.
- All 4 options should be single words or short phrases

Provide the passage with 4 numbered blanks (___131___, ___132___, etc.), followed by all 4 questions with multiple choice options (A, B, C, D), correct answers, and detailed explanations.`;

/**
 * TOEIC Part 6 문제 생성 요청 인터페이스
 */
export interface Part6GenerationRequest {
  topic: string;
  documentType: string;
  difficulty?: string;
  startQuestionNum?: number;
}

/**
 * 문제 생성 결과 인터페이스
 */
export interface Part6GenerationResult {
  topic: string;
  documentType: string;
  difficulty: string;
  questionRange: string;
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * 여러 문제 세트 생성을 위한 설정 인터페이스
 */
export interface PassageConfig {
  topic: string;
  documentType: string;
  difficulty?: string;
  startQuestionNum?: number;
}

/**
 * TOEIC Part 6 문제 생성 서비스 (Python 코드 완전 복제)
 */
export class Part6GPTService {
  private client: OpenAI;

  constructor() {
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }
    this.client = new OpenAI({ apiKey: OPENAI_API_KEY });
  }

  /**
   * TOEIC Part 6 문제를 생성합니다.
   * 
   * @param topic - 주제 (예: "travel, services", "business, shopping", "employment, recruitment", 
   *                     "finance, banking", "real estate, housing", "technology, innovation", 
   *                     "health, medical", "education, training", "entertainment, media", 
   *                     "food, dining", "retail, sales", "manufacturing, production")
   * 
   * @param documentType - 문서 타입
   *        커뮤니케이션: "email", "letter", "memo", "message", "correspondence"
   *        공지/안내: "notice", "announcement", "bulletin", "newsletter", "circular"
   *        미디어/출판: "article", "press release", "blog post", "magazine article", "review"
   *        비즈니스: "report", "proposal", "minutes", "agenda", "contract", "financial statement"
   *        채용/인사: "job posting", "job advertisement", "application letter", "cover letter", 
   *                  "resume", "employee handbook", "performance review"
   *        광고/마케팅: "advertisement", "promotional flyer", "brochure", "catalog", 
   *                    "product description", "sales letter"
   *        안내/지침: "instruction manual", "user guide", "policy", "guidelines", "procedure", "FAQ"
   *        예약/확인: "confirmation", "receipt", "invoice", "booking confirmation", 
   *                  "itinerary", "schedule"
   *        요청/신청: "request form", "application form", "survey", "questionnaire", "feedback form"
   *        고객 서비스: "complaint letter", "response letter", "apology letter", 
   *                    "thank you letter", "customer testimonial"
   *        교육/학술: "course description", "seminar invitation", "training material", 
   *                  "workshop announcement"
   * 
   * @param difficulty - 난이도 (기본값: "intermediate")
   * @param startQuestionNum - 시작 문제 번호 (기본값: 131)
   * 
   * @returns 생성된 문제 세트를 포함하는 결과 객체
   */
  async generateToeicPart6(request: Part6GenerationRequest): Promise<Part6GenerationResult | null> {
    const {
      topic,
      documentType,
      difficulty = 'intermediate',
      startQuestionNum = 131
    } = request;

    // 사용자 프롬프트 생성 (Python 코드와 동일)
    const userPrompt =
      `Create a TOEIC Part 6 passage (questions ${startQuestionNum}-${startQuestionNum + 3}) ` +
      `in the format of a ${documentType}. Topic: ${topic}. ` +
      `Difficulty level: ${difficulty}. ` +
      `Include the passage with 4 numbered blanks and provide all 4 questions ` +
      `with multiple choice answers and explanations. ` +
      `\n\n**CRITICAL REQUIREMENTS:**\n` +
      `- Questions ${startQuestionNum}, ${startQuestionNum + 1}, ${startQuestionNum + 2}: Grammar OR Vocabulary questions (word/phrase insertion)\n` +
      `- Question ${startQuestionNum + 3} (LAST QUESTION): SENTENCE-INSERTION question (complete sentence insertion)\n` +
      `\nThe 4th question MUST be sentence-insertion with complete sentence options, NOT words or phrases.`;

    try {
      console.log(`\n🔄 Generating TOEIC Part 6...`);
      console.log(`   Topic: ${topic}`);
      console.log(`   Document Type: ${documentType}`);
      console.log(`   Difficulty: ${difficulty}`);
      console.log(`   Questions: ${startQuestionNum}-${startQuestionNum + 3}`);

      // API 호출 (Python 코드와 동일한 파라미터)
      const response = await this.client.chat.completions.create({
        model: MODEL_ID,
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT
          },
          {
            role: 'user',
            content: userPrompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2000
      });

      // 응답 파싱
      const generatedContent = response.choices[0].message.content || '';
      
      const result: Part6GenerationResult = {
        topic,
        documentType,
        difficulty,
        questionRange: `${startQuestionNum}-${startQuestionNum + 3}`,
        content: generatedContent,
        usage: {
          promptTokens: response.usage?.prompt_tokens || 0,
          completionTokens: response.usage?.completion_tokens || 0,
          totalTokens: response.usage?.total_tokens || 0
        }
      };

      console.log(`✅ Generation completed!`);
      console.log(`   Total tokens used: ${result.usage.totalTokens}`);

      return result;

    } catch (error) {
      console.error(`❌ Error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  /**
   * 여러 개의 TOEIC Part 6 문제 세트를 생성합니다.
   * 
   * @param passageConfigs - 각 passage의 설정을 담은 배열
   * @returns 생성된 모든 문제 세트의 배열
   */
  async generateMultiplePassages(passageConfigs: PassageConfig[]): Promise<Part6GenerationResult[]> {
    const results: Part6GenerationResult[] = [];

    console.log(`\n${'='.repeat(70)}`);
    console.log(`📚 Generating ${passageConfigs.length} TOEIC Part 6 passages...`);
    console.log(`${'='.repeat(70)}`);

    for (let i = 0; i < passageConfigs.length; i++) {
      const config = passageConfigs[i];
      
      console.log(`\n[${i + 1}/${passageConfigs.length}] Processing...`);

      const result = await this.generateToeicPart6({
        topic: config.topic,
        documentType: config.documentType,
        difficulty: config.difficulty || 'intermediate',
        startQuestionNum: config.startQuestionNum || (131 + i * 4)
      });

      if (result) {
        results.push(result);
        console.log(`✓ Passage ${i + 1} completed`);
      } else {
        console.log(`✗ Passage ${i + 1} failed`);
      }
    }

    console.log(`\n${'='.repeat(70)}`);
    console.log(`✅ Total: ${results.length}/${passageConfigs.length} passages generated successfully`);
    console.log(`${'='.repeat(70)}\n`);

    return results;
  }

  /**
   * 생성된 문제를 보기 좋게 콘솔에 출력합니다.
   */
  printPassage(result: Part6GenerationResult | null): void {
    if (!result) {
      console.log('❌ No content to display.');
      return;
    }

    console.log('\n' + '='.repeat(70));
    console.log(`📋 Topic: ${result.topic}`);
    console.log(`📄 Document Type: ${result.documentType}`);
    console.log(`⭐ Difficulty: ${result.difficulty}`);
    console.log(`🔢 Question Range: ${result.questionRange}`);
    console.log(`📊 Tokens Used: ${result.usage.totalTokens} (Prompt: ${result.usage.promptTokens}, Completion: ${result.usage.completionTokens})`);
    console.log('='.repeat(70));
    console.log(result.content);
    console.log('='.repeat(70) + '\n');
  }

  /**
   * 여러 문제를 순차적으로 출력합니다.
   */
  printMultiplePassages(results: Part6GenerationResult[]): void {
    results.forEach((result, index) => {
      console.log(`\n\n${'█'.repeat(70)}`);
      console.log(`   PASSAGE ${index + 1} of ${results.length}`);
      console.log(`${'█'.repeat(70)}`);
      this.printPassage(result);
    });
  }

  /**
   * GPT 생성 결과를 파싱하여 구조화된 Part6Passage 객체로 변환합니다.
   */
  private parseGPTOutput(
    rawContent: string,
    passageNumber: number,
    mode: 'exam' | 'practice',
    testNumber?: number,
    date?: string
  ): Part6Passage | null {
    try {
      // Passage ID 생성 (Part6_ prefix 추가)
      const passageId = mode === 'exam'
        ? `Part6_EXAM_T${testNumber}_P6_PASSAGE_${passageNumber}`
        : `Part6_PRAC_${date?.replace(/-/g, '_')}_P6_PASSAGE_${passageNumber}`;

      // 시작 문제 번호 계산
      const startQuestionNum = 131 + (passageNumber - 1) * 4;
      const endQuestionNum = startQuestionNum + 3;

      // Passage text 추출 - Question {startQuestionNum}: 이전까지 모든 텍스트
      const passagePattern = new RegExp(`^([\\s\\S]*?)(?=\\n\\n+Question ${startQuestionNum}:|$)`, 'i');
      const passageTextMatch = rawContent.match(passagePattern);
      let passageText = passageTextMatch ? passageTextMatch[1].trim() : rawContent.substring(0, 800);

      // Title 제거 (Title: 로 시작하는 첫 줄)
      passageText = passageText.replace(/^Title:.*?\n\n?/i, '');

      // Document type 추출 (기본값 설정)
      const docTypeMatch = rawContent.match(/(?:Document Type|Type|Format):\s*(\w+)/i);
      const documentType = docTypeMatch ? docTypeMatch[1] : 'email';

      // Title 추출
      const titleMatch = rawContent.match(/^Title:\s*([^\n]+)/im) ||
                         rawContent.match(/(?:Subject|RE:):\s*([^\n]+)/i);
      const title = titleMatch ? titleMatch[1].trim() : `Passage ${passageNumber}`;

      // 문제 파싱 (4개의 문제)
      const questions: Part6Question[] = [];
      for (let i = 0; i < 4; i++) {
        const questionNum = startQuestionNum + i;
        const questionId = mode === 'exam'
          ? `Part6_EXAM_T${testNumber}_P6_Q${questionNum}`
          : `Part6_PRAC_${date?.replace(/-/g, '_')}_Q${questionNum}`;

        // 전체 문제 블록 추출 (Question X부터 다음 Question 또는 구분선까지)
        const questionBlockPattern = new RegExp(
          `Question ${questionNum}:([\\s\\S]*?)(?=(?:\\n\\n+Question ${questionNum + 1}:|\\n\\n+-{20,}|\\n\\n+={5,}|$))`,
          'i'
        );
        const questionBlockMatch = rawContent.match(questionBlockPattern);
        const questionBlock = questionBlockMatch ? questionBlockMatch[1].trim() : '';

        // 선택지 추출 - A. text 형식
        const optionsPattern = /A\.\s*([^\n]+)\s*\n\s*B\.\s*([^\n]+)\s*\n\s*C\.\s*([^\n]+)\s*\n\s*D\.\s*([^\n]+)/i;
        const optionsMatch = questionBlock.match(optionsPattern);
        const options: [string, string, string, string] = optionsMatch
          ? [
              optionsMatch[1].trim(),
              optionsMatch[2].trim(),
              optionsMatch[3].trim(),
              optionsMatch[4].trim()
            ]
          : ['Option A', 'Option B', 'Option C', 'Option D'];

        // 정답 추출 - Answer: A. text 형식
        const answerPattern = /Answer:\s*([A-D])\./i;
        const answerMatch = questionBlock.match(answerPattern);
        const correctAnswerLetter = answerMatch ? answerMatch[1].toUpperCase() : 'A';
        const correctAnswerIndex = ['A', 'B', 'C', 'D'].indexOf(correctAnswerLetter) as 0 | 1 | 2 | 3;

        // 설명 추출 - Explanation: 이후 텍스트
        const explanationPattern = /Explanation:\s*([^\n]+(?:\n(?!(?:Question|Answer|A\.|B\.|C\.|D\.))[^\n]+)*)/i;
        const explanationMatch = questionBlock.match(explanationPattern);
        const explanation = explanationMatch
          ? explanationMatch[1].trim().replace(/\n+/g, ' ').substring(0, 500)
          : '해설이 제공되지 않았습니다.';

        // 문제 텍스트 생성 (빈칸에 들어갈 내용)
        const questionType = i === 3 ? 'sentence-insertion' : (i % 2 === 0 ? 'grammar' : 'vocabulary');
        const questionText = questionType === 'sentence-insertion'
          ? `Choose the best sentence to fill in blank ${questionNum}.`
          : `Choose the best word or phrase to fill in blank ${questionNum}.`;

        questions.push({
          id: questionId,
          passageId,
          questionNumber: questionNum,
          questionType,
          questionText,
          options,
          correctAnswerIndex,
          correctAnswer: options[correctAnswerIndex],
          difficultyLevel: 2,
          explanation,
          tags: [documentType, 'part6'],
          status: 'draft',
          createdAt: new Date().toISOString(),
        });
      }

      return {
        passageId,
        passageNumber,
        passageText,
        documentType,
        title,
        questionRange: `${startQuestionNum}-${endQuestionNum}`,
        questions,
      };
    } catch (error) {
      console.error('Error parsing GPT output:', error);
      return null;
    }
  }

  /**
   * Part 6 문제를 생성하고 구조화된 응답을 반환합니다.
   * API route에서 사용하는 메인 메서드입니다.
   */
  async generateFullPart6(request: RequestFromTypes): Promise<Part6GenerationResponse> {
    const { mode, template, testNumber, date, topics, documentTypes, difficulty } = request;

    // Passage 개수 결정
    const passageCount = template === 'exam-16' ? 4 : 1;

    // 기본 topics와 documentTypes 설정
    const defaultTopics = ['business', 'technology', 'employment', 'services'];
    const defaultDocTypes = ['email', 'letter', 'memo', 'notice'];

    const selectedTopics = topics && topics.length > 0 ? topics : defaultTopics;
    const selectedDocTypes = documentTypes && documentTypes.length > 0 ? documentTypes : defaultDocTypes;

    // Convert numeric difficulty to string
    const difficultyMap: Record<number, string> = {
      1: 'easy',
      2: 'intermediate',
      3: 'advanced'
    };
    const difficultyStr = difficulty ? difficultyMap[difficulty] : 'intermediate';

    // Passage 설정 생성
    const passageConfigs: PassageConfig[] = [];
    for (let i = 0; i < passageCount; i++) {
      passageConfigs.push({
        topic: selectedTopics[i % selectedTopics.length],
        documentType: selectedDocTypes[i % selectedDocTypes.length],
        difficulty: difficultyStr,
        startQuestionNum: 131 + i * 4,
      });
    }

    console.log(`\n🚀 Generating ${passageCount} Part 6 passages for ${mode} mode...`);

    // GPT 생성 실행
    const rawResults = await this.generateMultiplePassages(passageConfigs);

    // 결과를 구조화된 Passage로 변환
    const passages: Part6Passage[] = [];
    let totalTokens = 0;

    for (let i = 0; i < rawResults.length; i++) {
      const result = rawResults[i];
      totalTokens += result.usage.totalTokens;

      const passage = this.parseGPTOutput(
        result.content,
        i + 1,
        mode,
        testNumber,
        date
      );

      if (passage) {
        passages.push(passage);
      }
    }

    // 응답 생성
    const response: Part6GenerationResponse = {
      passages,
      rawContent: rawResults.map(r => r.content).join('\n\n=====\n\n'),
      metadata: {
        generatedAt: new Date().toISOString(),
        model: MODEL_ID,
        totalTokens,
        mode,
        testNumber,
        date,
        passageCount: passages.length,
        questionCount: passages.reduce((sum, p) => sum + p.questions.length, 0),
      },
    };

    console.log(`✅ Successfully generated ${response.metadata.passageCount} passages with ${response.metadata.questionCount} questions`);

    return response;
  }
}

// ==================== 사용 예시 ====================

async function main() {
  const service = new Part6GPTService();

  // 예시 1: 단일 문제 세트 생성
  console.log('\n\n🎯 === 예시 1: 단일 문제 세트 생성 ===');
  
  const singleResult = await service.generateToeicPart6({
    topic: 'technology, workplace',
    documentType: 'email',
    difficulty: 'intermediate',
    startQuestionNum: 131
  });

  if (singleResult) {
    service.printPassage(singleResult);
  }

  // 예시 2: 여러 문제 세트 생성
  console.log('\n\n🎯 === 예시 2: 여러 문제 세트 생성 (Full TOEIC Part 6) ===');
  
  const passageConfigs: PassageConfig[] = [
    {
      topic: 'business, meeting',
      documentType: 'memo',
      difficulty: 'intermediate',
      startQuestionNum: 131
    },
    {
      topic: 'travel, hotel',
      documentType: 'letter',
      difficulty: 'intermediate',
      startQuestionNum: 135
    },
    {
      topic: 'employment, recruitment',
      documentType: 'email',
      difficulty: 'advanced',
      startQuestionNum: 139
    },
    {
      topic: 'sales, promotion',
      documentType: 'article',
      difficulty: 'intermediate',
      startQuestionNum: 143
    }
  ];

  const multipleResults = await service.generateMultiplePassages(passageConfigs);
  
  // 생성된 모든 결과 출력
  service.printMultiplePassages(multipleResults);
}

// 실행 (ES 모듈 방식)
// 직접 실행 시 main 함수 실행
const isMainModule = import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMainModule) {
  main().catch(console.error);
}

export default Part6GPTService;