# 🔧 Metadata System Debugging Guide

## ✅ Fixed Issues

1. **Updated API Routes**: All metadata API routes now use admin Firebase service
2. **Enhanced Debugging**: Added comprehensive console logging throughout
3. **Firebase Admin Service**: Fixed connectivity and path structure
4. **Test Endpoint**: Created `/api/test-metadata` for direct testing

## 🧪 Testing Steps

### Step 1: Test Metadata Service Directly

**Visit:** `http://localhost:3000/api/test-metadata`

**Expected Response:**
```json
{
  "success": true,
  "message": "Metadata service test completed successfully",
  "testQuestion": { ... }
}
```

**If this fails**, check console logs for Firebase admin connectivity issues.

### Step 2: Generate Questions with Enhanced Logging

1. Go to `/dashboard/generate`
2. Create 10 practice questions
3. Watch the console logs carefully for these messages:

```
🔄 Starting metadata generation for imported questions...
📊 Processing 10 questions for metadata
🔍 Metadata generation debug info:
- Questions received: 10
Question 1: mode=practice, date=2025-09-25, testNumber=undefined, id=PRAC_2025_09_25_Q...
...
🔍 MetadataAdminService: Initializing...
✅ Firebase Admin DB connected successfully
🔍 MetadataAdminService: uploadPracticeSetWithMetadata called
- Date: 2025-09-25
- Questions count: 10
- DB available: true
✅ Generated metadata for practice date: 2025-09-25
✅ Metadata generation completed successfully
```

### Step 3: Check Firebase Collections

After successful generation, check Firebase Console for:

```
/metadata
  /practice
    /summary (document)
    /daily
      /dates
        /2025-09-25 (document with daily stats)
```

### Step 4: Test Dashboard

1. Visit `/dashboard/metadata`
2. Should now show statistics from the generated metadata

## 🔍 Debugging Console Output

### If you see Firebase Admin DB errors:

```bash
❌ Admin DB not available for metadata generation
```

**Solution:** Check `.env.local` for `FIREBASE_ADMIN_KEY`

### If you see metadata generation skipped:

```bash
⚠️ Question skipped - mode: practice, date: undefined, testNumber: undefined
```

**Solution:** Questions need proper `date` field for practice mode

### If you see no metadata messages at all:

```bash
# Missing: 🔄 Starting metadata generation for imported questions...
```

**Solution:** The bulk import isn't calling the metadata function

## 🚀 Quick Test Commands

### Test 1: Direct API Call
```bash
curl http://localhost:3000/api/test-metadata
```

### Test 2: Check Practice Metadata
```bash
curl http://localhost:3000/api/metadata/practice?type=summary
```

### Test 3: Check Analytics
```bash
curl http://localhost:3000/api/metadata/analytics
```

## 📊 Expected Firebase Structure

After successful upload, you should see in Firebase:

```
Collection: metadata
├── Document: practice/summary
│   ├── totalQuestions: 10
│   ├── totalSets: 1
│   ├── availableDates: ["2025-09-25"]
│   └── levelStats: { level1: {...}, level2: {...} }
├── Document: practice/daily/dates/2025-09-25
│   ├── date: "2025-09-25"
│   ├── totalQuestions: 10
│   ├── questionIds: ["PRAC_2025_09_25_Q...", ...]
│   └── levelDistribution: { level1: {...}, level2: {...} }
```

## 🔧 Common Issues & Solutions

### Issue 1: No metadata generated
**Symptoms:** Console shows question upload success but no metadata messages
**Solution:** Check if questions have proper `mode` and `date` fields

### Issue 2: Dashboard shows no data
**Symptoms:** `/dashboard/metadata` page loads but shows empty statistics
**Solution:** Check API endpoints return data: `/api/metadata/practice?type=summary`

### Issue 3: Firebase permission errors
**Symptoms:** Console shows permission denied errors
**Solution:** Verify Firebase security rules were deployed

## 🎯 Success Indicators

✅ **Question Generation:** Console shows metadata creation messages
✅ **Firebase Data:** Metadata collections visible in Firebase Console
✅ **API Responses:** `/api/metadata/practice?type=summary` returns data
✅ **Dashboard Display:** `/dashboard/metadata` shows statistics

---

**Next Step:** Try generating 10 questions and check the console output! 🚀