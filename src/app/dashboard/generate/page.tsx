'use client';

import { useState } from 'react';
import { GenerationForm } from '@/components/generation/generation-form';
import { QuestionEditor } from '@/components/generation/question-editor';
import { AutoEditResults } from '@/components/generation/auto-edit-results';
import { Part6PassageEditor } from '@/components/generation/part6-passage-editor';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Sparkles, CheckCircle2, XCircle, AlertCircle, Clock, Download, Shield, Star, Edit3, Bot, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { AutoEditorService, BatchAutoEditResult, AutoEditResult } from '@/lib/services/auto-editor-service';

export default function GeneratePage() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [generationData, setGenerationData] = useState<any>(null);
  const [generationProgress, setGenerationProgress] = useState<{
    phase: 'generation' | 'validation';
    completed: number;
    total: number;
    currentBatch: string;
    validationProgress?: {
      completed: number;
      total: number;
      currentQuestion: string;
    };
  } | null>(null);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [editedQuestions, setEditedQuestions] = useState<Set<number>>(new Set());
  const [autoEditResults, setAutoEditResults] = useState<BatchAutoEditResult | null>(null);
  const [isAutoEditing, setIsAutoEditing] = useState(false);
  const [autoEditedQuestions, setAutoEditedQuestions] = useState<Set<number>>(new Set());

  // Part 6 states
  const [part6Mode, setPart6Mode] = useState<'template' | 'custom'>('template');
  const [selectedPart6Template, setSelectedPart6Template] = useState<'exam-16' | 'practice-4'>('exam-16');
  const [part6Config, setPart6Config] = useState({
    mode: 'exam' as 'exam' | 'practice',
    testNumber: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [isPart6Generating, setIsPart6Generating] = useState(false);
  const [part6GeneratedData, setPart6GeneratedData] = useState<any>(null);
  const [editingPart6PassageIndex, setEditingPart6PassageIndex] = useState<number | null>(null);
  const [editedPart6Passages, setEditedPart6Passages] = useState<Set<number>>(new Set());

  const handleGenerate = async (data: any) => {
    setIsGenerating(true);
    setShowResults(false);
    setGenerationProgress(null);

    try {
      // If using template mode, use batched generation
      if (data.template) {
        const template = data.template;

        // Prepare requests for batched generation
        const requests = data.requests.map((request: any, index: number) => ({
          mode: data.mode,
          quantity: request.quantity,
          difficultyLevel: request.difficultyLevel,
          questionType: request.questionType,
          date: data.date,
          testNumber: data.testNumber,
          startQuestionNumber: data.requests.slice(0, index).reduce((sum: number, req: any) => sum + req.quantity, 1)
        }));

        const response = await fetch('/api/generate', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests,
            templateId: template,
            randomizeOrder: true // Enable randomization for template generation
          })
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Generation failed');
        }

        const result = await response.json();

        // Debug logging to see what we're getting from the API
        console.log('API Response Debug:', {
          totalQuestions: result.data.questions.length,
          hasValidationResult: !!result.data.validationResult,
          questionsWithValidation: result.data.questions.filter((q: any) => q.validation).length,
          firstQuestionValidation: result.data.questions[0]?.validation,
          validationResultSummary: result.data.validationResult?.batchSummary
        });

        setGeneratedQuestions(result.data.questions);
        setValidationResult(result.data.validationResult);
        setGenerationData(data);
        setShowResults(true);

        // Automatically run auto-editing if validation results are available
        if (result.data.validationResult) {
          await runAutoEdit(result.data.questions, result.data.validationResult);
        }

        // Automatically download as JSON file
        downloadQuestionsAsJSON(result.data.questions, template);

        // Also download separate validation results file
        downloadValidationResults(result.data.validationResult, template);

        const validationSummary = result.data.validationResult;
        const passRate = Math.round((validationSummary.batchSummary.passedQuestions / validationSummary.batchSummary.totalQuestions) * 100);

        toast.success(`Successfully generated and validated ${result.data.questions.length} questions using ${template} template. Validation pass rate: ${passRate}%`);
      } else {
        // Custom generation mode
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Generation failed');
        }

        const result = await response.json();
        setGeneratedQuestions(result.data.questions);
        setGenerationData(data);
        setShowResults(true);

        toast.success(`Successfully generated ${result.data.questions.length} questions`);
      }
    } catch (error) {
      console.error('Generation error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to generate questions');
    } finally {
      setIsGenerating(false);
      setGenerationProgress(null);
    }
  };

  const saveQuestionsToFirebase = async (questions: any[], mode: string, date?: string, testNumber?: number, templateId?: string, difficultyLevel?: number) => {
    try {
      const response = await fetch('/api/generate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions,
          mode,
          date: date || new Date().toISOString().split('T')[0],
          testNumber,
          difficultyLevel,
          metadata: {
            generationId: `gen-${Date.now()}`,
            model: 'gpt-4',
            templateId
          }
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save questions');
      }

      const result = await response.json();
      console.log(`Saved ${result.data.saved} questions successfully`);
      return result;
    } catch (error) {
      console.error('Save error:', error);
      throw error;
    }
  };

  const downloadQuestionsAsJSON = (questions: any[], templateName?: string) => {
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = templateName
      ? `questions-${templateName}-${timestamp}.json`
      : `questions-${timestamp}.json`;

    // Check if questions already have validation data attached (from GPT service)
    const hasValidationData = questions.some(q => q.validation !== undefined);

    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        totalQuestions: questions.length,
        template: templateName,
        generationMode: generationData?.mode,
        hasValidation: hasValidationData || !!validationResult
      },
      validationSummary: validationResult ? {
        overallPassed: validationResult.overallPassed,
        passRate: Math.round((validationResult.batchSummary.passedQuestions / validationResult.batchSummary.totalQuestions) * 100),
        averageScore: validationResult.batchSummary.averageScore,
        commonIssues: validationResult.batchSummary.commonIssues
      } : null,
      questions: questions.map(q => {
        // Use validation data from question if available, otherwise try to match from validationResult
        if (q.validation) {
          return q; // Question already has validation data attached
        } else {
          const validation = validationResult?.questions.find((v: any) => v.questionId === q.id);
          return {
            ...q,
            validation: validation ? {
              passed: validation.passed,
              overallScore: validation.overallScore,
              criticalIssues: validation.criticalIssues,
              validationResult: validation.validationResult
            } : null
          };
        }
      })
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${questions.length} questions with validation data as ${filename}`);
  };

  const downloadValidationResults = (validationResult: any, templateName?: string) => {
    if (!validationResult) {
      toast.error('No validation results to download');
      return;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = templateName
      ? `validation-${templateName}-${timestamp}.json`
      : `validation-${timestamp}.json`;

    const validationExportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        template: templateName,
        generationMode: generationData?.mode,
        totalQuestions: validationResult.batchSummary.totalQuestions
      },
      batchSummary: validationResult.batchSummary,
      overallPassed: validationResult.overallPassed,
      detailedResults: validationResult.questions.map((q: any) => ({
        questionId: q.questionId,
        questionNumber: q.questionNumber,
        passed: q.passed,
        overallScore: q.overallScore,
        criticalIssues: q.criticalIssues,
        validationDetails: q.validationResult ? {
          duplicateOptions: q.validationResult.validation_results.duplicate_options,
          correctAnswerValidity: q.validationResult.validation_results.correct_answer_validity,
          explanationQuality: q.validationResult.validation_results.explanation_quality,
          difficultyAssessment: q.validationResult.validation_results.difficulty_assessment,
          overallQuality: q.validationResult.validation_results.overall_quality
        } : null
      }))
    };

    const dataStr = JSON.stringify(validationExportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded detailed validation results as ${filename}`);
  };

  const handleDownloadJSON = () => {
    if (generatedQuestions.length === 0) {
      toast.error('No questions to download');
      return;
    }
    downloadQuestionsAsJSON(generatedQuestions, generationData?.template);
  };

  const handleDownloadValidation = () => {
    if (!validationResult) {
      toast.error('No validation results to download');
      return;
    }
    downloadValidationResults(validationResult, generationData?.template);
  };

  const handleEditQuestion = (index: number) => {
    setEditingQuestionIndex(index);
  };

  const handleSaveEditedQuestion = (editedQuestion: any) => {
    if (editingQuestionIndex === null) return;

    const updatedQuestions = [...generatedQuestions];
    updatedQuestions[editingQuestionIndex] = {
      ...updatedQuestions[editingQuestionIndex],
      ...editedQuestion
    };

    setGeneratedQuestions(updatedQuestions);
    setEditedQuestions(prev => new Set([...prev, editingQuestionIndex]));
    setEditingQuestionIndex(null);
  };

  const handleCancelEdit = () => {
    setEditingQuestionIndex(null);
  };

  const runAutoEdit = async (questions: any[], validationResult: any) => {
    if (!validationResult?.questions) return;

    setIsAutoEditing(true);
    try {
      const autoEditorService = new AutoEditorService();

      const autoEditResult = await autoEditorService.autoEditQuestions(
        questions,
        validationResult.questions,
        {
          enableDuplicateOptionsFix: true,
          enableCorrectAnswerFix: true,
          enableDifficultyAdjustment: true,
          enableExplanationImprovement: true, // Enable explanation improvement
          minConfidenceThreshold: 50 // Lower threshold to see more auto-edits
        }
      );

      setAutoEditResults(autoEditResult);

      if (autoEditResult.editedQuestions > 0) {
        toast.info(`Auto-editing completed: ${autoEditResult.editedQuestions} questions were automatically improved`);
      }
    } catch (error) {
      console.error('Auto-editing failed:', error);
      toast.error('Auto-editing failed');
    } finally {
      setIsAutoEditing(false);
    }
  };

  const handleApplyAutoEdits = (results: AutoEditResult[]) => {
    if (results.length === 0) return;

    const updatedQuestions = [...generatedQuestions];
    const newAutoEditedQuestions = new Set(autoEditedQuestions);

    results.forEach(result => {
      const questionIndex = generatedQuestions.findIndex(q => q.id === result.questionId);
      if (questionIndex !== -1) {
        updatedQuestions[questionIndex] = result.editedQuestion;
        newAutoEditedQuestions.add(questionIndex);
      }
    });

    setGeneratedQuestions(updatedQuestions);
    setAutoEditedQuestions(newAutoEditedQuestions);
    setAutoEditResults(null); // Hide auto-edit results after applying

    toast.success(`Applied auto-edits to ${results.length} questions`);
  };

  const handlePreviewAutoEdit = (questionId: string, show: boolean) => {
    // This would update the question display to show/hide the auto-edited version
    // For now, we'll just log it
    console.log(`Preview auto-edit for question ${questionId}: ${show ? 'show' : 'hide'}`);
  };

  const handleSaveQuestions = async () => {
    if (!generationData) {
      toast.error('No generation data available');
      return;
    }

    if (generatedQuestions.length === 0) {
      toast.error('No questions to save');
      return;
    }

    try {
      console.log('Saving questions to Firebase:', {
        count: generatedQuestions.length,
        mode: generationData.mode,
        template: generationData.template,
        firstQuestion: generatedQuestions[0],
        editedCount: editedQuestions.size
      });

      const result = await saveQuestionsToFirebase(
        generatedQuestions,
        generationData.mode,
        generationData.date,
        generationData.testNumber,
        generationData.template,
        generationData.difficultyLevel
      );

      console.log('Save result:', result);
      const manualEditedText = editedQuestions.size > 0 ? ` (${editedQuestions.size} manually edited)` : '';
      const autoEditedText = autoEditedQuestions.size > 0 ? ` (${autoEditedQuestions.size} auto-edited)` : '';
      toast.success(`Successfully saved ${generatedQuestions.length} questions to database${manualEditedText}${autoEditedText}. Check the Questions dashboard to view them.`);

      // Don't clear questions immediately - let user verify they're saved
      // setGeneratedQuestions([]);
      // setShowResults(false);
      // setGenerationData(null);
      // setEditedQuestions(new Set());
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Failed to save questions');
    }
  };

  const handlePart6Generate = async () => {
    setIsPart6Generating(true);
    setPart6GeneratedData(null);

    try {
      const response = await fetch('/api/generate/part6', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: part6Config.mode,
          testNumber: part6Config.testNumber ? parseInt(part6Config.testNumber) : undefined,
          date: part6Config.date,
          template: selectedPart6Template
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Generation failed');
      }

      const result = await response.json();
      setPart6GeneratedData(result.data);

      // Show validation and post-processing results in toast
      const totalQuestions = result.data.passages.reduce((sum: number, p: any) => sum + p.questions.length, 0);
      let toastMessage = `Successfully generated ${result.data.passages.length} passages with ${totalQuestions} questions`;

      if (result.data.validationResult) {
        const passRate = Math.round((result.data.validationResult.batchSummary.passedQuestions / result.data.validationResult.batchSummary.totalQuestions) * 100);
        toastMessage += `. Validation: ${passRate}% pass rate`;
      }

      if (result.data.postProcessingResult) {
        toastMessage += `. Translated ${result.data.postProcessingResult.summary.translatedPassages} passages to Korean and generated ${result.data.postProcessingResult.summary.explanationsGenerated} explanations`;
      }

      toast.success(toastMessage);
    } catch (error) {
      console.error('Part 6 generation error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to generate Part 6 questions');
    } finally {
      setIsPart6Generating(false);
    }
  };

  const handleSavePart6Questions = async () => {
    if (!part6GeneratedData) {
      toast.error('No Part 6 data to save');
      return;
    }

    if (!part6GeneratedData.passages || part6GeneratedData.passages.length === 0) {
      toast.error('No passages to save');
      return;
    }

    try {
      console.log('Saving Part 6 passages to Firebase:', {
        passagesCount: part6GeneratedData.passages.length,
        mode: part6Config.mode,
        testNumber: part6Config.testNumber,
        date: part6Config.date
      });

      const response = await fetch('/api/generate/part6', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passages: part6GeneratedData.passages,
          mode: part6Config.mode,
          testNumber: part6Config.testNumber ? parseInt(part6Config.testNumber) : undefined,
          date: part6Config.date,
          metadata: part6GeneratedData.metadata
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save passages');
      }

      const result = await response.json();
      console.log('Save result:', result);

      const totalQuestions = part6GeneratedData.passages.reduce((sum: number, p: any) => sum + p.questions.length, 0);
      toast.success(`Successfully saved ${result.data.passages} passages with ${totalQuestions} questions to database. Check the Questions dashboard to view them.`);
    } catch (error) {
      console.error('Save Part 6 error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save Part 6 questions');
    }
  };

  const handleDownloadPart6JSON = () => {
    if (!part6GeneratedData) {
      toast.error('No Part 6 data to download');
      return;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const templateName = selectedPart6Template === 'exam-16' ? 'exam-16-questions' : 'practice-4-questions';
    const filename = `part6-${templateName}-${timestamp}.json`;

    const totalQuestions = part6GeneratedData.passages.reduce((sum: number, p: any) => sum + p.questions.length, 0);

    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        totalPassages: part6GeneratedData.passages.length,
        totalQuestions: totalQuestions,
        template: selectedPart6Template,
        mode: part6Config.mode,
        testNumber: part6Config.testNumber,
        date: part6Config.date,
        model: part6GeneratedData.metadata?.model,
        generatedAt: part6GeneratedData.metadata?.generatedAt,
        totalTokens: part6GeneratedData.metadata?.totalTokens,
        hasValidation: !!part6GeneratedData.validationResult,
        hasPostProcessing: !!part6GeneratedData.postProcessingResult,
        passagesTranslated: part6GeneratedData.postProcessingResult?.summary.translatedPassages || 0,
        explanationsGenerated: part6GeneratedData.postProcessingResult?.summary.explanationsGenerated || 0
      },
      validationSummary: part6GeneratedData.validationResult ? {
        overallPassed: part6GeneratedData.validationResult.overallPassed,
        passRate: Math.round((part6GeneratedData.validationResult.batchSummary.passedQuestions / part6GeneratedData.validationResult.batchSummary.totalQuestions) * 100),
        averageScore: part6GeneratedData.validationResult.batchSummary.averageScore,
        commonIssues: part6GeneratedData.validationResult.batchSummary.commonIssues
      } : null,
      postProcessingSummary: part6GeneratedData.postProcessingResult ? {
        totalPassages: part6GeneratedData.postProcessingResult.summary.totalPassages,
        totalQuestions: part6GeneratedData.postProcessingResult.summary.totalQuestions,
        translatedPassages: part6GeneratedData.postProcessingResult.summary.translatedPassages,
        explanationsGenerated: part6GeneratedData.postProcessingResult.summary.explanationsGenerated
      } : null,
      passages: part6GeneratedData.passages, // Now contains Korean translations and generated explanations
      rawContent: part6GeneratedData.rawContent,
      validationResult: part6GeneratedData.validationResult,
      postProcessingResult: part6GeneratedData.postProcessingResult
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded ${part6GeneratedData.passages.length} passages with ${totalQuestions} questions as ${filename}`);
  };

  const handleDownloadPart6Validation = () => {
    if (!part6GeneratedData || !part6GeneratedData.validationResult) {
      toast.error('No Part 6 validation results to download');
      return;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const templateName = selectedPart6Template === 'exam-16' ? 'exam-16-questions' : 'practice-4-questions';
    const filename = `part6-validation-${templateName}-${timestamp}.json`;

    const validationExportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        template: selectedPart6Template,
        mode: part6Config.mode,
        testNumber: part6Config.testNumber,
        date: part6Config.date,
        totalPassages: part6GeneratedData.validationResult.batchSummary.totalPassages,
        totalQuestions: part6GeneratedData.validationResult.batchSummary.totalQuestions
      },
      batchSummary: part6GeneratedData.validationResult.batchSummary,
      overallPassed: part6GeneratedData.validationResult.overallPassed,
      passageValidations: part6GeneratedData.validationResult.passages.map((passage: any) => ({
        passageId: passage.passageId,
        passageNumber: passage.passageNumber,
        overallPassed: passage.overallPassed,
        passageQuality: passage.passageQuality,
        questions: passage.questions.map((q: any) => ({
          questionId: q.questionId,
          questionNumber: q.questionNumber,
          passed: q.passed,
          overallScore: q.overallScore,
          criticalIssues: q.criticalIssues,
          validationDetails: q.validationResult ? {
            passageQuality: q.validationResult.validation_results.passage_quality,
            duplicateOptions: q.validationResult.validation_results.duplicate_options,
            correctAnswerValidity: q.validationResult.validation_results.correct_answer_validity,
            explanationQuality: q.validationResult.validation_results.explanation_quality,
            questionTypeAppropriate: q.validationResult.validation_results.question_type_appropriateness,
            overallQuality: q.validationResult.validation_results.overall_quality
          } : null
        }))
      }))
    };

    const dataStr = JSON.stringify(validationExportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded Part 6 validation results as ${filename}`);
  };

  const handleDownloadPart6RawJSON = () => {
    if (!part6GeneratedData || !part6GeneratedData.rawContent) {
      toast.error('No raw JSON data to download');
      return;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const templateName = selectedPart6Template === 'exam-16' ? 'exam-16-questions' : 'practice-4-questions';
    const filename = `part6-RAW-${templateName}-${timestamp}.json`;

    const rawData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        template: selectedPart6Template,
        mode: part6Config.mode,
        testNumber: part6Config.testNumber,
        date: part6Config.date,
        description: 'Raw GPT responses before parsing - useful for debugging'
      },
      rawContent: part6GeneratedData.rawContent
    };

    const dataStr = JSON.stringify(rawData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Downloaded raw JSON responses as ${filename}`);
  };

  const handleEditPart6Passage = (passageIndex: number) => {
    setEditingPart6PassageIndex(passageIndex);
  };

  const handleSavePart6EditedPassage = (editedPassage: any) => {
    if (editingPart6PassageIndex === null) return;

    const updatedData = { ...part6GeneratedData };
    updatedData.passages[editingPart6PassageIndex] = editedPassage;

    setPart6GeneratedData(updatedData);

    // Track edited passages
    setEditedPart6Passages(prev => new Set([...prev, editingPart6PassageIndex]));

    setEditingPart6PassageIndex(null);
  };

  const handleCancelPart6Edit = () => {
    setEditingPart6PassageIndex(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">GPT Studio</h1>
          <p className="text-gray-600">
            Generate TOEIC questions using AI
          </p>
        </div>
      </div>

      <Tabs defaultValue="part5" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="part5">Part 5</TabsTrigger>
          <TabsTrigger value="part6">Part 6</TabsTrigger>
        </TabsList>

        <TabsContent value="part5" className="space-y-6">
          <GenerationForm onGenerate={handleGenerate} isLoading={isGenerating} />

      {isGenerating && generationProgress && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {generationProgress.phase === 'generation' ? (
                <Sparkles className="h-5 w-5 animate-pulse text-blue-500" />
              ) : (
                <Shield className="h-5 w-5 animate-pulse text-green-500" />
              )}
              {generationProgress.phase === 'generation' ? 'Generating Questions' : 'Validating Questions'}
            </CardTitle>
            <CardDescription>
              {generationProgress.phase === 'generation'
                ? 'Creating questions using AI...'
                : 'Checking quality and accuracy with GPT validation...'
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {generationProgress.phase === 'generation' ? 'Generation Progress' : 'Validation Progress'}
                </span>
                <span className="text-sm text-gray-600">
                  {generationProgress.completed} of {generationProgress.total} {generationProgress.phase === 'generation' ? 'batches' : 'questions'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    generationProgress.phase === 'generation' ? 'bg-blue-600' : 'bg-green-600'
                  }`}
                  style={{
                    width: `${(generationProgress.completed / generationProgress.total) * 100}%`
                  }}
                />
              </div>
              <p className="text-sm text-gray-600">
                {generationProgress.phase === 'generation'
                  ? `Current: ${generationProgress.currentBatch}`
                  : `Validating: ${generationProgress.validationProgress?.currentQuestion || 'Processing...'}`
                }
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {showResults && generatedQuestions.length > 0 && (
        <>
          {validationResult && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-green-500" />
                  Validation Results
                </CardTitle>
                <CardDescription>
                  AI-powered quality assessment of generated questions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        {validationResult.batchSummary.passedQuestions}
                      </div>
                      <div className="text-sm text-gray-600">Passed</div>
                    </div>
                    <div className="text-center p-3 bg-red-50 rounded-lg">
                      <div className="text-2xl font-bold text-red-600">
                        {validationResult.batchSummary.failedQuestions}
                      </div>
                      <div className="text-sm text-gray-600">Failed</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">
                        {validationResult.batchSummary.averageScore}/10
                      </div>
                      <div className="text-sm text-gray-600">Avg Score</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">
                        {Math.round((validationResult.batchSummary.passedQuestions / validationResult.batchSummary.totalQuestions) * 100)}%
                      </div>
                      <div className="text-sm text-gray-600">Pass Rate</div>
                    </div>
                  </div>

                  {validationResult.batchSummary.commonIssues.length > 0 && (
                    <div className="p-3 bg-yellow-50 rounded-lg">
                      <h4 className="font-medium text-yellow-800 mb-2">Common Issues Found:</h4>
                      <ul className="text-sm text-yellow-700 space-y-1">
                        {validationResult.batchSummary.commonIssues.map((issue: string, idx: number) => (
                          <li key={idx}>• {issue}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex items-center justify-center p-4">
                    {validationResult.overallPassed ? (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="h-5 w-5" />
                        <span className="font-medium">Overall validation passed</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-yellow-600">
                        <AlertCircle className="h-5 w-5" />
                        <span className="font-medium">Some questions need review</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Auto-Edit Results */}
          {autoEditResults && autoEditResults.editedQuestions > 0 && (
            <AutoEditResults
              autoEditResults={autoEditResults}
              onApplyEdits={handleApplyAutoEdits}
              onPreviewToggle={handlePreviewAutoEdit}
            />
          )}

          {/* Auto-Editing Progress */}
          {isAutoEditing && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 animate-pulse text-purple-500" />
                  Auto-Editing Questions
                </CardTitle>
                <CardDescription>
                  AI is automatically fixing validation issues...
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                  <span className="text-sm text-gray-600">Analyzing and fixing questions...</span>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Generated Questions</CardTitle>
              <CardDescription>
                Review the generated questions and save to database when ready
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                    <span className="font-medium">
                      {generatedQuestions.length} questions generated successfully
                    </span>
                    {editedQuestions.size > 0 && (
                      <span className="text-sm text-blue-600 bg-blue-100 px-2 py-1 rounded">
                        {editedQuestions.size} manually edited
                      </span>
                    )}
                    {autoEditedQuestions.size > 0 && (
                      <span className="text-sm text-purple-600 bg-purple-100 px-2 py-1 rounded flex items-center gap-1">
                        <Bot className="h-3 w-3" />
                        {autoEditedQuestions.size} auto-edited
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleDownloadJSON}>
                      <Download className="mr-2 h-4 w-4" />
                      Download JSON
                    </Button>
                    {validationResult && (
                      <Button variant="outline" onClick={handleDownloadValidation}>
                        <Shield className="mr-2 h-4 w-4" />
                        Download Validation
                      </Button>
                    )}
                    <Button onClick={handleSaveQuestions}>
                      Save to Database
                    </Button>
                  </div>
                </div>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {generatedQuestions.map((q, idx) => {
                  const questionValidation = validationResult?.questions.find(
                    (v: any) => v.questionId === q.id
                  );

                  const isManuallyEdited = editedQuestions.has(idx);
                  const isAutoEdited = autoEditedQuestions.has(idx);
                  const borderClass = isManuallyEdited ? 'border-blue-300 bg-blue-50' :
                                    isAutoEdited ? 'border-purple-300 bg-purple-50' : '';

                  return (
                    <div key={idx} className={`p-4 border rounded-lg ${borderClass}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            Question {idx + 1} - Level {q.difficultyLevel} {q.questionType}
                          </span>
                          {isManuallyEdited && (
                            <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">
                              Manually Edited
                            </span>
                          )}
                          {isAutoEdited && (
                            <span className="text-xs bg-purple-600 text-white px-2 py-1 rounded flex items-center gap-1">
                              <Bot className="h-3 w-3" />
                              Auto-Edited
                            </span>
                          )}
                          {questionValidation && (
                            <div className="flex items-center gap-1">
                              {questionValidation.passed ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-yellow-500" />
                              )}
                              <span className="text-xs text-gray-500">
                                Score: {questionValidation.overallScore}/10
                              </span>
                            </div>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditQuestion(idx)}
                          className="text-xs"
                        >
                          <Edit3 className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                      </div>
                      <p className="text-sm text-gray-700 mb-2">{q.questionText}</p>
                      <div className="space-y-1 mb-3">
                        {q.options.map((option: string, optIdx: number) => (
                          <div
                            key={optIdx}
                            className={`text-sm ${
                              optIdx === q.correctAnswerIndex
                                ? 'text-green-600 font-medium'
                                : 'text-gray-600'
                            }`}
                          >
                            {String.fromCharCode(65 + optIdx)}. {option}
                          </div>
                        ))}
                      </div>
                      {questionValidation && questionValidation.criticalIssues.length > 0 && (
                        <div className="text-xs text-yellow-600 bg-yellow-50 p-2 rounded">
                          <strong>Issues:</strong> {questionValidation.criticalIssues.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
        </>
      )}

      {/* Part 5 Question Editor Modal */}
      {editingQuestionIndex !== null && (
        <QuestionEditor
          question={{
            ...generatedQuestions[editingQuestionIndex],
            questionNumber: editingQuestionIndex + 1
          }}
          validation={validationResult?.questions.find(
            (v: any) => v.questionId === generatedQuestions[editingQuestionIndex].id
          )}
          onSave={handleSaveEditedQuestion}
          onCancel={handleCancelEdit}
          isOpen={true}
        />
      )}

        </TabsContent>

        <TabsContent value="part6" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Generation Mode</CardTitle>
              <CardDescription>Choose how you want to generate Part 6 questions</CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup value={part6Mode} onValueChange={(v) => setPart6Mode(v as 'template' | 'custom')}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="template" id="part6-template" />
                  <Label htmlFor="part6-template" className="cursor-pointer">
                    Use Template (Recommended)
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="custom" id="part6-custom" />
                  <Label htmlFor="part6-custom" className="cursor-pointer">
                    Custom Configuration
                  </Label>
                </div>
              </RadioGroup>
            </CardContent>
          </Card>

          {part6Mode === 'template' ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-purple-500" />
                    Select Template
                  </CardTitle>
                  <CardDescription>
                    Choose a pre-configured Part 6 passage template
                  </CardDescription>
                </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div
                    className={`p-4 border rounded-lg cursor-pointer transition-all ${
                      selectedPart6Template === 'exam-16'
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => {
                      setSelectedPart6Template('exam-16');
                      setPart6Config({ ...part6Config, mode: 'exam' });
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          {selectedPart6Template === 'exam-16' && (
                            <CheckCircle2 className="h-5 w-5 text-purple-500" />
                          )}
                          <h3 className="font-semibold">Exam 16 questions 1 Set (131-146)</h3>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">
                          Generate a complete Part 6 section with 4 passages (16 questions total)
                        </p>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-gray-500">Structure:</p>
                          <div className="text-xs text-gray-600">
                            • 4 passages with 4 questions each (Q131-146)
                          </div>
                          <div className="text-xs text-gray-600">
                            • Mix of grammar, vocabulary, and sentence insertion questions
                          </div>
                          <div className="text-xs text-gray-600">
                            • Business emails, memos, articles, and announcements
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`p-4 border rounded-lg cursor-pointer transition-all ${
                      selectedPart6Template === 'practice-4'
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => {
                      setSelectedPart6Template('practice-4');
                      setPart6Config({ ...part6Config, mode: 'practice' });
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          {selectedPart6Template === 'practice-4' && (
                            <CheckCircle2 className="h-5 w-5 text-purple-500" />
                          )}
                          <h3 className="font-semibold">Practice 4 questions 1 Set (1-4)</h3>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">
                          Generate a single Part 6 passage for practice (4 questions)
                        </p>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-gray-500">Structure:</p>
                          <div className="text-xs text-gray-600">
                            • 1 passage with 4 questions (Q1-4)
                          </div>
                          <div className="text-xs text-gray-600">
                            • Mix of grammar, vocabulary, and sentence insertion questions
                          </div>
                          <div className="text-xs text-gray-600">
                            • Contemporary business topic
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t">
                  <div>
                    <Label htmlFor="part6-template-mode">Question Mode</Label>
                    <Select
                      value={part6Config.mode}
                      onValueChange={(v) => setPart6Config({ ...part6Config, mode: v as 'practice' | 'exam' })}
                    >
                      <SelectTrigger id="part6-template-mode">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="practice">Practice Mode</SelectItem>
                        <SelectItem value="exam">Exam Mode</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {part6Config.mode === 'practice' ? (
                    <div>
                      <Label htmlFor="part6-template-date">Practice Date</Label>
                      <Input
                        id="part6-template-date"
                        type="date"
                        value={part6Config.date}
                        onChange={(e) => setPart6Config({ ...part6Config, date: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div>
                      <Label htmlFor="part6-template-test">Test Number</Label>
                      <Input
                        id="part6-template-test"
                        type="number"
                        placeholder="Enter test number"
                        value={part6Config.testNumber}
                        onChange={(e) => setPart6Config({ ...part6Config, testNumber: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-4">
                  <Button
                    size="lg"
                    onClick={handlePart6Generate}
                    disabled={isPart6Generating}
                  >
                    {isPart6Generating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate Part 6 Passages
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

              {/* Part 6 Generation Results */}
              {part6GeneratedData && (
              <>
                {/* Part 6 Validation Results Card */}
                {part6GeneratedData.validationResult && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Shield className="h-5 w-5 text-green-500" />
                        Part 6 Validation Results
                      </CardTitle>
                      <CardDescription>
                        AI-powered quality assessment of generated passages and questions
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          <div className="text-center p-3 bg-purple-50 rounded-lg">
                            <div className="text-2xl font-bold text-purple-600">
                              {part6GeneratedData.validationResult.batchSummary.totalPassages}
                            </div>
                            <div className="text-sm text-gray-600">Passages</div>
                          </div>
                          <div className="text-center p-3 bg-green-50 rounded-lg">
                            <div className="text-2xl font-bold text-green-600">
                              {part6GeneratedData.validationResult.batchSummary.passedQuestions}
                            </div>
                            <div className="text-sm text-gray-600">Passed</div>
                          </div>
                          <div className="text-center p-3 bg-red-50 rounded-lg">
                            <div className="text-2xl font-bold text-red-600">
                              {part6GeneratedData.validationResult.batchSummary.failedQuestions}
                            </div>
                            <div className="text-sm text-gray-600">Failed</div>
                          </div>
                          <div className="text-center p-3 bg-blue-50 rounded-lg">
                            <div className="text-2xl font-bold text-blue-600">
                              {part6GeneratedData.validationResult.batchSummary.averageScore}/10
                            </div>
                            <div className="text-sm text-gray-600">Avg Score</div>
                          </div>
                          <div className="text-center p-3 bg-orange-50 rounded-lg">
                            <div className="text-2xl font-bold text-orange-600">
                              {Math.round((part6GeneratedData.validationResult.batchSummary.passedQuestions / part6GeneratedData.validationResult.batchSummary.totalQuestions) * 100)}%
                            </div>
                            <div className="text-sm text-gray-600">Pass Rate</div>
                          </div>
                        </div>

                        {part6GeneratedData.validationResult.batchSummary.commonIssues.length > 0 && (
                          <div className="p-3 bg-yellow-50 rounded-lg">
                            <h4 className="font-medium text-yellow-800 mb-2">Common Issues Found:</h4>
                            <ul className="text-sm text-yellow-700 space-y-1">
                              {part6GeneratedData.validationResult.batchSummary.commonIssues.map((issue: string, idx: number) => (
                                <li key={idx}>• {issue}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex items-center justify-center p-4">
                          {part6GeneratedData.validationResult.overallPassed ? (
                            <div className="flex items-center gap-2 text-green-600">
                              <CheckCircle2 className="h-5 w-5" />
                              <span className="font-medium">Overall validation passed</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-yellow-600">
                              <AlertCircle className="h-5 w-5" />
                              <span className="font-medium">Some questions need review</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

              <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  Generated Part 6 Passages
                </CardTitle>
                <CardDescription>
                  Review the generated passages and questions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-purple-500" />
                      <span className="font-medium">
                        {part6GeneratedData.passages.length} passages with {part6GeneratedData.passages.reduce((sum: number, p: any) => sum + p.questions.length, 0)} questions generated successfully
                      </span>
                      {editedPart6Passages.size > 0 && (
                        <span className="text-sm text-blue-600 bg-blue-100 px-2 py-1 rounded">
                          {editedPart6Passages.size} passage{editedPart6Passages.size > 1 ? 's' : ''} edited
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={handleDownloadPart6RawJSON}>
                        <Download className="mr-2 h-4 w-4" />
                        Download Raw JSON
                      </Button>
                      <Button variant="outline" onClick={handleDownloadPart6JSON}>
                        <Download className="mr-2 h-4 w-4" />
                        Download Parsed JSON
                      </Button>
                      {part6GeneratedData.validationResult && (
                        <Button variant="outline" onClick={handleDownloadPart6Validation}>
                          <Shield className="mr-2 h-4 w-4" />
                          Download Validation
                        </Button>
                      )}
                      <Button onClick={handleSavePart6Questions}>
                        Save to Database
                      </Button>
                    </div>
                  </div>

                  {part6GeneratedData.passages.map((passage: any, idx: number) => {
                    const isPassageEdited = editedPart6Passages.has(idx);

                    return (
                    <div key={idx} className={`border rounded-lg p-4 ${isPassageEdited ? 'border-blue-300 bg-blue-50' : 'bg-gray-50'}`}>
                      <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-lg">
                              Passage {passage.passageNumber}: Questions {passage.questionRange}
                            </h3>
                            {isPassageEdited && (
                              <span className="text-xs bg-blue-600 text-white px-2 py-1 rounded">
                                Edited
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-500">{passage.documentType}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditPart6Passage(idx)}
                              className="text-xs"
                            >
                              <Edit3 className="h-3 w-3 mr-1" />
                              Edit Passage
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm font-medium text-gray-700 mb-2">{passage.title}</p>

                        {/* English Version */}
                        <div className="mb-3">
                          <p className="text-xs font-semibold text-gray-500 mb-1">English (Original)</p>
                          <div className="text-sm text-gray-600 bg-white p-3 rounded border">
                            {passage.passageText}
                          </div>
                        </div>

                        {/* Korean Translation */}
                        {passage.passageTextKorean && (
                          <div>
                            <p className="text-xs font-semibold text-gray-500 mb-1">Korean (Translation)</p>
                            <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded border border-blue-200">
                              {passage.passageTextKorean}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        {passage.questions.map((q: any, qIdx: number) => {
                          // Find validation result for this question
                          const questionValidation = part6GeneratedData.validationResult?.passages
                            ?.find((p: any) => p.passageId === passage.passageId)
                            ?.questions?.find((vq: any) => vq.questionId === q.id);

                          const hasFailed = questionValidation && !questionValidation.passed;

                          return (
                            <div key={qIdx} className={`bg-white p-3 rounded border ${hasFailed ? 'border-red-300 bg-red-50' : ''}`}>
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">
                                    Q{q.questionNumber}: {q.questionText}
                                  </span>
                                  {questionValidation && (
                                    <div className="flex items-center gap-1">
                                      {questionValidation.passed ? (
                                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                                      ) : (
                                        <XCircle className="h-4 w-4 text-red-500" />
                                      )}
                                      <span className={`text-xs ${questionValidation.passed ? 'text-green-600' : 'text-red-600'}`}>
                                        Score: {questionValidation.overallScore}/10
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`text-xs px-2 py-1 rounded ${
                                    q.questionType === 'sentence-insertion' ? 'bg-purple-100 text-purple-700' :
                                    q.questionType === 'vocabulary' ? 'bg-blue-100 text-blue-700' :
                                    'bg-green-100 text-green-700'
                                  }`}>
                                    {q.questionType}
                                  </span>
                                </div>
                              </div>
                            <div className="space-y-1 mb-2">
                              {q.options.map((option: string, optIdx: number) => (
                                <div
                                  key={optIdx}
                                  className={`text-sm ${
                                    optIdx === q.correctAnswerIndex
                                      ? 'text-green-600 font-medium'
                                      : 'text-gray-600'
                                  }`}
                                >
                                  {String.fromCharCode(65 + optIdx)}. {option}
                                </div>
                              ))}
                            </div>
                              <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded mb-2">
                                <strong>Explanation:</strong> {q.explanation}
                              </div>

                              {/* Validation Issues */}
                              {questionValidation && questionValidation.criticalIssues && questionValidation.criticalIssues.length > 0 && (
                                <div className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-200">
                                  <strong>❌ Validation Issues:</strong>
                                  <ul className="mt-1 ml-4 list-disc">
                                    {questionValidation.criticalIssues.map((issue: string, issueIdx: number) => (
                                      <li key={issueIdx}>{issue}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </CardContent>
              </Card>
              </>
              )}
            </>
          ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-500" />
                Part 6 Custom Generation
              </CardTitle>
                <CardDescription>
                  Configure your Part 6 passage generation settings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-8 text-center border-2 border-dashed rounded-lg bg-gray-50">
                    <Sparkles className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Custom Configuration Coming Soon
                    </h3>
                    <p className="text-gray-600 mb-4">
                      Configure your Part 6 passage generation settings here. Part 6 questions include reading passages with multiple blanks to test grammar and comprehension in context.
                    </p>
                    <div className="max-w-md mx-auto text-left space-y-2 text-sm text-gray-500">
                      <p>• Generate passages with 4 questions each</p>
                      <p>• Mix of grammar, vocabulary, and sentence insertion questions</p>
                      <p>• Authentic business and general topics</p>
                      <p>• Configurable difficulty levels</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Part 6 Passage Editor Modal - Placed outside Tabs so it renders on top */}
      {editingPart6PassageIndex !== null && part6GeneratedData && (
        <Part6PassageEditor
          passage={part6GeneratedData.passages[editingPart6PassageIndex]}
          onSave={handleSavePart6EditedPassage}
          onCancel={handleCancelPart6Edit}
          isOpen={true}
        />
      )}
    </div>
  );
}