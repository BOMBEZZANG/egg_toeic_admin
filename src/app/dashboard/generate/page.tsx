'use client';

import { useState } from 'react';
import { GenerationForm } from '@/components/generation/generation-form';
import { QuestionEditor } from '@/components/generation/question-editor';
import { AutoEditResults } from '@/components/generation/auto-edit-results';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, CheckCircle2, XCircle, AlertCircle, Clock, Download, Shield, Star, Edit3, Bot } from 'lucide-react';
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

      {/* Question Editor Modal */}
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
    </div>
  );
}