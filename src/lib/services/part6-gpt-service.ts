import OpenAI from 'openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL_ID = "ft:gpt-4.1-2025-04-14:personal:egg-toeic-part6-v2:COINB2Yx";

const SYSTEM_PROMPT = `You are an expert TOEIC Part 6 test creator. Your task is to generate ONE COMPLETE Part 6 section, which consists of 4 distinct passages and a total of 16 questions (131-146), perfectly replicating the actual TOEIC test format.

**CRITICAL REQUIREMENTS for each of the 4 passages:**

1.  **PASSAGE STRUCTURE:**
    * **Length**: 100-130 words (MANDATORY).
    * **Format**: A realistic business document such as an Email, Letter, Notice, Article, or Advertisement.
    * **Context**: A clear, coherent, and professional business context.

2.  **QUESTION DISTRIBUTION (Per Passage - STRICTLY FOLLOW):**
    * You must create **4 questions for each passage**.
    * **Exactly ONE Sentence Insertion Question**: The blank for this must be marked with position markers like [1], [2], [3], [4].
    * **A mix of 1-2 VOCABULARY Questions**: Focus on business collocations, phrasal verbs, and context-appropriate word choice.
    * **A mix of 1-2 GRAMMAR Questions**: Test common TOEIC targets like verb tenses, parts of speech (word forms), conjunctions, or prepositions.

3.  **OVERALL NUMBERING:**
    * The 4 passages must cover the entire question range from 131 to 146.
    * Passage 1: Questions 131-134
    * Passage 2: Questions 135-138
    * Passage 3: Questions 139-142
    * Passage 4: Questions 143-146

4.  **ANSWER CHOICES & DISTRACTORS:**
    * All four choices (A, B, C, D) must be grammatically plausible in isolation.
    * Incorrect answers (distractors) should be challenging and relevant to common learner errors.

5.  **LANGUAGE & TOPICS:**
    * Use professional, contemporary business English.
    * Each passage cover a different modern business topic (e.g., hybrid work, sustainability, digital transformation, supply chain management, etc.).

6.  **EXPLANATIONS (MANDATORY FOR EACH QUESTION):**
    * Provide comprehensive Korean explanations for each question following this EXACT structure:
    
    **[Question Number]. [Correct Answer Letter]) [Answer]**
    
    **문제 해설:**
    [Explain what the question is testing, how to solve it, key points, and why this is the correct answer - in Korean]
    
    **오답 노트:**
    - (A) [Explanation why this is wrong - in Korean]
    - (B) [Explanation why this is wrong - in Korean]
    - (C) [Explanation why this is wrong - in Korean]
    - (D) [Explanation why this is wrong - in Korean]
    
    **핵심 포인트:** [Grammar rule or vocabulary concept - in Korean]
    
    **정답 예문:** [Example sentence using the correct answer - in English with Korean translation]
    
    **태그:** [Specific grammar/vocabulary category tag]
    
    * For Sentence Insertion questions, explain why the sentence fits best at that position based on context and logical flow.`;

const USER_PROMPT_EXAM = `Create ONE COMPLETE TOEIC Part 6 section (4 passages, 16 questions total) following all system instructions.

CRITICAL: You MUST generate ALL 4 PASSAGES completely. Do not stop at 3 passages.

Use the following structure for the entire output:

==============================================
**Passage 1: Questions 131-134**
==============================================

**[Email/Letter/Notice/Article/Advertisement]**
[Clear, Professional Title]

[Main passage text - 100-130 words with blanks numbered 131, 132, 133]
[Use [1], [2], [3], [4] markers in the passage for sentence insertion question]

**Passage Translation (Korean):**
[Complete Korean translation of the passage]

-----------------------
**Questions 131-134:**

131. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

132. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

133. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

134. A) [1]
B) [2]
C) [3]
D) [4]
-----------------------

**Answer Key:**
131. [Letter]) [Answer]
132. [Letter]) [Answer]
133. [Letter]) [Answer]
134. [Letter]) [Position] [Complete sentence for insertion]

-----------------------
**Explanations:**

**131. [Letter]) [Answer]**

문제 해설:
[Korean explanation]

오답 노트:
- (A) [Korean]
- (B) [Korean]
- (C) [Korean]
- (D) [Korean]

핵심 포인트: [Korean]

정답 예문: [English example]
([Korean translation])

태그: [tag]

-----------------------
[Repeat format for 132, 133]

**134. [Letter]) [Position] [Complete sentence]**

문제 해설:
[Korean explanation of why this position is correct]

오답 노트:
- (A) [1]: [Why wrong - Korean]
- (B) [2]: [Why wrong - Korean]
- (C) [3]: [Why wrong - Korean]
- (D) [4]: [Why wrong - Korean]

핵심 포인트: [Korean]

정답 예문: [The insertion sentence]
([Korean translation])

태그: sentence-insertion

==============================================
**Passage 2: Questions 135-138**
==============================================

[Same structure as Passage 1]

==============================================
**Passage 3: Questions 139-142**
==============================================

[Same structure as Passage 1 & 2]

==============================================
**Passage 4: Questions 143-146**
==============================================

[Same structure as previous passages - THIS IS MANDATORY]

**IMPORTANT**: Generate ALL 4 passages completely. Each passage must have exactly 4 questions.

**TOPICS**: Ensure each passage covers a **different** contemporary business situation:
- Passage 1: Hybrid work policy announcement
- Passage 2: Sustainability initiative implementation
- Passage 3: Digital payment system upgrade
- Passage 4: Cross-cultural team collaboration

Make the entire set realistic, professional, and exactly like an actual TOEIC test.`;

const USER_PROMPT_PRACTICE = `Create ONE complete TOEIC Part 6 passage following the EXACT format below:

**[Email/Letter/Notice/Article/Advertisement]**
[Clear, Professional Title as the first line after document type]

[Main passage text - 100-120 words with blanks numbered 131, 132, 133, 134]
[Use [1], [2], [3], [4] markers in the passage for sentence insertion question]

**Passage Translation (Korean):**
[Complete Korean translation of the passage]

-----------------------
**Questions 131-134:**

131. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

132. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

133. [Question text with blank]
A) [option]
B) [option]
C) [option]
D) [option]

134. A) [1]
B) [2]
C) [3]
D) [4]
-----------------------

**Answer Key:**
131. [Letter]) [Answer]
132. [Letter]) [Answer]
133. [Letter]) [Answer]
134. [Letter]) [Position] [Complete sentence for insertion]

-----------------------
**Explanations:**

**131. [Letter]) [Answer]**

문제 해설:
[Korean explanation of what the question tests and why this answer is correct]

오답 노트:
- (A) [Why wrong - Korean]
- (B) [Why wrong - Korean]
- (C) [Why wrong - Korean]
- (D) [Why wrong - Korean]

핵심 포인트: [Key concept - Korean]

정답 예문: [English example sentence]
([Korean translation])

태그: [category tag]

-----------------------
**132. [Letter]) [Answer]**

문제 해설:
[Korean explanation]

오답 노트:
- (A) [Korean]
- (B) [Korean]
- (C) [Korean]
- (D) [Korean]

핵심 포인트: [Korean]

정답 예문: [English example]
([Korean translation])

태그: [tag]

-----------------------
**133. [Letter]) [Answer]**

문제 해설:
[Korean explanation]

오답 노트:
- (A) [Korean]
- (B) [Korean]
- (C) [Korean]
- (D) [Korean]

핵심 포인트: [Korean]

정답 예문: [English example]
([Korean translation])

태그: [tag]

-----------------------
**134. [Letter]) [Position] [Complete sentence]**

문제 해설:
[Korean explanation of why this position is correct based on logical flow]

오답 노트:
- (A) [1]: [Why wrong - Korean]
- (B) [2]: [Why wrong - Korean]
- (C) [3]: [Why wrong - Korean]
- (D) [4]: [Why wrong - Korean]

핵심 포인트: [Korean]

정답 예문: [The insertion sentence]
([Korean translation])

태그: sentence-insertion

-----------------------

IMPORTANT FORMATTING RULES:
1. Use EXACTLY this structure with the dashed lines (-----------------------) as separators
2. Question 131-133: Grammar/Vocabulary questions with blanks in the passage
3. Question 134: ALWAYS sentence insertion with [1], [2], [3], [4] positions
4. All explanations MUST be in Korean
5. Example sentences in English with Korean translations in parentheses

TOPIC: Generate a passage about one of these contemporary business situations:
- Hybrid work policy announcement
- Sustainability initiative implementation
- Digital payment system upgrade
- Cross-cultural team collaboration
- Supply chain optimization notice

Make it realistic, professional, and exactly like an actual TOEIC test.`;

export interface Part6GenerationRequest {
  mode: 'exam' | 'practice';
  testNumber?: number;
  date?: string;
  template?: 'exam-16' | 'practice-4';
}

export interface Part6Passage {
  passageId: string;
  passageNumber: number;
  questionRange: string;
  documentType: string;
  title: string;
  passageText: string;
  passageTranslation?: string;
  questions: Part6Question[];
}

export interface Part6Question {
  questionId: string;
  passageId: string;
  questionNumber: number;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  correctAnswer: string;
  explanation: string;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
  detailedExplanation?: {
    problemAnalysis: string;
    wrongAnswerNote: string[];
    keyPoint: string;
    exampleSentence: string;
    tags: string[];
  };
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
  };
}

export class Part6GPTService {
  private client: OpenAI;

  constructor() {
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }
    this.client = new OpenAI({ apiKey: OPENAI_API_KEY });
  }

  async generatePart6Set(request: Part6GenerationRequest): Promise<Part6GenerationResponse> {
    try {
      const isPractice = request.template === 'practice-4';
      console.log(`Generating Part 6 ${isPractice ? 'practice (1 passage, 4 questions)' : 'exam (4 passages, 16 questions)'} with fine-tuned model...`);

      const userPrompt = isPractice ? USER_PROMPT_PRACTICE : USER_PROMPT_EXAM;
      const maxTokens = isPractice ? 2048 : 6000; // 증가: 4096 -> 6000

      const response = await this.client.chat.completions.create({
        model: MODEL_ID,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: maxTokens,
        temperature: 0.75
      });

      const generatedContent = response.choices[0].message.content || '';
      const totalTokens = response.usage?.total_tokens || 0;

      console.log(`Generated Part 6 content (${totalTokens} tokens)`);

      // Parse the generated content into structured passages
      const passages = this.parseGeneratedContent(generatedContent, isPractice);

      return {
        passages,
        rawContent: generatedContent,
        metadata: {
          generatedAt: new Date().toISOString(),
          model: MODEL_ID,
          totalTokens,
          mode: request.mode,
          testNumber: request.testNumber,
          date: request.date
        }
      };
    } catch (error) {
      console.error('Part 6 generation error:', error);
      throw new Error(`Failed to generate Part 6 questions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private parseGeneratedContent(content: string, isPractice: boolean = false): Part6Passage[] {
    const passages: Part6Passage[] = [];

    try {
      if (isPractice) {
        // Practice 모드: 1개 Passage 파싱
        const passage = this.parseSinglePassage(content, 1, 131, 134, isPractice);
        if (passage) passages.push(passage);
      } else {
        // Exam 모드: 4개 Passage 파싱
        const passageConfigs = [
          { number: 1, startQ: 131, endQ: 134, marker: 'Passage 1: Questions 131-134' },
          { number: 2, startQ: 135, endQ: 138, marker: 'Passage 2: Questions 135-138' },
          { number: 3, startQ: 139, endQ: 142, marker: 'Passage 3: Questions 139-142' },
          { number: 4, startQ: 143, endQ: 146, marker: 'Passage 4: Questions 143-146' }
        ];
        
        for (const config of passageConfigs) {
          // 각 Passage 섹션 추출
          const startPattern = `**${config.marker}**`;
          const startIndex = content.indexOf(startPattern);
          
          if (startIndex === -1) {
            console.warn(`Could not find ${config.marker}`);
            continue;
          }
          
          // 다음 Passage 시작점 또는 끝까지
          let endIndex = content.length;
          if (config.number < 4) {
            const nextConfig = passageConfigs[config.number];
            const nextPattern = `**${nextConfig.marker}**`;
            const nextIndex = content.indexOf(nextPattern, startIndex + 1);
            if (nextIndex !== -1) {
              endIndex = nextIndex;
            }
          }
          
          const sectionContent = content.substring(startIndex, endIndex);
          const passage = this.parseSinglePassage(
            sectionContent,
            config.number,
            config.startQ,
            config.endQ,
            isPractice
          );
          
          if (passage && passage.questions.length > 0) {
            passages.push(passage);
          } else {
            console.warn(`Failed to parse passage ${config.number} or no questions found`);
          }
        }
        
        console.log(`Parsed ${passages.length} passages out of 4 expected`);
      }

    } catch (error) {
      console.error('Error parsing content:', error);
      const fallbackPassageId = this.generatePassageId(1, isPractice);
      passages.push({
        passageId: fallbackPassageId,
        passageNumber: 1,
        questionRange: '131-134',
        documentType: 'Business Document',
        title: 'Parse Error - See Raw Content',
        passageText: content.substring(0, 500) + '...',
        questions: []
      });
    }

    return passages;
  }

  private parseSinglePassage(
    content: string,
    passageNumber: number,
    startQ: number,
    endQ: number,
    isPractice: boolean
  ): Part6Passage | null {
    try {
      // Extract document type - **Email**, **Letter**, **Article** 등
      const docTypeMatch = content.match(/\*\*([A-Za-z]+)\*\*(?:\n|$)/i);
      const documentType = docTypeMatch ? docTypeMatch[1].trim() : 'Business Document';

      // Extract title - Document type 다음 줄
      let title = `Passage ${passageNumber}`;
      const lines = content.split('\n');
      
      // Document type 찾기
      const docTypeLineIndex = lines.findIndex(line => line.match(/^\*\*[A-Za-z]+\*\*$/));
      
      if (docTypeLineIndex >= 0 && docTypeLineIndex + 1 < lines.length) {
        // Document type 다음 줄이 title
        const nextLine = lines[docTypeLineIndex + 1].trim();
        if (nextLine && !nextLine.startsWith('**') && !nextLine.startsWith('To:') && !nextLine.startsWith('From:')) {
          title = nextLine;
        }
      }

      // Extract passage text - Document type 이후부터 **Passage Translation 전까지
      let passageText = '';
      
      // **Email** 또는 **Letter** 다음부터 시작
      const passageStartMatch = content.match(/\*\*[A-Za-z]+\*\*\n([\s\S]+?)(?=\n\*\*Passage Translation)/i);
      if (passageStartMatch) {
        passageText = passageStartMatch[1].trim();
      }

      // Extract passage translation
      const translationMatch = content.match(/\*\*Passage Translation \(Korean\):\*\*\s*\n([\s\S]+?)(?=\n-+\n)/i);
      const passageTranslation = translationMatch ? translationMatch[1].trim() : undefined;

      // Generate Passage ID
      const passageId = this.generatePassageId(passageNumber, isPractice);
      const questionRange = `${startQ}-${endQ}`;

      // Extract questions
      const questions = this.extractQuestionsImproved(content, startQ, endQ, passageId);

      return {
        passageId,
        passageNumber,
        questionRange,
        documentType,
        title,
        passageText,
        passageTranslation,
        questions
      };

    } catch (error) {
      console.error(`Error parsing passage ${passageNumber}:`, error);
      return null;
    }
  }

  private generatePassageId(passageNumber: number, isPractice: boolean): string {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0].replace(/-/g, '_');
    const mode = isPractice ? 'PRAC' : 'EXAM';
    return `${mode}_P6_PASSAGE_${dateStr}_P${passageNumber}`;
  }

  private generateQuestionId(passageId: string, questionNumber: number): string {
    return `${passageId}_Q${questionNumber}`;
  }

  private extractQuestionsImproved(content: string, startNum: number, endNum: number, passageId: string): Part6Question[] {
    const questions: Part6Question[] = [];

    for (let qNum = startNum; qNum <= endNum; qNum++) {
      try {
        // Sentence insertion은 134, 138, 142, 146
        const isSentenceInsertion = (qNum === 134 || qNum === 138 || qNum === 142 || qNum === 146);
        
        let questionMatch: RegExpMatchArray | null;
        let options: string[] = [];
        let questionTextContent = '';
        
        if (isSentenceInsertion) {
          // Sentence insertion 문제: "134. A) [1]\nB) [2]\nC) [3]\nD) [4]"
          const questionPattern = new RegExp(
            `${qNum}\\.\\s*A\\)\\s*\\[1\\]\\s*\\n\\s*B\\)\\s*\\[2\\]\\s*\\n\\s*C\\)\\s*\\[3\\]\\s*\\n\\s*D\\)\\s*\\[4\\]`,
            'i'
          );
          questionMatch = content.match(questionPattern);
          
          if (questionMatch) {
            options = ['[1]', '[2]', '[3]', '[4]'];
            // questionText는 Answer Key에서 추출한 실제 문장으로 나중에 설정
          } else {
            console.warn(`Could not find sentence insertion question ${qNum}`);
            continue;
          }
        } else {
          // Grammar/Vocabulary 문제
          const questionPattern = new RegExp(
            `${qNum}\\.\\s*([^\\n]+?)\\s*\\n\\s*A\\)\\s*([^\\n]+)\\n\\s*B\\)\\s*([^\\n]+)\\n\\s*C\\)\\s*([^\\n]+)\\n\\s*D\\)\\s*([^\\n]+)`,
            'i'
          );
          questionMatch = content.match(questionPattern);
          
          if (!questionMatch) {
            console.warn(`Could not find question ${qNum}`);
            continue;
          }
          
          questionTextContent = questionMatch[1].trim();
          options = [
            questionMatch[2].trim(),
            questionMatch[3].trim(),
            questionMatch[4].trim(),
            questionMatch[5].trim()
          ];
        }

        // 답변 추출 - Answer Key 섹션에서
        let correctAnswerIndex = 0;
        let correctAnswer = options[0];
        
        if (isSentenceInsertion) {
          // Sentence insertion: "134. C) [3] The complete sentence here..."
          const answerPattern = new RegExp(
            `${qNum}\\.\\s*([A-D])\\)?\\s*\\[(\\d)\\]\\s*(.+?)(?=\\n\\n|\\n-|\\n\\*\\*|$)`,
            'is'
          );
          const answerMatch = content.match(answerPattern);
          
          if (answerMatch) {
            const answerLetter = answerMatch[1].toUpperCase();
            correctAnswerIndex = answerLetter.charCodeAt(0) - 'A'.charCodeAt(0);
            const position = answerMatch[2];
            const sentenceToInsert = answerMatch[3].trim();
            
            // 문장 삽입 문제의 questionText는 실제 삽입될 문장
            questionTextContent = sentenceToInsert;
            correctAnswer = sentenceToInsert;
          }
        } else {
          // Grammar/Vocabulary: "131. C) answer text"
          const answerPattern = new RegExp(
            `${qNum}\\.\\s*([A-D])\\)?\\s*(.+?)(?=\\n|$)`,
            'i'
          );
          const answerMatch = content.match(answerPattern);

          if (answerMatch) {
            const answerLetter = answerMatch[1].toUpperCase();
            correctAnswerIndex = answerLetter.charCodeAt(0) - 'A'.charCodeAt(0);
            correctAnswer = answerMatch[2].trim();
          }
        }

        // === 상세 해설 추출 ===
        const explanationBlockPattern = new RegExp(
          `\\*\\*${qNum}\\.\\s*[A-D]\\)?[^\\*]*\\*\\*[\\s\\S]*?(?=\\n-+\\n\\*\\*${qNum + 1}|\\n-+\\n\\n|\\n={40,}|$)`,
          'i'
        );
        const explanationBlock = content.match(explanationBlockPattern);
        const blockText = explanationBlock ? explanationBlock[0] : '';

        // 1. 문제 해설 추출
        const problemAnalysisMatch = blockText.match(/문제 해설:\s*\n([^\n]+(?:\n(?!오답 노트:)[^\n]+)*)/i);
        const problemAnalysis = problemAnalysisMatch ? problemAnalysisMatch[1].trim() : '';

        // 2. 오답 노트 추출
        const wrongAnswerNotes: string[] = [];
        const wrongAnswerSectionMatch = blockText.match(/오답 노트:\s*\n([\s\S]*?)(?=\n핵심 포인트:|$)/i);
        
        if (wrongAnswerSectionMatch) {
          const wrongAnswerText = wrongAnswerSectionMatch[1];
          
          if (isSentenceInsertion) {
            // 문장 삽입의 경우: "- (A) [1]: 설명"
            const optionLines = wrongAnswerText.match(/[-•]\s*\([A-D]\)\s*\[\d\]:\s*[^\n]+/g);
            if (optionLines) {
              optionLines.forEach(line => {
                const text = line.replace(/[-•]\s*\([A-D]\)\s*\[\d\]:\s*/, '').trim();
                wrongAnswerNotes.push(text);
              });
            }
          } else {
            // 일반 문제: "- (A) 설명"
            const optionLines = wrongAnswerText.match(/[-•]\s*\([A-D]\)[^\n]+/g);
            if (optionLines) {
              optionLines.forEach(line => {
                const text = line.replace(/[-•]\s*\([A-D]\)\s*[:­]?\s*/, '').trim();
                wrongAnswerNotes.push(text);
              });
            }
          }
        }

        // 3. 핵심 포인트 추출
        const keyPointMatch = blockText.match(/핵심 포인트:\s*([^\n]+)/i);
        const keyPoint = keyPointMatch ? keyPointMatch[1].trim() : '';

        // 4. 정답 예문 추출 (문장 삽입의 경우에만 사용)
        let exampleSentence = '';
        if (isSentenceInsertion) {
          const exampleMatch = blockText.match(/정답 예문:\s*([^\n]+(?:\n[^\n]+)?)/i);
          if (exampleMatch) {
            const lines = exampleMatch[1].split('\n').slice(0, 2);
            exampleSentence = lines.join(' ').trim();
          }
        }

        // 5. 태그 추출
        const tagMatch = blockText.match(/태그:\s*([^\n]+)/i);
        const tagsText = tagMatch ? tagMatch[1].trim() : '';
        const tags = tagsText ? tagsText.split(/[,/]/).map(t => t.trim()).filter(t => t) : [];

        // 기존 explanation
        let explanation = problemAnalysis || blockText.substring(0, 200);
        
        // 문제 타입 결정
        let questionType: 'grammar' | 'vocabulary' | 'sentence-insertion' = 'grammar';
        
        if (isSentenceInsertion) {
          questionType = 'sentence-insertion';
        } else if (tags.some(tag => 
          tag.toLowerCase().includes('vocabulary') || 
          tag.toLowerCase().includes('collocation') ||
          tag.includes('어휘'))) {
          questionType = 'vocabulary';
        }

        questions.push({
          questionId: this.generateQuestionId(passageId, qNum),
          passageId,
          questionNumber: qNum,
          questionText: questionTextContent,
          options,
          correctAnswerIndex,
          correctAnswer,
          explanation,
          questionType,
          detailedExplanation: {
            problemAnalysis,
            wrongAnswerNote: wrongAnswerNotes,
            keyPoint,
            exampleSentence: isSentenceInsertion ? exampleSentence : '', // 문장 삽입만 exampleSentence 사용
            tags
          }
        });

      } catch (error) {
        console.error(`Error extracting question ${qNum}:`, error);
      }
    }

    return questions;
  }

  async checkRateLimit(): Promise<boolean> {
    return true;
  }
}