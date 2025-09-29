# 📋 TOEIC Egg Admin Dashboard Development Plan

## 1. Project Overview

### Purpose
Build an in-house Admin Dashboard for content management and operation of Flutter TOEIC learning app

### Available Resources
- ✅ Flutter App (MVP completed - local data storage)
- ✅ GPT Fine-tuned question generation model
- ✅ Firebase project setup completed

### Core Objectives
- Build automated pipeline for question generation → review → deployment
- Real-time user statistics monitoring
- Efficient content management system

---

## 2. Firebase Data Structure

### Collection Structure
```javascript
/examQuestions        // Exam mode questions
  /{questionId}       // Format: EXAM_T1_L2_GRAM_Q1
    
/practiceQuestions    // Practice mode questions (Daily)
  /{questionId}       // Format: PRAC_2024_01_15_Q1
    
/examSets            // Exam metadata
  /test_{number}
    
/dailySets           // Daily metadata
  /2024-01-15        // Document by date
```

### Data Separation Principles
- Complete separation between exam and practice mode questions (no duplicates)
- Efficient group management through metadata
- Indexing for filtering by tags, levels, and types

---

## 3. Admin Dashboard Tech Stack

### Core Technologies
```json
{
  "framework": "Next.js 14 (App Router)",
  "language": "TypeScript",
  "styling": "Tailwind CSS + Shadcn/ui",
  "deployment": "Vercel",
  "database": "Firebase Firestore",
  "api": "OpenAI API (GPT-4)"
}
```

### Main Libraries
- **UI Components**: Shadcn/ui
- **Charts**: Tremor / Recharts
- **Forms**: React Hook Form + Zod
- **State**: Zustand / TanStack Query
- **Editor**: Monaco Editor (prompt editing)
- **Tables**: TanStack Table

---

## 4. Core Feature Specifications

### 4.1 GPT Question Generation Studio
```typescript
interface GenerationFeatures {
  promptTemplates: {
    create: () => void;      // Create template
    edit: () => void;        // Edit template
    version: () => void;     // Version control
  };
  generation: {
    single: () => Question;           // Single generation
    bulk: (count: number) => Question[]; // Bulk generation
    preview: () => void;              // Preview
  };
  validation: {
    format: () => boolean;    // Format validation
    quality: () => number;    // Quality score
  };
}
```

### 4.2 Question Review System
```typescript
interface ReviewWorkflow {
  states: 'draft' | 'in_review' | 'approved' | 'published';
  actions: {
    submitForReview: () => void;
    approve: () => void;
    reject: (reason: string) => void;
    requestChanges: (comments: string[]) => void;
  };
  bulkOperations: {
    approveMultiple: (ids: string[]) => void;
    moveToTest: (testNumber: number) => void;
  };
}
```

### 4.3 Deployment Management
```typescript
interface DeploymentSystem {
  exam: {
    createTest: (questions: Question[]) => void;
    updateMetadata: () => void;
    activate: (testNumber: number) => void;
  };
  daily: {
    scheduleDaily: (date: string, questions: Question[]) => void;
    autoGenerate: () => void;  // Auto-generate 30 days
    preview: (date: string) => DailySet;
  };
  validation: {
    checkDuplicates: () => boolean;
    verifyBalance: () => BalanceReport; // Level/type balance
  };
}
```

### 4.4 Analytics Dashboard
```typescript
interface Analytics {
  realtime: {
    activeUsers: number;
    currentSessions: Session[];
    questionsInProgress: Question[];
  };
  metrics: {
    dailyActiveUsers: ChartData;
    completionRate: number;
    avgTimePerQuestion: number;
    difficultyAnalysis: DifficultyReport;
  };
  questionStats: {
    correctRate: number;
    skipRate: number;
    avgTime: number;
    reportCount: number;
  };
}
```

---

## 5. Development Roadmap

### Phase 1: Foundation (Week 1)
**Goal**: Basic infrastructure setup

- [ ] Next.js project initial setup
- [ ] Tailwind CSS + Shadcn/ui configuration
- [ ] Firebase Admin SDK integration
- [ ] Basic layout (sidebar, header)
- [ ] Environment variables setup (dev/prod)

### Phase 2: Content Management (Week 2-3)
**Goal**: Question CRUD and review system

- [ ] Question list page (table, filter, search)
- [ ] Question detail/edit page
- [ ] Bulk upload (Excel/JSON)
- [ ] Review workflow
- [ ] Question history tracking
- [ ] Tag management system

### Phase 3: GPT Integration (Week 3-4)
**Goal**: AI question generation system

- [ ] GPT API integration
- [ ] Prompt template management
- [ ] Question generation Studio UI
- [ ] Generated question validation
- [ ] Bulk generation feature
- [ ] Cost tracking/reporting

### Phase 4: Deployment System (Week 4-5)
**Goal**: Automated deployment pipeline

- [ ] Daily question scheduler
- [ ] Exam set composition tool
- [ ] Automatic metadata generation
- [ ] Deployment preview
- [ ] Rollback feature
- [ ] Duplicate checking

### Phase 5: Analytics & Monitoring (Week 5-6)
**Goal**: Real-time monitoring and analysis

- [ ] Main dashboard
- [ ] Real-time user tracking
- [ ] Per-question statistics
- [ ] Trend analysis
- [ ] Error monitoring
- [ ] Report generation (PDF/Excel)

### Phase 6: Optimization (Week 6-7)
**Goal**: Performance optimization and automation

- [ ] Caching strategy implementation
- [ ] API Rate Limiting
- [ ] Automatic backup system
- [ ] Notification system
- [ ] A/B testing tools
- [ ] Documentation

---

## 6. Project Structure

```
toeic-admin/
├── app/
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── page.tsx              # Main dashboard
│   │   ├── questions/            # Question management
│   │   │   ├── page.tsx         # List
│   │   │   ├── [id]/           # Detail/Edit
│   │   │   └── new/            # New question
│   │   ├── generate/            # GPT Studio
│   │   │   ├── page.tsx
│   │   │   └── templates/
│   │   ├── deploy/              # Deployment management
│   │   │   ├── exam/
│   │   │   └── daily/
│   │   └── analytics/           # Statistics
│   └── api/
│       ├── gpt/                 # GPT API
│       ├── firebase/            # Firebase operations
│       └── analytics/           # Analytics API
├── components/
│   ├── ui/                      # Shadcn components
│   ├── dashboard/               # Dashboard components
│   └── questions/               # Question-related components
├── lib/
│   ├── firebase/
│   │   ├── admin.ts
│   │   └── queries.ts
│   ├── openai/
│   │   └── client.ts
│   └── utils/
└── types/
    ├── question.ts
    ├── metadata.ts
    └── analytics.ts
```

---

## 7. Main Screen Design

### 7.1 Main Dashboard
- **Today's Stats**: Key metrics cards
- **Question Performance**: Correct rate charts by question
- **User Activity**: Activity graph by time
- **Recent Actions**: Recent action logs
- **Upcoming Dailies**: Scheduled daily questions

### 7.2 GPT Studio
- **Left Panel**: Prompt editor (Monaco)
- **Right Panel**: Real-time generation results
- **Bottom Panel**: Generation history and costs
- **Top Panel**: Template selection and parameters

### 7.3 Deployment Center
- **Calendar View**: Daily question schedule
- **Drag & Drop**: Question arrangement
- **Preview**: App appearance preview
- **Bulk Actions**: Generate 30 days at once

---

## 8. Security and Permissions

### Access Control Strategy
```typescript
// Simple authentication for in-house use
const accessControl = {
  // Basic password protection or IP whitelist
  middleware: async (req: Request) => {
    const token = req.headers.get('authorization');
    return validateInternalAccess(token);
  }
}
```

### Environment Variables
```env
# .env.local
FIREBASE_ADMIN_KEY=
OPENAI_API_KEY=
VERCEL_URL=
INTERNAL_ACCESS_TOKEN=
```

---

## 9. Deployment Strategy

### Vercel Configuration
- **Production**: Auto-deploy from main branch
- **Preview**: Preview environment per PR
- **Environment Variables**: Managed in Vercel dashboard
- **Domain**: admin.toeic-egg.com

### CI/CD Pipeline
```yaml
# GitHub Actions
- Type checking (TypeScript)
- Linting (ESLint)
- Build test
- Vercel deployment
```

---

## 10. Key Performance Indicators (KPIs)

### Operational Efficiency
- Question generation time: 80% reduction vs manual
- Deployment time: Within 5 minutes
- Error rate: < 1%

### Content Quality
- GPT-generated question approval rate: > 70%
- Question correct rate: 40-60% (optimal difficulty)
- User reports: < 5%

### System Stability
- Uptime: 99.9%
- API response time: < 200ms
- Concurrent users: Support 10 users

---

## 11. Risk Management

| Risk | Impact | Mitigation Strategy |
|------|--------|-------------------|
| GPT API cost overrun | High | Rate limiting, daily quota |
| Incorrect question deployment | High | Review stage, rollback feature |
| Firebase quota exceeded | Medium | Caching, read optimization |
| Unauthorized access | High | IP whitelist, access token |

---

## 12. Expected Timeline

```mermaid
gantt
    title Admin Dashboard Development Schedule
    dateFormat  YYYY-MM-DD
    section Phase 1
    Foundation          :2024-01-15, 7d
    section Phase 2
    Content CRUD        :7d
    Review System       :7d
    section Phase 3
    GPT Integration     :10d
    section Phase 4
    Deployment          :10d
    section Phase 5
    Analytics           :10d
    section Phase 6
    Optimization        :7d
```

**Total Development Period**: 7 weeks
**MVP Launch**: Week 3 (Basic CRUD + GPT)
**Full Launch**: Week 7

---
