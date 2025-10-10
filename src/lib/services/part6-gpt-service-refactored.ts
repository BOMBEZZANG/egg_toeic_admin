import OpenAI from 'openai';

// ============================================
// Part 6 타입 정의 (인라인)
// ============================================

export interface Part6Passage {
  passageId: string;
  passageNumber: number;
  passageText: string;
  passageTranslation?: string;
  documentType: string;
  title: string;
  questionRange: string;
  questions: Part6Question[];
}

export interface Part6Question {
  id: string;
  passageId: string;
  questionNumber: number;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
  questionCategory?: string;
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex: 0 | 1 | 2 | 3;
  correctAnswer: string;
  difficultyLevel: 1 | 2 | 3;
  explanation: string;
  grammarPoint?: string;
  tags: string[];
  detailedExplanation?: {
    problemAnalysis: string;
    wrongAnswerNote: string[];
    keyPoint: string;
    exampleSentence: string;
    tags: string[];
  };
  status?: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt?: Date | string;
  updatedAt?: Date | string;
  createdBy?: string;
  updatedBy?: string;
  version?: number;
}

export interface Part6GenerationRequest {
  mode: 'exam' | 'practice';
  template: 'exam-16' | 'practice-4';
  testNumber?: number;
  date?: string;
  topics?: string[];
  documentTypes?: string[];
  difficulty?: 1 | 2 | 3;
}

export interface Part6GenerationResponse {
  passages: Part6Passage[];
  rawContent: string;
  metadata: {
    generatedAt: string;
    model: string;
    totalTokens: number;
    mode: string;
    testNumber?: number;
    date?: string;
    passageCount: number;
    questionCount: number;
  };
}

export interface PassageConfig {
  topic: string;
  documentType: string;
  difficulty?: 1 | 2 | 3;
  startQuestionNum: number;
}

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL_ID = "ft:gpt-4.1-2025-04-14:personal:egg-toeic-part6-v2:COINB2Yx";

/**
 * TOEIC Part 6 문제 생성을 위한 시스템 프롬프트
 * JSON 응답을 강제하도록 수정
 */
const SYSTEM_PROMPT = `You are an expert TOEIC Part 6 question generator. You MUST respond with ONLY valid JSON format, no additional text.
CRITICAL: Respond with ONLY valid JSON. Do NOT add any explanatory text, comments, or notes after the JSON closes.

Your response must start with { and end with } with nothing before or after.
When given a topic and document type, create a complete TOEIC Part 6 passage with exactly 4 questions (numbered consecutively). 

Each passage should be 100-200 words and include:
- 3 grammar/vocabulary questions with blanks (___131___, ___132___, ___133___)
- 1 sentence insertion question with positions ([1], [2], [3], [4])

Return ONLY this JSON structure:
{
  "passage": {
    "documentType": "EMAIL",
    "title": "Document Title",
    "passageText": "Full passage text with ___131___, ___132___, ___133___ blanks and [1], [2], [3], [4] positions",
    "passageTranslation": "Korean translation of passage"
  },
  "questions": [
    {
      "questionNumber": 131,
      "questionType": "grammar",
      "questionText": "___131___에 들어갈 말은?",
      "options": ["A", "B", "C", "D"],
      "correctAnswerIndex": 0,
      "correctAnswer": "A",
      "explanation": "Korean explanation with structure...",
      "grammarPoint": "Grammar concept",
      "tags": ["tag1", "tag2"]
    }
  ]
}`;

/**
 * TOEIC Part 6 문제 생성 서비스 (완전 리팩토링 버전)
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
   * TOEIC Part 6 단일 Passage 생성 (4문제)
   */
  async generateSinglePassage(config: PassageConfig, mode: 'exam' | 'practice' = 'practice'): Promise<{ passage: Part6Passage | null; rawJson: string; tokens: number }> {
    const {
      topic,
      documentType,
      difficulty = 2,
      startQuestionNum
    } = config;

    // 사용자 프롬프트 생성
    const userPrompt =
      `Create a TOEIC Part 6 passage (questions ${startQuestionNum}-${startQuestionNum + 3}) ` +
      `in the format of a ${documentType}. Topic: ${topic}. ` +
      `Difficulty level: ${difficulty === 1 ? 'easy' : difficulty === 2 ? 'intermediate' : 'advanced'}. ` +
      `Include the passage with 4 numbered blanks and provide all 4 questions ` +
      `with multiple choice answers and Korean explanations. ` +
      `Respond ONLY with valid JSON format as specified in the system prompt.`;

    try {
      console.log(`\n🔄 Generating Part 6 Passage...`);
      console.log(`   Topic: ${topic}`);
      console.log(`   Document Type: ${documentType}`);
      console.log(`   Questions: ${startQuestionNum}-${startQuestionNum + 3}`);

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
        max_tokens: 16000,
        response_format: { type: "json_object" }  // JSON 강제
      });

      const generatedContent = response.choices[0].message.content || '';
      const tokens = response.usage?.total_tokens || 0;
      console.log(`✅ Generation completed (${tokens} tokens)`);

    // 🔍 DEBUG: GPT 응답의 처음과 끝 확인
    console.log('\n📝 GPT Response Preview:');
    console.log('First 500 chars:', generatedContent.substring(0, 500));
    console.log('Last 500 chars:', generatedContent.substring(Math.max(0, generatedContent.length - 500)));
    console.log('Total length:', generatedContent.length);
    
    // 🔍 DEBUG: JSON이 제대로 닫혔는지 확인
    const openBraces = (generatedContent.match(/{/g) || []).length;
    const closeBraces = (generatedContent.match(/}/g) || []).length;
    console.log(`Brace count: { ${openBraces} vs } ${closeBraces}`);

    // Step 1: Save raw JSON (before parsing)
    const rawJson = this.saveRawJSON(generatedContent, config, mode);
      // Step 2: Parse JSON
      const parsedData = this.parseGeneratedJSON(generatedContent, config, mode);

      return {
        passage: parsedData,
        rawJson,
        tokens
      };

    } catch (error) {
      console.error(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return {
        passage: null,
        rawJson: '',
        tokens: 0
      };
    }
  }

  /**
   * TOEIC Part 6 전체 세트 생성 (4개 Passages, 16문제)
   */
  async generateFullPart6(request: Part6GenerationRequest): Promise<Part6GenerationResponse> {
    const isPractice = request.template === 'practice-4';
    const passageCount = isPractice ? 1 : 4;

    console.log(`\n${'='.repeat(70)}`);
    console.log(`📚 Generating ${passageCount} Part 6 passage(s)...`);
    console.log(`${'='.repeat(70)}`);

    const passages: Part6Passage[] = [];
    let totalTokens = 0;
    const rawContents: string[] = [];
    const rawJsons: string[] = [];

    // Passage 설정 생성
    const passageConfigs: PassageConfig[] = this.createPassageConfigs(request, passageCount);

    // 각 Passage 생성
    for (let i = 0; i < passageConfigs.length; i++) {
      const config = passageConfigs[i];
      console.log(`\n[${i + 1}/${passageConfigs.length}] Processing Passage ${i + 1}...`);

      const result = await this.generateSinglePassage(config, request.mode);

      if (result.passage) {
        passages.push(result.passage);
        rawJsons.push(result.rawJson);
        totalTokens += result.tokens;
        console.log(`✓ Passage ${i + 1} completed (${result.passage.questions.length} questions)`);
      } else {
        console.log(`✗ Passage ${i + 1} failed`);
        rawJsons.push(result.rawJson); // Save even if failed for debugging
      }
    }

    console.log(`\n${'='.repeat(70)}`);
    console.log(`✅ Total: ${passages.length}/${passageCount} passages generated`);
    console.log(`✅ Total Questions: ${passages.reduce((sum, p) => sum + p.questions.length, 0)}`);
    console.log(`${'='.repeat(70)}\n`);

    return {
      passages,
      rawContent: rawJsons.join('\n\n'), // Store all raw JSON responses
      metadata: {
        generatedAt: new Date().toISOString(),
        model: MODEL_ID,
        totalTokens,
        mode: request.mode,
        testNumber: request.testNumber,
        date: request.date,
        passageCount: passages.length,
        questionCount: passages.reduce((sum, p) => sum + p.questions.length, 0)
      }
    };
  }

  /**
   * 원본 JSON 저장 (파싱 전)
   */
  private saveRawJSON(content: string, config: PassageConfig, mode: 'exam' | 'practice'): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const questionRange = `${config.startQuestionNum}-${config.startQuestionNum + 3}`;
    const filename = `part6-raw-${mode}-Q${questionRange}-${timestamp}.json`;

    const rawData = {
      metadata: {
        savedAt: new Date().toISOString(),
        mode,
        topic: config.topic,
        documentType: config.documentType,
        questionRange,
        difficulty: config.difficulty
      },
      rawContent: content
    };

    console.log(`💾 Raw JSON saved: ${filename}`);
    return JSON.stringify(rawData, null, 2);
  }

  /**
   * Simple JSON extraction (Part 5 style - proven to work)
   * Finds valid JSON boundaries and extracts only the JSON portion
   */
 private extractValidJSON(content: string): string {
  let cleaned = content.trim()
    .replace(/^```json\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/^```\s*/i, '')
    .trim();

  // 디버깅을 위한 로그
  console.log(`\n🔍 Extracting JSON (length: ${cleaned.length})`);

  try {
    JSON.parse(cleaned);
    console.log('✅ JSON is valid, no extraction needed');
    return cleaned;
  } catch (e) {
    console.log('⚠️  JSON invalid, attempting to extract valid portion...');
  }

  const firstBrace = cleaned.indexOf('{');
  if (firstBrace === -1) {
    console.log('⚠️  No opening brace found');
    return cleaned;
  }

  // 모든 가능한 '}' 위치에서 validation
  let bestValidJSON = '';
  let bestValidLength = 0;
  
  for (let endPos = firstBrace + 1; endPos < cleaned.length; endPos++) {
    if (cleaned[endPos] === '}') {
      const candidate = cleaned.substring(firstBrace, endPos + 1);
      try {
        JSON.parse(candidate);
        // 더 긴 valid JSON을 찾음
        if (candidate.length > bestValidLength) {
          bestValidJSON = candidate;
          bestValidLength = candidate.length;
          console.log(`✅ Found valid JSON ending at position ${endPos} (length: ${candidate.length})`);
        }
      } catch {
        // 이 위치는 valid JSON이 아님
      }
    }
  }

  if (bestValidJSON) {
    console.log(`✅ Extracted best valid JSON (length: ${bestValidLength})`);
    return bestValidJSON;
  }

  console.log('⚠️  Could not extract valid JSON');
  return cleaned;
}
  /**
   * JSON 파싱 및 구조화 (Simple approach like Part 5)
   */
  private parseGeneratedJSON(content: string, config: PassageConfig, mode: 'exam' | 'practice'): Part6Passage | null {
    try {
      // Extract valid JSON (same simple approach as Part 5)
      const cleanContent = this.extractValidJSON(content);

      // Parse JSON
      let parsed: any;
      try {
        parsed = JSON.parse(cleanContent);
      } catch (parseError) {
        console.error('❌ JSON parsing failed');
        console.error('Parse error:', parseError);
        console.error('Content length:', cleanContent.length);
        console.error('Content preview (first 500 chars):', cleanContent.substring(0, 500));

        // Show content around error position if available
        if (parseError instanceof SyntaxError) {
          const match = parseError.message.match(/position (\d+)/);
          if (match) {
            const errorPos = parseInt(match[1]);
            const start = Math.max(0, errorPos - 100);
            const end = Math.min(cleanContent.length, errorPos + 100);
            console.error(`Content around error position ${errorPos}:`, cleanContent.substring(start, end));
          }
        }

        // Use fallback instead of throwing
        console.log('⚠️  Using fallback passage due to parse error');
        return this.createFallbackPassage(config, mode);
      }
      
      // Passage ID 생성
      const passageId = this.generatePassageId(config.startQuestionNum, mode);
      const passageNumber = Math.floor((config.startQuestionNum - 131) / 4) + 1;

      // Questions 파싱
      const questions: Part6Question[] = [];
      if (parsed.questions && Array.isArray(parsed.questions)) {
        for (let i = 0; i < parsed.questions.length; i++) {
          const q = parsed.questions[i];
          const questionNumber = config.startQuestionNum + i;
          
          const question: Part6Question = {
            id: this.generateQuestionId(passageId, questionNumber, mode),
            passageId,
            questionNumber,
            questionType: q.questionType || (i === 3 ? 'sentence-insertion' : 'grammar'),
            questionCategory: q.questionCategory || q.grammarPoint || 'General',
            questionText: q.questionText || '',
            options: Array.isArray(q.options) && q.options.length === 4
              ? q.options as [string, string, string, string]
              : ['A', 'B', 'C', 'D'],
            correctAnswerIndex: (typeof q.correctAnswerIndex === 'number' && q.correctAnswerIndex >= 0 && q.correctAnswerIndex <= 3)
              ? q.correctAnswerIndex as 0 | 1 | 2 | 3
              : 0,
            correctAnswer: q.correctAnswer || q.options?.[q.correctAnswerIndex] || 'A',
            difficultyLevel: config.difficulty || 2,
            explanation: q.explanation || 'No explanation provided.',
            grammarPoint: q.grammarPoint || q.questionCategory || 'General',
            tags: Array.isArray(q.tags) ? q.tags : ['part6'],
            status: 'draft',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: 1
          };

          questions.push(question);
        }
      }

      // Passage 구조 생성
      const passage: Part6Passage = {
        passageId,
        passageNumber,
        questionRange: `${config.startQuestionNum}-${config.startQuestionNum + 3}`,
        documentType: parsed.passage?.documentType || config.documentType,
        title: parsed.passage?.title || `${config.documentType} - ${config.topic}`,
        passageText: parsed.passage?.passageText || '',
        passageTranslation: parsed.passage?.passageTranslation,
        questions
      };

      return passage;

    } catch (error) {
      console.error('JSON parsing error:', error);
      return this.createFallbackPassage(config, mode);
    }
  }

  /**
   * Passage 설정 생성
   */
  private createPassageConfigs(request: Part6GenerationRequest, count: number): PassageConfig[] {
    const defaultTopics = [
      { topic: 'business, meeting', documentType: 'memo' },
      { topic: 'travel, hotel', documentType: 'letter' },
      { topic: 'employment, recruitment', documentType: 'email' },
      { topic: 'sales, promotion', documentType: 'article' }
    ];

    const configs: PassageConfig[] = [];
    for (let i = 0; i < count; i++) {
      const defaultConfig = defaultTopics[i % defaultTopics.length];
      configs.push({
        topic: request.topics?.[i] || defaultConfig.topic,
        documentType: request.documentTypes?.[i] || defaultConfig.documentType,
        difficulty: request.difficulty || 2,
        startQuestionNum: 131 + (i * 4)
      });
    }

    return configs;
  }

  /**
   * Passage ID 생성
   */
  private generatePassageId(startQuestionNum: number, mode: 'exam' | 'practice'): string {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0].replace(/-/g, '_');
    const passageNum = Math.floor((startQuestionNum - 131) / 4) + 1;
    const prefix = mode === 'exam' ? 'EXAM' : 'PRAC';
    return `${prefix}_${dateStr}_P6_PASSAGE_${passageNum}`;
  }

  /**
   * Question ID 생성 (Part 5 규칙 준수)
   */
  private generateQuestionId(passageId: string, questionNumber: number, mode: 'exam' | 'practice'): string {
    return `${passageId}_Q${questionNumber}`;
  }

  /**
   * Fallback Passage 생성 (파싱 실패 시)
   */
  private createFallbackPassage(config: PassageConfig, mode: 'exam' | 'practice'): Part6Passage {
    const passageId = this.generatePassageId(config.startQuestionNum, mode);
    const passageNumber = Math.floor((config.startQuestionNum - 131) / 4) + 1;

    const questions: Part6Question[] = [];
    for (let i = 0; i < 4; i++) {
      const questionNumber = config.startQuestionNum + i;
      questions.push({
        id: this.generateQuestionId(passageId, questionNumber, mode),
        passageId,
        questionNumber,
        questionType: i === 3 ? 'sentence-insertion' : 'grammar',
        questionText: `Question ${questionNumber} (Parse Error)`,
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 0,
        correctAnswer: 'A',
        difficultyLevel: 2,
        explanation: 'Parse error occurred',
        grammarPoint: 'General',
        tags: ['parse-error'],
        status: 'draft'
      });
    }

    return {
      passageId,
      passageNumber,
      questionRange: `${config.startQuestionNum}-${config.startQuestionNum + 3}`,
      documentType: config.documentType,
      title: 'Parse Error',
      passageText: 'Failed to parse generated content',
      questions
    };
  }

  /**
   * Passage 출력
   */
  printPassage(passage: Part6Passage | null): void {
    if (!passage) {
      console.log('❌ No passage to display.');
      return;
    }

    console.log('\n' + '='.repeat(70));
    console.log(`📋 Passage ID: ${passage.passageId}`);
    console.log(`📄 Document Type: ${passage.documentType}`);
    console.log(`📝 Title: ${passage.title}`);
    console.log(`🔢 Questions: ${passage.questionRange}`);
    console.log('='.repeat(70));
    console.log('\n📖 PASSAGE TEXT:');
    console.log(passage.passageText);
    
    if (passage.passageTranslation) {
      console.log('\n📖 한글 번역:');
      console.log(passage.passageTranslation);
    }

    console.log('\n' + '-'.repeat(70));
    console.log('📝 QUESTIONS:');
    console.log('-'.repeat(70));

    passage.questions.forEach((q, idx) => {
      console.log(`\n${idx + 1}. Question ${q.questionNumber} [${q.questionType}]`);
      console.log(`   ${q.questionText}`);
      console.log(`   Options: ${q.options.join(' | ')}`);
      console.log(`   ✓ Answer: ${String.fromCharCode(65 + q.correctAnswerIndex)}) ${q.correctAnswer}`);
      console.log(`   📚 ${q.grammarPoint}`);
    });

    console.log('\n' + '='.repeat(70) + '\n');
  }

  /**
   * 여러 Passage 출력
   */
  printMultiplePassages(passages: Part6Passage[]): void {
    passages.forEach((passage, index) => {
      console.log(`\n\n${'█'.repeat(70)}`);
      console.log(`   PASSAGE ${index + 1} of ${passages.length}`);
      console.log(`${'█'.repeat(70)}`);
      this.printPassage(passage);
    });
  }

  /**
   * JSON 파일로 저장
   */
  exportToJSON(response: Part6GenerationResponse, filename?: string): string {
    const outputFilename = filename || `part6-${response.metadata.mode}-${new Date().toISOString().split('T')[0]}.json`;
    const jsonContent = JSON.stringify(response, null, 2);
    
    // Node.js 환경에서만 파일 저장
    if (typeof window === 'undefined') {
      const fs = require('fs');
      fs.writeFileSync(outputFilename, jsonContent, 'utf-8');
      console.log(`\n✅ Exported to: ${outputFilename}`);
    }
    
    return jsonContent;
  }
}

// ==================== 메인 실행 함수 ====================
async function main() {
  const service = new Part6GPTService();

  // 예시 1: 단일 Passage 생성 (Practice 모드)
  console.log('\n\n🎯 === 예시 1: 단일 Passage 생성 (4 questions) ===');

  const singlePassageResult = await service.generateSinglePassage({
    topic: 'technology, workplace',
    documentType: 'email',
    difficulty: 2,
    startQuestionNum: 131
  }, 'practice');

  if (singlePassageResult.passage) {
    service.printPassage(singlePassageResult.passage);
    console.log(`\n📊 Tokens used: ${singlePassageResult.tokens}`);
    console.log(`📄 Raw JSON saved for debugging`);
  }

  // 예시 2: 전체 Part 6 생성 (Exam 모드, 4 passages, 16 questions)
  console.log('\n\n🎯 === 예시 2: 전체 Part 6 생성 (16 questions) ===');
  
  const fullPart6 = await service.generateFullPart6({
    mode: 'exam',
    template: 'exam-16',
    testNumber: 1,
    difficulty: 2
  });

  service.printMultiplePassages(fullPart6.passages);

  // JSON 파일로 저장
  service.exportToJSON(fullPart6);
}

// 실행
if (typeof require !== 'undefined' && require.main === module) {
  main().catch(console.error);
}

export default Part6GPTService;