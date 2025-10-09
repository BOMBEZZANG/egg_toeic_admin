from openai import OpenAI
from dotenv import load_dotenv
import json
import os
from datetime import datetime

# .env 파일에서 환경변수 로드
load_dotenv()

# API 키 가져오기
API_KEY = os.getenv("OPENAI_API_KEY")

if not API_KEY:
    print("❌ OpenAI API 키를 설정해주세요!")
    print(".env 파일에 OPENAI_API_KEY=sk-... 형식으로 저장하세요.")
    exit(1)

client = OpenAI(api_key=API_KEY)
MODEL_ID = "ft:gpt-4.1-2025-04-14:personal:egg-toeic-part6-v2:COINB2Yx"

print("=" * 60)
print("🎯 TOEIC Part 6 실전 문제 전체 세트 생성 (131-146번)")
print("=" * 60)

# [업데이트됨] 파트 6 전체 세트(4개 지문) 생성을 위한 시스템 프롬프트
SYSTEM_PROMPT = """You are an expert TOEIC Part 6 test creator. Your task is to generate ONE COMPLETE Part 6 section, which consists of 4 distinct passages and a total of 16 questions (131-146), perfectly replicating the actual TOEIC test format.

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
    * Each passage should cover a different modern business topic (e.g., hybrid work, sustainability, digital transformation, supply chain management, etc.)."""


# [업데이트됨] 파트 6 전체(16문제) 생성을 위한 사용자 프롬프트
USER_PROMPT = """Create ONE COMPLETE TOEIC Part 6 section (4 passages, 16 questions total) following all system instructions.

Use the following structure for the entire output:

---
**Passage 1: Questions 131-134**

**[Document Type: e.g., Notice]**
**Title: [Clear, Professional Title]**
[Passage text of 100-130 words with 4 blanks. Ensure a mix of grammar and vocabulary blanks, plus sentence insertion markers [1], [2], [3], [4].]

**Questions 131-134:**
[List all 4 questions with A), B), C), D) choices.]

**Answer Key:**
131. [Letter]) [Answer]
132. [Letter]) [Answer]
133. [Letter]) [Answer]
134. [Letter]) [Answer and the complete sentence]

**Explanations:**
[Provide a detailed explanation in English for each of the 4 answers.]

---
**Passage 2: Questions 135-138**

**[Document Type: e.g., Email]**
**Title: [Clear, Professional Title]**
[Passage text of 100-130 words with 4 blanks and sentence insertion markers [1], [2], [3], [4].]

**Questions 135-138:**
[List all 4 questions with A), B), C), D) choices.]

**Answer Key & Explanations:**
[Provide keys and detailed explanations for questions 135-138.]

---
**Passage 3: Questions 139-142**

**[Document Type: e.g., Article]**
**Title: [Clear, Professional Title]**
[Passage text of 100-130 words with 4 blanks and sentence insertion markers [1], [2], [3], [4].]

**Questions 139-142:**
[List all 4 questions with A), B), C), D) choices.]

**Answer Key & Explanations:**
[Provide keys and detailed explanations for questions 139-142.]

---
**Passage 4: Questions 143-146**

**[Document Type: e.g., Letter]**
**Title: [Clear, Professional Title]**
[Passage text of 100-130 words with 4 blanks and sentence insertion markers [1], [2], [3], [4].]

**Questions 143-146:**
[List all 4 questions with A), B), C), D) choices.]

**Answer Key & Explanations:**
[Provide keys and detailed explanations for questions 143-146.]

---

**TOPICS**: Ensure each passage covers a **different** contemporary business situation from the list below:
- Hybrid work policy announcement
- Sustainability initiative implementation
- Digital payment system upgrade
- Cross-cultural team collaboration
- Supply chain optimization notice
- New software rollout
- Customer feedback survey results

Make the entire set realistic, professional, and exactly like an actual TOEIC test."""

# 문제 생성 실행
print("\n📝 실전 TOEIC Part 6 문제 전체 세트 생성 중...")
print("-" * 40)

response = client.chat.completions.create(
    model=MODEL_ID,
    messages=[
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": USER_PROMPT}
    ],
    # [업데이트됨] 4개 세트(16문제) 전체를 생성할 수 있도록 max_tokens 증가
    max_tokens=4096,
    temperature=0.75
)

generated_content = response.choices[0].message.content

print("\n✅ 생성 완료!")
print(f"💰 사용 토큰: {response.usage.total_tokens}")

# 결과 출력
print("\n" + "=" * 60)
print("📄 생성된 TOEIC Part 6 전체 세트:")
print("=" * 60)
print(generated_content)

# 파일 저장
timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
filename = f'toeic_part6_fullset_{timestamp}.txt'

with open(filename, 'w', encoding='utf-8') as f:
    f.write("TOEIC PART 6 - FULL SET (131-146)\n")
    f.write("=" * 60 + "\n")
    f.write(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
    f.write("=" * 60 + "\n\n")
    f.write(generated_content)

print(f"\n💾 파일 저장 완료: {filename}")

# [업데이트됨] 전체 세트(16문제)에 맞게 품질 체크 함수 수정
def quality_check(content):
    """생성된 전체 세트의 품질을 체크하는 함수"""
    checks = {
        "Has all question numbers (131-146)": all(f"{i}." in content for i in range(131, 147)),
        "Has 4 sets of sentence insertion markers": content.count("[1]") >= 4 and content.count("[4]") >= 4,
        "Has sufficient answer choices": content.count("A)") >= 16 and content.count("D)") >= 16,
        "Has explanations for all passages": content.lower().count("explanation") >= 4,
        "Appropriate total length": len(content) > 4000  # 4개 세트에 대한 최소 길이 기준
    }
    
    print("\n📊 품질 체크:")
    print("-" * 40)
    for check, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check}")
    
    return all(checks.values())

# 품질 체크 실행
if quality_check(generated_content):
    print("\n🎉 모든 품질 기준을 통과했습니다!")
else:
    print("\n⚠️ 일부 품질 기준을 충족하지 못했습니다. 재생성을 고려하세요.")

print("\n" + "=" * 60)
print("🏁 TOEIC Part 6 실전 문제 전체 세트 생성 완료!")
print("=" * 60)