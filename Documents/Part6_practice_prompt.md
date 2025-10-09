USER_PROMPT = """Create ONE complete TOEIC Part 6 passage following the EXACT format below:

**[Document Type: Email/Letter/Notice/Article]**
[Include appropriate headers if email/letter]

**Title: [Clear, Professional Title]**

[Main passage text - 100-120 words with natural paragraphs]

For the blanks, follow this EXACT distribution:
- Blank 131: [Vocabulary - business collocation or contextual word choice]
- Blank 132: [Grammar - verb tense or part of speech]  
- Blank 133: [Grammar/Vocabulary - preposition, conjunction, or phrasal verb]
- Blank 134: [Sentence Insertion - mark positions with [1], [2], [3], [4]]

After the passage, provide:

**Questions 131-134:**
[List all questions with A), B), C), D) choices]

**Answer Key:**
131. [Letter]) [Answer]
132. [Letter]) [Answer]
133. [Letter]) [Answer]
134. [Letter]) [Answer and the complete sentence]

**Explanations:**
[Detailed explanation for each answer in English, explaining why the correct answer is right and why others are wrong]

TOPIC: Generate a passage about one of these contemporary business situations:
- Hybrid work policy announcement
- Sustainability initiative implementation
- Digital payment system upgrade
- Cross-cultural team collaboration
- Supply chain optimization notice

Make it realistic, professional, and exactly like an actual TOEIC test."""