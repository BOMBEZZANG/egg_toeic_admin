# Development Request Document: Question Management System with Metadata

## 1. Project Overview

### Objective
Develop a comprehensive question management system that generates questions via GPT API and stores them in Firebase Firestore with an efficient metadata structure for quick access and categorization.

### Key Requirements
- Generate questions using GPT API
- Store questions in Firebase Firestore
- Create and maintain metadata for efficient data retrieval
- Support both Practice Mode and Exam Mode
- Enable quick access without scanning entire collections

## 2. Data Structure

### 2.1 Question Types
**Practice Questions**
- Daily sets of 10 questions
- Mixed difficulty levels (Level 1 & 2)
- Mixed types (Vocabulary & Grammar)
- Organized by date

**Exam Questions**
- Round-based sets of 30 questions
- Structured sections by level and type
- Time-limited format
- Organized by round number

### 2.2 Firebase Collection Structure
```
firestore/
├── practiceQuestions/           # Practice question documents
│   └── PRAC_YYYY_MM_DD_Q{timestamp}/
├── examQuestions/               # Exam question documents
│   └── EXAM_R{round}_Q{number}/
└── metadata/                    # Metadata collections
    ├── practice/               
    │   ├── summary             # Practice overview
    │   └── daily/              
    │       └── dates/
    │           └── YYYY-MM-DD  # Daily metadata
    └── exam/
        ├── summary             # Exam overview
        └── rounds/             
            └── round_{number}  # Round metadata
```

## 3. Metadata Schema

### 3.1 Practice Metadata

**Summary Document** (`metadata/practice/summary`)
```javascript
{
  totalQuestions: number,
  totalSets: number,
  availableDates: string[],
  levelStats: {
    level1: { total, vocabulary, grammar },
    level2: { total, vocabulary, grammar }
  },
  categoryStats: { [category]: count },
  lastUpdatedDate: string,
  lastUpdated: Timestamp
}
```

**Daily Metadata** (`metadata/practice/daily/dates/{date}`)
```javascript
{
  date: string,
  setNumber: number,
  totalQuestions: number,
  levelDistribution: {
    level1: { total, vocabulary, grammar },
    level2: { total, vocabulary, grammar }
  },
  questionIds: string[],
  preview: {
    firstQuestion: string,
    categories: string[],
    difficultyRange: string
  },
  createdAt: Timestamp,
  lastUpdated: Timestamp
}
```

### 3.2 Exam Metadata

**Summary Document** (`metadata/exam/summary`)
```javascript
{
  totalQuestions: number,
  totalRounds: number,
  availableRounds: string[],
  levelStats: {
    level1: { total, vocabulary, grammar },
    level2: { total, vocabulary, grammar }
  },
  completionStats: { [round]: stats },
  lastUpdatedRound: string,
  lastUpdated: Timestamp
}
```

**Round Metadata** (`metadata/exam/rounds/{round}`)
```javascript
{
  roundId: string,
  roundNumber: number,
  totalQuestions: number,
  sections: {
    vocabulary: {
      level1: { count, questionIds },
      level2: { count, questionIds }
    },
    grammar: {
      level1: { count, questionIds },
      level2: { count, questionIds }
    }
  },
  questionIds: string[],
  examInfo: {
    timeLimit: number,
    passingScore: number,
    difficulty: string
  },
  publishedAt: Timestamp,
  lastUpdated: Timestamp
}
```

## 4. Implementation Requirements

### 4.1 Question Generation & Storage Flow

1. **Generate questions via GPT API**
   - Request formatted question data
   - Validate response structure
   - Assign unique IDs with appropriate prefixes

2. **Batch write to Firestore**
   - Store question documents
   - Create/update metadata simultaneously
   - Use Firebase batch operations for atomicity

3. **Metadata updates**
   - Increment counters
   - Update arrays (dates/rounds)
   - Maintain statistics
   - Update timestamps

### 4.2 Key Functions to Implement

```dart
// Upload practice question set with metadata
Future<void> uploadPracticeSetWithMetadata(
  String date, 
  List<Map<String, dynamic>> questions
)

// Upload exam round with metadata
Future<void> uploadExamRoundWithMetadata(
  String roundId, 
  List<Map<String, dynamic>> questions
)

// Retrieve available practice dates
Future<List<String>> getAvailablePracticeDates()

// Retrieve available exam rounds
Future<List<String>> getAvailableExamRounds()

// Get detailed metadata for specific date/round
Future<Map<String, dynamic>> getPracticeMetadata(String date)
Future<Map<String, dynamic>> getExamMetadata(String roundId)
```

### 4.3 Error Handling
- Implement rollback mechanisms for failed batch operations
- Validate question data before storage
- Handle metadata inconsistencies
- Implement retry logic for API failures

## 5. Performance Optimizations

### 5.1 Read Optimization
- Load metadata first, questions on demand
- Cache frequently accessed metadata
- Implement pagination for large datasets
- Use compound queries efficiently

### 5.2 Write Optimization
- Batch all related operations
- Update metadata incrementally (using FieldValue operations)
- Implement debouncing for frequent updates
- Use server timestamps consistently

## 6. Benefits

1. **Fast Loading**: Instant access to available dates/rounds without scanning all documents
2. **Efficient Filtering**: Quick filtering by level, type, or category
3. **Statistics Dashboard**: Real-time statistics without aggregation queries
4. **Cost Reduction**: Minimize Firestore read operations
5. **Scalability**: Easy to extend with new question types or metadata fields
6. **Data Integrity**: Atomic updates ensure consistency between questions and metadata

## 7. Development Phases

**Phase 1**: Database structure setup
- Create Firestore collections
- Define security rules
- Set up indexes

**Phase 2**: Core functionality
- Implement GPT API integration
- Develop question upload functions
- Create metadata generation logic

**Phase 3**: Retrieval system
- Build metadata query functions
- Implement caching layer
- Create data validation

**Phase 4**: Testing & optimization
- Load testing with large datasets
- Performance optimization
- Error handling refinement

## 8. Success Criteria

- Metadata generation completes within 2 seconds per batch
- Date/round lists load in under 500ms
- 100% consistency between questions and metadata
- Zero data loss during batch operations
- Support for at least 10,000 questions without performance degradation

---

This system will provide a robust, scalable solution for managing educational content with efficient access patterns and comprehensive metadata tracking.