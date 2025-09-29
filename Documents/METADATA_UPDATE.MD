# Bug Fix Request: Metadata Field Mapping Issue & Missing Daily Metadata

## 1. Current Issue

The metadata generation system has two critical problems:
1. Field name mismatches preventing proper statistics recording
2. Missing or incomplete daily metadata documents with questionIds arrays

### Problem Summary
- Metadata fields are not being populated correctly
- Statistics counters remain at 0 or incorrect values
- Category statistics are empty despite questions having category data
- **CRITICAL: Daily metadata documents may not be created or lack questionIds arrays**

## 2. Root Cause Analysis

### 2.1 Field Name Mismatches

**Difficulty Level Mapping**
- **Actual Question Data**: Uses `difficultyLevel` with numeric values (1, 2, 3)
- **Metadata Structure**: Expects `level1`, `level2`, `level3` as object keys
- **Issue**: No conversion logic between numeric difficulty and level keys

**Question Type Mapping**
- **Actual Question Data**: Contains `questionType: "vocabulary"` or `"grammar"`
- **Metadata Structure**: Expects nested updates under levelStats
- **Issue**: Type values not being mapped to correct nested paths

**Category Mapping**
- **Actual Question Data**: Has `questionCategory` field (e.g., "Legal/Contract Terms")
- **Metadata Structure**: Has empty `categoryStats` object
- **Issue**: Category data not being extracted and counted

### 2.2 Missing Daily Metadata Documents

**CRITICAL ISSUE DISCOVERED:**
- **Expected Location**: `metadata/practice/daily/dates/{date}` (e.g., `metadata/practice/daily/dates/2025-09-25`)
- **Missing Component**: Daily metadata documents with `questionIds` arrays
- **Impact**: Cannot retrieve questions by date without scanning entire collection

**Expected Daily Metadata Structure:**
```javascript
{
  date: "2025-09-25",
  setNumber: 1,
  totalQuestions: 10,
  levelDistribution: {
    level1: { total: 5, vocabulary: 3, grammar: 2 },
    level2: { total: 5, vocabulary: 2, grammar: 3 }
  },
  questionIds: [
    "PRAC_2025_09_25_Q1758787439742_0",
    "PRAC_2025_09_25_Q1758787439742_1",
    // ... all 10 question IDs for this date
    "PRAC_2025_09_25_Q1758787439742_9"
  ],
  preview: {
    firstQuestion: "Mr. Dalton ____ that his clients...",
    categories: ["Legal/Contract Terms", "Basic Verbs"],
    difficultyRange: "1-2"
  },
  createdAt: Timestamp,
  lastUpdated: Timestamp
}
```

### 2.3 Current Data Examples

**Actual Question Document Fields:**
- `id: "PRAC_2025_09_25_Q1758787439742_9"` (string)
- `date: "2025-09-25"` (string)
- `difficultyLevel: 2` (number)
- `questionType: "vocabulary"` (string)
- `questionCategory: "Legal/Contract Terms"` (string)

**Current Metadata Structure:**
- Only `metadata/practice/summary` exists
- `metadata/practice/daily/dates/{date}` documents are missing or incomplete

## 3. Required Fixes

### 3.1 Create Daily Metadata Documents
**HIGHEST PRIORITY**
- Create a separate document for each date under `metadata/practice/daily/dates/{date}`
- Must include `questionIds` array containing all question IDs for that date
- This is essential for date-based question retrieval

### 3.2 Level Statistics Update
- Convert `difficultyLevel` number to `level{n}` string format
- Use dynamic field paths: `levelStats.level${difficultyLevel}.total`
- Update type-specific counters: `levelStats.level${difficultyLevel}.${questionType}`

### 3.3 Category Statistics Update
- Extract `questionCategory` from each question
- Update `categoryStats[questionCategory]` counter
- Handle special characters in category names properly

### 3.4 Daily Metadata Requirements
For each date's document (`metadata/practice/daily/dates/{date}`):
- **MUST include `questionIds` array** with all question IDs for that date
- Create proper `levelDistribution` object with dynamic keys
- Include `categories` array from question data
- Add `preview` object with first question text and metadata

## 4. Implementation Requirements

### 4.1 Two-Level Metadata Structure
Ensure both levels are created and updated:

**Level 1 - Summary Metadata** (`metadata/practice/summary`):
- Overall statistics
- Available dates list
- Total counts

**Level 2 - Daily Metadata** (`metadata/practice/daily/dates/{date}`):
- **questionIds array (CRITICAL)**
- Daily statistics
- Level distribution
- Preview information

### 4.2 Field Mapping Logic
```
Question Field → Metadata Field
id: "PRAC_2025_09_25_Q..." → questionIds array in daily metadata
difficultyLevel: 2 → levelStats.level2.total
questionType: "vocabulary" → levelStats.level2.vocabulary
questionCategory: "Legal/Contract Terms" → categoryStats["Legal/Contract Terms"]
```

### 4.3 Batch Update Requirements
When uploading a set of 10 questions for a date:
1. Create/update the summary metadata
2. **Create/update the daily metadata document with all 10 question IDs**
3. Use batch operations for atomicity

## 5. Testing Requirements

### 5.1 Verify After Fix
- **Daily metadata documents exist for each date**
- **Each daily document contains complete questionIds array**
- Level statistics show correct counts per level and type
- Category statistics populate with all unique categories
- Total counts match actual document counts

### 5.2 Test Scenarios
1. Upload 10 questions for a date → verify daily metadata created with all 10 IDs
2. Query daily metadata → confirm questionIds array contains all question IDs
3. Check Firebase Console structure:
   ```
   metadata/practice/daily/dates/2025-09-25
     → Should contain questionIds array with 10 items
   ```

## 6. Expected Outcome

After implementing these fixes:
- Each date should have its own metadata document under `metadata/practice/daily/dates/{date}`
- **Each daily document MUST contain `questionIds` array with all question IDs for that date**
- `levelStats` should show accurate counts
- `categoryStats` should list all categories with counts
- System can retrieve questions by date without scanning entire collection

## 7. Priority
**CRITICAL** - Without daily metadata and questionIds arrays, the entire metadata system fails to achieve its primary purpose of efficient data retrieval

## 8. Verification Checklist
- [ ] Daily metadata documents are created for each date
- [ ] questionIds arrays contain all relevant question IDs
- [ ] Level statistics are correctly mapped and incremented
- [ ] Category statistics are populated
- [ ] Summary metadata is updated
- [ ] Can retrieve all questions for a date using only metadata

## 9. Additional Notes
- The questionIds array is the most critical component for performance optimization
- Without it, we lose the main benefit of the metadata system
- Consider adding validation to ensure questionIds are always included
- Implement a migration script to create missing daily metadata for existing data

---

Please prioritize creating the daily metadata documents with complete questionIds arrays, as this is essential for the system's core functionality.