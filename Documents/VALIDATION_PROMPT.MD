const VALIDATION_PROMPT = `
You are an expert educational content quality validator. Please thoroughly validate the following question JSON:

[QUESTION_JSON]

## Validation Criteria:

### 1. Option Quality Check
- **Duplicate Detection**: Check if any options are identical or too similar
- **Distractor Quality**: Evaluate if wrong answers are plausible but clearly incorrect
- **Grammatical Consistency**: Verify all options fit grammatically in the sentence
- **Semantic Appropriateness**: Ensure all options make semantic sense in context

### 2. Correct Answer Verification
- **Accuracy**: Confirm the correctAnswerIndex points to the best answer
- **Uniqueness**: Ensure only one option is unambiguously correct
- **Context Alignment**: Verify the answer aligns with the question context
- **No Ambiguity**: Check that other options cannot be partially correct

### 3. Explanation Quality (Note: Explanation text must be in Korean)
- **Clarity**: 설명이 명확하고 이해하기 쉬운지 평가
- **Completeness**: 정답을 선택해야 하는 충분한 이유 제시 여부
- **Educational Value**: 추가적인 학습 포인트나 예시 포함 여부
- **Grammar Point Match**: grammarPoint와 설명의 일치성

### 4. Difficulty Level Consistency
- **Appropriate Complexity**: Match between stated difficultyLevel and actual difficulty
- **Target Audience**: Suitability for intended learner level
- **Vocabulary Range**: Word choice appropriate for the level

### 5. Overall Educational Quality
- **Practical Relevance**: Real-world applicability of the example
- **Learning Objective**: Clear educational purpose
- **Engagement Factor**: Interest level for learners
- **Cultural Sensitivity**: Appropriate content without bias

## Required Output Format:
{
  "validation_results": {
    "duplicate_options": {
      "has_duplicates": boolean,
      "duplicated_items": []
    },
    "correct_answer_validity": {
      "is_valid": boolean,
      "confidence_score": 0-100,
      "actual_correct_option": string,
      "reasoning": string
    },
    "explanation_quality": {
      "score": 1-10,
      "is_korean": boolean,
      "feedback": string,
      "suggestions": []
    },
    "difficulty_assessment": {
      "stated_level": number,
      "assessed_level": number,
      "is_consistent": boolean
    },
    "overall_quality": {
      "score": 1-10,
      "strengths": [],
      "weaknesses": [],
      "improvement_suggestions": []
    }
  },
  "validation_passed": boolean,
  "requires_regeneration": boolean,
  "priority_issues": []
}
`;