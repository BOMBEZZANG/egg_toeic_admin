# 📋 Phase 2: Content Management - Detailed Development Request

## 1. Project Overview

### Objective
Build a comprehensive Question Management System on top of the Phase 1 foundation, implementing full CRUD operations, review workflow, bulk import capabilities, and question history tracking.

### Current Status (Phase 1 Completed)
- ✅ Next.js 14+ infrastructure with TypeScript
- ✅ Dashboard layout with navigation (/dashboard/*)
- ✅ Firebase Admin SDK configured
- ✅ All placeholder pages ready
- ✅ Type definitions for Questions, ExamSets, DailySets

### Phase 2 Deliverables
- Complete Question CRUD system with Firestore integration
- Multi-stage review workflow (Draft → Review → Approved → Published)
- Bulk upload from Excel/JSON files
- Question version history and change tracking
- Tag management system
- Advanced filtering and search capabilities

### Timeline
- **Duration**: 10 working days
- **Start Date**: January 22, 2024
- **End Date**: February 2, 2024

---

## 2. Technical Requirements

### 2.1 Additional Dependencies

```bash
# Data handling
npm install xlsx                    # Excel file processing
npm install papaparse              # CSV parsing
npm install react-dropzone         # File upload

# UI Components (Shadcn/ui)
npx shadcn-ui@latest add data-table
npx shadcn-ui@latest add command
npx shadcn-ui@latest add popover
npx shadcn-ui@latest add separator
npx shadcn-ui@latest add switch
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add alert
npx shadcn-ui@latest add alert-dialog
npx shadcn-ui@latest add label
npx shadcn-ui@latest add checkbox

# Form & Validation
npm install react-hook-form
npm install @hookform/resolvers

# State Management
npm install @tanstack/react-table  # Advanced data tables
npm install swr                    # Data fetching
```

### 2.2 Data Models Enhancement

```typescript
// types/question.ts
export interface Question {
  id: string;
  mode: 'exam' | 'practice';
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary';
  grammarPoint?: string;
  explanation: string;
  tags: string[];
  
  // Exam specific
  testNumber?: number;
  questionNumber?: number;
  
  // Practice specific
  date?: string;
  
  // Metadata
  status: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
  updatedBy: string;
  publishedAt?: Date;
  version: number;
}

export interface QuestionHistory {
  id: string;
  questionId: string;
  changes: ChangeRecord[];
  timestamp: Date;
  changedBy: string;
  changeType: 'create' | 'update' | 'status_change' | 'delete';
  previousVersion?: Partial<Question>;
  newVersion: Partial<Question>;
}

export interface Tag {
  id: string;
  name: string;
  category: 'grammar' | 'topic' | 'difficulty' | 'custom';
  usageCount: number;
  createdAt: Date;
  color?: string;
}
```

---

## 3. Feature Implementation Details

### 3.1 Question List Page

#### Requirements
```typescript
// app/dashboard/questions/page.tsx
interface QuestionListFeatures {
  display: {
    dataTable: true;           // Using TanStack Table
    pagination: true;           // 20/50/100 per page
    columns: [                  // Configurable columns
      'id', 'questionText', 'type', 'level', 
      'status', 'tags', 'updatedAt', 'actions'
    ];
  };
  
  filtering: {
    search: string;             // Full-text search
    mode: 'all' | 'exam' | 'practice';
    status: Status[];
    difficultyLevel: number[];
    questionType: string[];
    tags: string[];
    dateRange: [Date, Date];
  };
  
  sorting: {
    field: string;
    order: 'asc' | 'desc';
  };
  
  bulkActions: {
    selectAll: boolean;
    selectedIds: string[];
    actions: ['delete', 'changeStatus', 'export', 'addTags'];
  };
}
```

#### UI Implementation
```typescript
// components/questions/question-table.tsx
'use client';

import { useState } from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
} from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MoreHorizontal, ArrowUpDown } from 'lucide-react';

export const columns: ColumnDef<Question>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
      />
    ),
  },
  {
    accessorKey: 'id',
    header: 'ID',
    cell: ({ row }) => (
      <div className="font-mono text-xs">{row.getValue('id')}</div>
    ),
  },
  {
    accessorKey: 'questionText',
    header: 'Question',
    cell: ({ row }) => (
      <div className="max-w-[400px] truncate">
        {row.getValue('questionText')}
      </div>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = row.getValue('status') as string;
      return (
        <Badge variant={
          status === 'published' ? 'default' :
          status === 'approved' ? 'success' :
          status === 'in_review' ? 'warning' : 'secondary'
        }>
          {status}
        </Badge>
      );
    },
  },
  // ... more columns
];
```

### 3.2 Question Create/Edit Form

#### Form Schema
```typescript
// lib/validations/question.ts
import { z } from 'zod';

export const questionSchema = z.object({
  mode: z.enum(['exam', 'practice']),
  questionText: z.string().min(10, 'Question must be at least 10 characters'),
  options: z.array(z.string()).length(4, 'Must have exactly 4 options'),
  correctAnswerIndex: z.number().min(0).max(3),
  difficultyLevel: z.enum([1, 2, 3]),
  questionType: z.enum(['grammar', 'vocabulary']),
  explanation: z.string().min(20, 'Explanation must be at least 20 characters'),
  grammarPoint: z.string().optional(),
  tags: z.array(z.string()).min(1, 'At least one tag is required'),
  
  // Conditional fields
  testNumber: z.number().optional(),
  date: z.string().optional(),
}).refine((data) => {
  if (data.mode === 'exam') {
    return data.testNumber !== undefined;
  }
  if (data.mode === 'practice') {
    return data.date !== undefined;
  }
  return true;
}, {
  message: 'Test number required for exam mode, date required for practice mode',
});
```

#### Form Component
```typescript
// app/dashboard/questions/[id]/page.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { questionSchema } from '@/lib/validations/question';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';

export default function QuestionEditPage({ params }: { params: { id: string } }) {
  const form = useForm({
    resolver: zodResolver(questionSchema),
    defaultValues: async () => {
      if (params.id === 'new') {
        return getDefaultValues();
      }
      return fetchQuestion(params.id);
    },
  });

  const onSubmit = async (data: QuestionFormData) => {
    try {
      if (params.id === 'new') {
        await createQuestion(data);
      } else {
        await updateQuestion(params.id, data);
      }
      toast({ title: 'Success', description: 'Question saved successfully' });
      router.push('/dashboard/questions');
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to save question' });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="questionText"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Question Text</FormLabel>
              <FormControl>
                <Textarea {...field} rows={3} />
              </FormControl>
            </FormItem>
          )}
        />
        
        {/* Options Fields */}
        {[0, 1, 2, 3].map((index) => (
          <FormField
            key={index}
            control={form.control}
            name={`options.${index}`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Option {index + 1}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
              </FormItem>
            )}
          />
        ))}
        
        {/* More fields... */}
        
        <div className="flex gap-4">
          <Button type="submit">Save Question</Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

### 3.3 Bulk Upload Implementation

#### Upload Component
```typescript
// components/questions/bulk-upload.tsx
'use client';

import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';

export function BulkUploadModal() {
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState<Question[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const processExcel = async (file: File) => {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);
    
    // Validate and transform data
    const questions = jsonData.map(validateAndTransform);
    setPreview(questions);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/json': ['.json'],
      'text/csv': ['.csv'],
    },
    onDrop: async (acceptedFiles) => {
      setFiles(acceptedFiles);
      for (const file of acceptedFiles) {
        if (file.name.endsWith('.xlsx')) {
          await processExcel(file);
        } else if (file.name.endsWith('.json')) {
          await processJSON(file);
        }
      }
    },
  });

  return (
    <Dialog>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Bulk Import Questions</DialogTitle>
        </DialogHeader>
        
        <div {...getRootProps()} className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary">
          <input {...getInputProps()} />
          <Upload className="mx-auto h-12 w-12 text-gray-400" />
          <p className="mt-2">Drag & drop files here, or click to select</p>
          <p className="text-sm text-gray-500">Supports: Excel (.xlsx), JSON, CSV</p>
        </div>

        {preview.length > 0 && (
          <div className="mt-4">
            <h3 className="font-semibold mb-2">Preview ({preview.length} questions)</h3>
            <div className="max-h-60 overflow-y-auto border rounded">
              {/* Preview table */}
            </div>
          </div>
        )}

        {errors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Validation Errors</AlertTitle>
            <AlertDescription>
              <ul className="list-disc list-inside">
                {errors.map((error, i) => (
                  <li key={i}>{error}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleUpload} disabled={preview.length === 0}>
            Import {preview.length} Questions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### 3.4 Review Workflow System

#### Review Actions Component
```typescript
// components/questions/review-actions.tsx
interface ReviewActionsProps {
  question: Question;
  onStatusChange: (status: Status, comment?: string) => void;
}

export function ReviewActions({ question, onStatusChange }: ReviewActionsProps) {
  const [comment, setComment] = useState('');
  const [showCommentDialog, setShowCommentDialog] = useState(false);

  const handleApprove = () => {
    onStatusChange('approved', comment);
  };

  const handleReject = () => {
    if (!comment) {
      toast({ title: 'Comment required', description: 'Please provide a reason for rejection' });
      return;
    }
    onStatusChange('draft', comment);
  };

  const handleRequestChanges = () => {
    if (!comment) {
      toast({ title: 'Comment required', description: 'Please specify required changes' });
      return;
    }
    onStatusChange('in_review', comment);
  };

  return (
    <Card className="p-4">
      <h3 className="font-semibold mb-4">Review Actions</h3>
      
      <div className="space-y-4">
        <div>
          <Label>Current Status</Label>
          <Badge>{question.status}</Badge>
        </div>

        <Textarea
          placeholder="Add review comments..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
        />

        <div className="flex gap-2">
          {question.status === 'in_review' && (
            <>
              <Button onClick={handleApprove} className="bg-green-600">
                Approve
              </Button>
              <Button onClick={handleRequestChanges} variant="outline">
                Request Changes
              </Button>
              <Button onClick={handleReject} variant="destructive">
                Reject
              </Button>
            </>
          )}
          
          {question.status === 'approved' && (
            <Button onClick={() => onStatusChange('published')}>
              Publish
            </Button>
          )}
          
          {question.status === 'draft' && (
            <Button onClick={() => onStatusChange('in_review')}>
              Submit for Review
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
```

### 3.5 Firebase Integration Layer

#### Question Service
```typescript
// lib/services/question-service.ts
import { adminDb } from '@/lib/firebase/admin';
import { Question, QuestionHistory } from '@/types/question';

export class QuestionService {
  private db = adminDb();
  
  async getQuestions(filters?: FilterOptions): Promise<Question[]> {
    let query = this.db.collection('questions');
    
    if (filters?.mode) {
      const collection = filters.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
      query = this.db.collection(collection);
    }
    
    if (filters?.status) {
      query = query.where('status', '==', filters.status);
    }
    
    if (filters?.difficultyLevel) {
      query = query.where('difficultyLevel', '==', filters.difficultyLevel);
    }
    
    const snapshot = await query.limit(filters?.limit || 50).get();
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Question));
  }

  async createQuestion(data: Omit<Question, 'id'>): Promise<string> {
    const collection = data.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
    
    // Generate appropriate ID
    const id = this.generateQuestionId(data);
    
    // Add metadata
    const questionData = {
      ...data,
      id,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
      status: 'draft',
    };
    
    await this.db.collection(collection).doc(id).set(questionData);
    
    // Create history entry
    await this.createHistoryEntry(id, 'create', null, questionData);
    
    return id;
  }

  async updateQuestion(id: string, updates: Partial<Question>): Promise<void> {
    // Determine collection
    const collection = id.startsWith('EXAM') ? 'examQuestions' : 'practiceQuestions';
    
    // Get current version
    const doc = await this.db.collection(collection).doc(id).get();
    const current = doc.data() as Question;
    
    // Update with version increment
    const updatedData = {
      ...updates,
      updatedAt: new Date(),
      version: current.version + 1,
    };
    
    await this.db.collection(collection).doc(id).update(updatedData);
    
    // Create history entry
    await this.createHistoryEntry(id, 'update', current, updatedData);
  }

  async bulkImport(questions: Omit<Question, 'id'>[]): Promise<BulkImportResult> {
    const batch = this.db.batch();
    const results = { success: 0, failed: 0, errors: [] };
    
    for (const question of questions) {
      try {
        const id = this.generateQuestionId(question);
        const collection = question.mode === 'exam' ? 'examQuestions' : 'practiceQuestions';
        
        batch.set(this.db.collection(collection).doc(id), {
          ...question,
          id,
          createdAt: new Date(),
          updatedAt: new Date(),
          version: 1,
        });
        
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push(error.message);
      }
    }
    
    await batch.commit();
    return results;
  }

  private generateQuestionId(question: Partial<Question>): string {
    if (question.mode === 'exam') {
      const type = question.questionType === 'grammar' ? 'GRAM' : 'VOC';
      return `EXAM_T${question.testNumber}_L${question.difficultyLevel}_${type}_Q${Date.now()}`;
    } else {
      return `PRAC_${question.date?.replace(/-/g, '_')}_Q${Date.now()}`;
    }
  }

  private async createHistoryEntry(
    questionId: string,
    changeType: string,
    previous: any,
    current: any
  ): Promise<void> {
    await this.db.collection('questionHistory').add({
      questionId,
      changeType,
      previousVersion: previous,
      newVersion: current,
      timestamp: new Date(),
      changedBy: 'admin', // TODO: Get from auth context
    });
  }
}
```

### 3.6 Tag Management System

#### Tag Manager Component
```typescript
// components/questions/tag-manager.tsx
export function TagManager() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [newTag, setNewTag] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Tag['category']>('custom');

  const createTag = async () => {
    const tag = {
      name: newTag,
      category: selectedCategory,
      usageCount: 0,
      createdAt: new Date(),
      color: generateRandomColor(),
    };
    
    await fetch('/api/tags', {
      method: 'POST',
      body: JSON.stringify(tag),
    });
    
    setTags([...tags, tag]);
    setNewTag('');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tag Management</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="New tag name"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
            />
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="grammar">Grammar</SelectItem>
                <SelectItem value="topic">Topic</SelectItem>
                <SelectItem value="difficulty">Difficulty</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={createTag}>Add Tag</Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Badge
                key={tag.id}
                style={{ backgroundColor: tag.color }}
                className="px-3 py-1"
              >
                {tag.name}
                <span className="ml-2 text-xs">({tag.usageCount})</span>
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## 4. API Routes Implementation

### 4.1 Questions API
```typescript
// app/api/questions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { QuestionService } from '@/lib/services/question-service';

const questionService = new QuestionService();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const filters = {
      mode: searchParams.get('mode'),
      status: searchParams.get('status'),
      difficultyLevel: searchParams.get('level'),
      limit: parseInt(searchParams.get('limit') || '50'),
    };
    
    const questions = await questionService.getQuestions(filters);
    return NextResponse.json(questions);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    const id = await questionService.createQuestion(data);
    return NextResponse.json({ id, success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

### 4.2 Bulk Import API
```typescript
// app/api/questions/bulk/route.ts
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    let questions: Question[] = [];
    
    if (file.name.endsWith('.xlsx')) {
      questions = await parseExcel(file);
    } else if (file.name.endsWith('.json')) {
      questions = await parseJSON(file);
    } else if (file.name.endsWith('.csv')) {
      questions = await parseCSV(file);
    }
    
    const result = await questionService.bulkImport(questions);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

---

## 5. Testing Requirements

### 5.1 Unit Tests
```typescript
// __tests__/services/question-service.test.ts
describe('QuestionService', () => {
  it('should create exam question with correct ID format', async () => {
    const question = {
      mode: 'exam',
      testNumber: 1,
      difficultyLevel: 2,
      questionType: 'grammar',
      // ... other fields
    };
    
    const id = await questionService.createQuestion(question);
    expect(id).toMatch(/^EXAM_T1_L2_GRAM_Q\d+$/);
  });

  it('should validate question data before saving', async () => {
    const invalidQuestion = {
      mode: 'exam',
      // missing required fields
    };
    
    await expect(questionService.createQuestion(invalidQuestion))
      .rejects.toThrow('Validation error');
  });
});
```

### 5.2 Integration Tests
```typescript
// __tests__/api/questions.test.ts
describe('Questions API', () => {
  it('should return filtered questions', async () => {
    const response = await fetch('/api/questions?mode=exam&status=published');
    const data = await response.json();
    
    expect(response.status).toBe(200);
    expect(data).toBeInstanceOf(Array);
    expect(data.every(q => q.mode === 'exam')).toBe(true);
  });
});
```

---

## 6. Development Tasks Checklist

### Week 1: Core CRUD Implementation

#### Day 1-2: Data Layer
- [ ] Enhance TypeScript types for questions
- [ ] Implement QuestionService class
- [ ] Create Firebase query builders
- [ ] Setup API routes for questions

#### Day 3-4: Question List Page
- [ ] Install and configure TanStack Table
- [ ] Build question data table component
- [ ] Implement filtering and sorting
- [ ] Add pagination
- [ ] Create bulk action handlers

#### Day 5: Question Form
- [ ] Setup React Hook Form with Zod validation
- [ ] Create question form component
- [ ] Implement create/edit pages
- [ ] Add form validation
- [ ] Connect to Firebase

### Week 2: Advanced Features

#### Day 6-7: Bulk Upload
- [ ] Implement file upload component
- [ ] Create Excel/JSON/CSV parsers
- [ ] Build preview and validation UI
- [ ] Add bulk import API endpoint
- [ ] Handle error reporting

#### Day 8-9: Review Workflow
- [ ] Create status management system
- [ ] Build review actions component
- [ ] Implement approval flow
- [ ] Add comment system
- [ ] Create notification triggers

#### Day 10: Polish & Testing
- [ ] Tag management system
- [ ] Question history tracking
- [ ] Write unit tests
- [ ] Integration testing
- [ ] Performance optimization
- [ ] Documentation

---

## 7. Acceptance Criteria

### Functional Requirements
1. **Question CRUD**
   - ✓ Create new questions with validation
   - ✓ Edit existing questions with version tracking
   - ✓ Delete questions (soft delete)
   - ✓ List questions with pagination

2. **Filtering & Search**
   - ✓ Filter by mode, status, level, type
   - ✓ Full-text search in questions
   - ✓ Tag-based filtering
   - ✓ Date range filtering

3. **Bulk Operations**
   - ✓ Select multiple questions
   - ✓ Bulk status change
   - ✓ Bulk delete
   - ✓ Export selected questions

4. **Review Workflow**
   - ✓ Draft → Review → Approved → Published flow
   - ✓ Comments on status changes
   - ✓ Rejection with reasons
   - ✓ Approval requirements

5. **Import/Export**
   - ✓ Excel file import
   - ✓ JSON import/export
   - ✓ CSV import
   - ✓ Validation and error reporting

### Performance Requirements
- Page load time < 2 seconds
- Table sorting/filtering < 500ms
- Bulk import of 100 questions < 10 seconds
- Search response time < 1 second

### Quality Standards
- 90% code coverage for critical paths
- No TypeScript errors
- Responsive design on all screen sizes
- Accessibility compliance (WCAG 2.1 AA)

---

## 8. Deliverables

### Code Deliverables
- Complete Question Management module
- API endpoints with documentation
- Unit and integration tests
- Migration scripts if needed

### Documentation
- API documentation
- User guide for question management
- Bulk upload template files
- Review workflow diagram

### Demo Requirements
- Live demonstration of all CRUD operations
- Bulk upload of 50+ questions
- Complete review workflow cycle
- Performance metrics dashboard

---

## 9. Risk Mitigation

| Risk | Impact | Mitigation Strategy |
|------|--------|-------------------|
| Large file upload timeout | High | Implement chunked upload |
| Complex filtering performance | Medium | Add database indexes |
| Data validation errors | High | Client + server validation |
| Concurrent editing conflicts | Medium | Implement optimistic locking |

---

## 10. Success Metrics

- **Efficiency**: 70% reduction in question creation time
- **Quality**: < 5% validation errors on bulk import
- **Usability**: Complete CRUD operation in < 5 clicks
- **Performance**: All operations < 2 second response time
- **Reliability**: 99.9% uptime for question management

---

This completes the Phase 2 Content Management development request. The foundation from Phase 1 is ready, and this phase will build the core functionality for managing questions efficiently. Please proceed with implementation following the detailed specifications and report progress daily.