# 📋 Phase 3: GPT Integration - Detailed Development Request

## 1. Project Overview

### Objective
Integrate the fine-tuned GPT-4 model into the Admin Dashboard to enable AI-powered question generation with validation, bulk generation capabilities, and cost tracking.

### Current Status
- ✅ Phase 1: Infrastructure and layout complete
- ✅ Phase 2: CRUD system implemented
- ✅ Fine-tuned GPT model ready: `ft:gpt-4.1-2025-04-14:personal:egg-toeic-gen-v1:CIteboiT`
- ✅ Python script for question generation tested

### Phase 3 Deliverables
- GPT API integration in Next.js
- Prompt template management system
- Interactive question generation studio
- Real-time generation preview
- Bulk generation with progress tracking
- Cost monitoring and reporting
- Automatic validation and formatting

### Timeline
- **Duration**: 10 working days
- **Start Date**: February 5, 2024
- **End Date**: February 16, 2024

---

## 2. Technical Requirements

### 2.1 Dependencies Installation

```bash
# OpenAI SDK for Node.js
npm install openai

# Additional UI components
npx shadcn-ui@latest add progress
npx shadcn-ui@latest add slider
npx shadcn-ui@latest add accordion
npx shadcn-ui@latest add code-block

# Editor and syntax highlighting
npm install @monaco-editor/react
npm install monaco-editor

# Cost calculation
npm install decimal.js
```

### 2.2 Environment Variables

```env
# Add to .env.local
OPENAI_API_KEY=sk-...
OPENAI_MODEL_ID=ft:gpt-4.1-2025-04-14:personal:egg-toeic-gen-v1:CIteboiT
OPENAI_ORG_ID=org-...

# Rate limiting
OPENAI_MAX_REQUESTS_PER_MINUTE=20
OPENAI_MAX_TOKENS_PER_REQUEST=2000

# Cost tracking
OPENAI_COST_PER_1K_TOKENS_INPUT=0.03
OPENAI_COST_PER_1K_TOKENS_OUTPUT=0.06
```

---

## 3. Data Models

### 3.1 Question Generation Types

```typescript
// types/generation.ts
export interface GeneratedQuestion {
  id: string;
  questionNumber: number;
  questionType: 'grammar' | 'vocabulary';
  questionCategory: string;
  questionText: string;
  options: [string, string, string, string];
  correctAnswerIndex: 0 | 1 | 2 | 3;
  difficultyLevel: 1 | 2 | 3;
  explanation: string;
  grammarPoint: string;
  tags: string[];
}

export interface GenerationRequest {
  mode: 'exam' | 'practice';
  quantity: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary' | 'mixed';
  testNumber?: number;  // For exam mode
  date?: string;        // For practice mode
  specificTopics?: string[];
  avoidTopics?: string[];
  customInstructions?: string;
}

export interface GenerationResponse {
  questions: GeneratedQuestion[];
  metadata: {
    generationId: string;
    timestamp: Date;
    model: string;
    promptTemplate: string;
    tokensUsed: number;
    estimatedCost: number;
    generationTime: number;
  };
  validation: {
    passed: boolean;
    errors: ValidationError[];
  };
}

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  category: 'exam' | 'practice' | 'custom';
  template: string;
  variables: TemplateVariable[];
  examples: GeneratedQuestion[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
  successRate: number;
  usageCount: number;
}
```

---

## 4. Feature Implementation

### 4.1 GPT Service Layer

```typescript
// lib/services/gpt-service.ts
export class GPTService {
  private openai: OpenAI;
  private modelId: string;
  
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      organization: process.env.OPENAI_ORG_ID,
    });
    this.modelId = process.env.OPENAI_MODEL_ID!;
  }

  async generateQuestions(request: GenerationRequest): Promise<GenerationResponse> {
    const prompt = this.buildPrompt(request);
    const startTime = Date.now();
    
    try {
      const completion = await this.openai.chat.completions.create({
        model: this.modelId,
        messages: [
          {
            role: "system",
            content: "You are an expert TOEIC test question creator. Generate high-quality TOEIC Part 5 questions with proper grammar points, difficulty levels, and detailed explanations."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: request.quantity * 400, // ~400 tokens per question
        temperature: 0.7,
      });

      const content = completion.choices[0].message.content;
      const questions = this.parseQuestions(content);
      const validation = await this.validateQuestions(questions);
      
      return {
        questions,
        metadata: {
          generationId: crypto.randomUUID(),
          timestamp: new Date(),
          model: this.modelId,
          promptTemplate: request.templateId || 'default',
          tokensUsed: completion.usage?.total_tokens || 0,
          estimatedCost: this.calculateCost(completion.usage),
          generationTime: Date.now() - startTime,
        },
        validation,
      };
    } catch (error) {
      throw new Error(`Generation failed: ${error.message}`);
    }
  }

  private buildPrompt(request: GenerationRequest): string {
    const basePrompt = `Create ${request.quantity} level ${request.difficultyLevel} ${request.questionType} questions.`;
    
    // Add ID generation rules based on mode
    const idFormat = request.mode === 'exam' 
      ? `L${request.difficultyLevel}_${request.questionType.toUpperCase().slice(0,4)}_T${request.testNumber}_Q`
      : `PRAC_${request.date?.replace(/-/g, '_')}_Q`;
    
    return `${basePrompt}
      
Each question should have:
- IDs starting from ${idFormat}1 to ${idFormat}${request.quantity}
- questionNumbers from 1 to ${request.quantity}
- Different ${request.questionType} topics for variety
- Difficulty level ${request.difficultyLevel}
${request.customInstructions || ''}

Return as a JSON array containing all ${request.quantity} questions.`;
  }

  private parseQuestions(content: string): GeneratedQuestion[] {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      throw new Error('Failed to parse generated questions');
    }
  }

  private async validateQuestions(questions: GeneratedQuestion[]): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    
    questions.forEach((q, index) => {
      // Validate required fields
      if (!q.questionText) errors.push({ index, field: 'questionText', message: 'Missing question text' });
      if (!q.options || q.options.length !== 4) errors.push({ index, field: 'options', message: 'Must have exactly 4 options' });
      if (q.correctAnswerIndex === undefined || q.correctAnswerIndex < 0 || q.correctAnswerIndex > 3) {
        errors.push({ index, field: 'correctAnswerIndex', message: 'Invalid correct answer index' });
      }
      // Add more validations...
    });
    
    return {
      passed: errors.length === 0,
      errors,
    };
  }

  private calculateCost(usage?: { prompt_tokens: number; completion_tokens: number }): number {
    if (!usage) return 0;
    const inputCost = (usage.prompt_tokens / 1000) * 0.03;
    const outputCost = (usage.completion_tokens / 1000) * 0.06;
    return Math.round((inputCost + outputCost) * 100) / 100;
  }
}
```

### 4.2 Generation Studio UI

```typescript
// app/dashboard/generate/page.tsx
'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PromptEditor } from '@/components/generation/prompt-editor';
import { GenerationPreview } from '@/components/generation/generation-preview';
import { CostTracker } from '@/components/generation/cost-tracker';

export default function GenerateQuestionsPage() {
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([]);
  const [currentCost, setCurrentCost] = useState(0);
  
  const handleGenerate = async (request: GenerationRequest) => {
    setGenerating(true);
    
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      
      if (!response.ok) throw new Error('Generation failed');
      
      const data = await response.json();
      setGeneratedQuestions(data.questions);
      setCurrentCost(prev => prev + data.metadata.estimatedCost);
      
    } catch (error) {
      toast.error('Failed to generate questions');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Panel - Configuration */}
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Generation Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <GenerationForm onSubmit={handleGenerate} />
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Prompt Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <TemplateSelector onSelect={setSelectedTemplate} />
          </CardContent>
        </Card>
      </div>
      
      {/* Right Panel - Results */}
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Generated Questions</CardTitle>
          </CardHeader>
          <CardContent>
            <GenerationPreview 
              questions={generatedQuestions}
              loading={generating}
            />
          </CardContent>
        </Card>
        
        <CostTracker currentSession={currentCost} />
      </div>
    </div>
  );
}
```

### 4.3 Prompt Template Manager

```typescript
// components/generation/template-manager.tsx
export function TemplateManager() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  
  return (
    <div className="space-y-6">
      {/* Template List */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Templates</CardTitle>
          <Button onClick={() => setEditingTemplate(createNewTemplate())}>
            <Plus className="mr-2 h-4 w-4" />
            New Template
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {templates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onEdit={() => setEditingTemplate(template)}
                onDelete={() => handleDeleteTemplate(template.id)}
                onDuplicate={() => handleDuplicateTemplate(template)}
              />
            ))}
          </div>
        </CardContent>
      </Card>
      
      {/* Template Editor */}
      {editingTemplate && (
        <TemplateEditor
          template={editingTemplate}
          onSave={handleSaveTemplate}
          onCancel={() => setEditingTemplate(null)}
        />
      )}
    </div>
  );
}
```

### 4.4 Bulk Generation Component

```typescript
// components/generation/bulk-generator.tsx
export function BulkGenerator() {
  const [progress, setProgress] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [results, setResults] = useState<GenerationResult[]>([]);
  
  const handleBulkGenerate = async (config: BulkGenerationConfig) => {
    setGenerating(true);
    setProgress(0);
    
    const totalBatches = Math.ceil(config.totalQuestions / config.batchSize);
    const results: GenerationResult[] = [];
    
    for (let i = 0; i < totalBatches; i++) {
      try {
        const response = await generateBatch({
          ...config,
          batchNumber: i + 1,
          quantity: Math.min(config.batchSize, config.totalQuestions - (i * config.batchSize)),
        });
        
        results.push(response);
        setProgress(((i + 1) / totalBatches) * 100);
        
        // Rate limiting delay
        if (i < totalBatches - 1) {
          await delay(3000); // 3 second delay between batches
        }
      } catch (error) {
        console.error(`Batch ${i + 1} failed:`, error);
      }
    }
    
    setResults(results);
    setGenerating(false);
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bulk Generation</CardTitle>
        <CardDescription>Generate multiple questions in batches</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <BulkGenerationForm onSubmit={handleBulkGenerate} disabled={generating} />
        
        {generating && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-muted-foreground">
              Generating... {Math.round(progress)}% complete
            </p>
          </div>
        )}
        
        {results.length > 0 && (
          <BulkResults results={results} />
        )}
      </CardContent>
    </Card>
  );
}
```

### 4.5 Cost Tracking Dashboard

```typescript
// components/generation/cost-dashboard.tsx
export function CostDashboard() {
  const [timeRange, setTimeRange] = useState<'day' | 'week' | 'month'>('month');
  const [costData, setCostData] = useState<CostMetrics | null>(null);
  
  useEffect(() => {
    fetchCostData(timeRange).then(setCostData);
  }, [timeRange]);
  
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Current Session
          </CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${costData?.currentSession || 0}</div>
          <p className="text-xs text-muted-foreground">
            {costData?.questionsGenerated || 0} questions generated
          </p>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Today's Cost
          </CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${costData?.dailyCost || 0}</div>
          <p className="text-xs text-muted-foreground">
            {costData?.dailyTokens || 0} tokens used
          </p>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Monthly Cost
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${costData?.monthlyCost || 0}</div>
          <p className="text-xs text-muted-foreground">
            Budget: $50
          </p>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Success Rate
          </CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{costData?.successRate || 0}%</div>
          <p className="text-xs text-muted-foreground">
            {costData?.approvedQuestions || 0} approved
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 4.6 API Routes

```typescript
// app/api/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { GPTService } from '@/lib/services/gpt-service';
import { QuestionService } from '@/lib/services/question-service';

const gptService = new GPTService();
const questionService = new QuestionService();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Rate limiting check
    const canProceed = await checkRateLimit(request);
    if (!canProceed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429 }
      );
    }
    
    // Generate questions
    const response = await gptService.generateQuestions(body);
    
    // Save generation history
    await saveGenerationHistory(response);
    
    // Update cost tracking
    await updateCostTracking(response.metadata);
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error('Generation error:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

// Save to Firebase endpoint
export async function PUT(request: NextRequest) {
  try {
    const { questions, mode, testNumber, date } = await request.json();
    
    // Process each question
    const processedQuestions = questions.map((q: GeneratedQuestion) => {
      // Add mode-specific fields
      if (mode === 'exam') {
        return {
          ...q,
          mode: 'exam',
          testNumber,
          id: q.id || `EXAM_T${testNumber}_L${q.difficultyLevel}_${q.questionType.toUpperCase().slice(0,4)}_Q${q.questionNumber}`,
          status: 'draft',
          createdAt: new Date(),
          createdBy: 'GPT',
        };
      } else {
        return {
          ...q,
          mode: 'practice',
          date,
          id: q.id || `PRAC_${date.replace(/-/g, '_')}_Q${q.questionNumber}`,
          status: 'draft',
          createdAt: new Date(),
          createdBy: 'GPT',
        };
      }
    });
    
    // Bulk save to Firebase
    const results = await questionService.bulkCreate(processedQuestions);
    
    // Generate metadata
    const metadata = await generateMetadata(processedQuestions, mode);
    
    return NextResponse.json({ 
      success: true, 
      saved: results.success,
      failed: results.failed,
      metadata 
    });
    
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

---

## 5. Integration Flow

### 5.1 Complete Generation Process

```
1. Configure Generation
   ├── Select mode (exam/practice)
   ├── Choose difficulty & type
   ├── Set quantity
   └── Apply template (optional)

2. Generate with GPT
   ├── Build prompt
   ├── Call OpenAI API
   ├── Parse response
   └── Validate format

3. Review & Edit
   ├── Preview questions
   ├── Manual adjustments
   ├── Validation check
   └── Approve/Reject

4. Save to Firebase
   ├── Add metadata fields
   ├── Generate proper IDs
   ├── Create in Firestore
   └── Update metadata collections

5. Track Costs
   ├── Log token usage
   ├── Calculate costs
   ├── Update dashboard
   └── Check budget limits
```

---

## 6. Development Tasks Checklist

### Week 1: Core Integration

#### Day 1-2: API Setup
- [ ] Install OpenAI SDK
- [ ] Configure environment variables
- [ ] Create GPT service class
- [ ] Implement prompt building logic
- [ ] Setup API routes

#### Day 3-4: Generation Studio
- [ ] Build generation form UI
- [ ] Create preview component
- [ ] Implement real-time generation
- [ ] Add validation display
- [ ] Create save workflow

#### Day 5: Template System
- [ ] Design template schema
- [ ] Build template editor
- [ ] Create template selector
- [ ] Implement variable substitution
- [ ] Add template versioning

### Week 2: Advanced Features

#### Day 6-7: Bulk Generation
- [ ] Create batch processing logic
- [ ] Build progress tracking UI
- [ ] Implement rate limiting
- [ ] Add error recovery
- [ ] Create results summary

#### Day 8-9: Cost Management
- [ ] Build cost calculation service
- [ ] Create cost dashboard
- [ ] Implement budget alerts
- [ ] Add usage history
- [ ] Create reports

#### Day 10: Testing & Polish
- [ ] Integration testing
- [ ] Error handling
- [ ] Performance optimization
- [ ] Documentation
- [ ] User guide

---

## 7. Acceptance Criteria

### Functional Requirements

1. **Generation Capability**
   - ✓ Generate 1-50 questions per request
   - ✓ Support all difficulty levels (1-3)
   - ✓ Support grammar and vocabulary types
   - ✓ Custom prompt modifications

2. **Validation**
   - ✓ Automatic format validation
   - ✓ Duplicate detection
   - ✓ Grammar/spelling check
   - ✓ Option uniqueness verification

3. **Template Management**
   - ✓ Create/Edit/Delete templates
   - ✓ Version control
   - ✓ Success rate tracking
   - ✓ Template sharing

4. **Cost Control**
   - ✓ Real-time cost calculation
   - ✓ Budget limits enforcement
   - ✓ Usage history tracking
   - ✓ Cost per question metrics

5. **Integration**
   - ✓ Seamless Firebase saving
   - ✓ Metadata auto-generation
   - ✓ ID formatting rules
   - ✓ Status workflow integration

### Performance Requirements

- Generation response time < 5 seconds (5 questions)
- Bulk generation: 100 questions < 2 minutes
- Template loading < 500ms
- Cost calculation instant (<100ms)

### Quality Standards

- 95% successful generation rate
- <5% validation errors
- 100% proper ID formatting
- Zero duplicate questions in same batch

---

## 8. Security & Rate Limiting

### API Key Management
```typescript
// Secure API key handling
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) throw new Error('OpenAI API key not configured');

// Never expose in client-side code
```

### Rate Limiting Implementation
```typescript
const rateLimiter = {
  maxRequestsPerMinute: 20,
  maxTokensPerDay: 100000,
  maxCostPerDay: 50,
};
```

---

## 9. Cost Estimation

### Expected Usage
```
Daily Generation:
- Questions: 100-200
- Tokens: ~40,000-80,000
- Cost: $2-4

Monthly Projection:
- Questions: 3,000-6,000
- Tokens: ~1.2M-2.4M
- Cost: $60-120
```

### Cost Optimization
- Cache common prompts
- Batch similar requests
- Use template system effectively
- Monitor and adjust temperature settings

---

## 10. Success Metrics

- **Efficiency**: 90% reduction in manual question creation time
- **Quality**: >70% of generated questions approved without edits
- **Cost**: <$0.02 per question generated
- **Reliability**: <1% API failure rate
- **Speed**: Average generation time <3 seconds per question

---

This completes the Phase 3 GPT Integration development request. The system will seamlessly integrate with the existing CRUD system from Phase 2 and prepare for the deployment features in Phase 4.