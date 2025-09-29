'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Upload,
  Shield,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Star,
  FileText,
  Download,
  Save,
  Play,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';

interface ValidationData {
  metadata: {
    exportedAt: string;
    totalQuestions: number;
    template?: string;
    generationMode?: string;
    hasValidation: boolean;
  };
  validationSummary: {
    overallPassed: boolean;
    passRate: number;
    averageScore: number;
    commonIssues: string[];
  } | null;
  questions: Array<{
    id: string;
    questionNumber: number;
    questionType: 'grammar' | 'vocabulary';
    questionCategory: string;
    questionText: string;
    options: string[];
    correctAnswerIndex: number;
    difficultyLevel: number;
    explanation: string;
    grammarPoint: string;
    tags: string[];
    validation: {
      passed: boolean;
      overallScore: number;
      criticalIssues: string[];
    } | null;
  }>;
}

export default function ValidationPage() {
  const [validationData, setValidationData] = useState<ValidationData | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [originalQuestions, setOriginalQuestions] = useState<any[] | null>(null);
  const [validationProgress, setValidationProgress] = useState<{
    completed: number;
    total: number;
    currentQuestion: string;
  } | null>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type === 'application/json') {
      setSelectedFile(file);
      loadValidationData(file);
    } else {
      toast.error('Please select a valid JSON file');
    }
  };

  const loadValidationData = async (file: File) => {
    setIsLoading(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);

      // Check if it's already validated data or just questions
      if (data.metadata && data.questions && Array.isArray(data.questions)) {
        // Pre-validated file
        setValidationData(data as ValidationData);
        setOriginalQuestions(null);
        toast.success(`Loaded ${data.questions.length} pre-validated questions from ${file.name}`);
      } else if (Array.isArray(data)) {
        // Plain questions array - needs validation
        setOriginalQuestions(data);
        setValidationData(null);
        toast.success(`Loaded ${data.length} questions ready for validation from ${file.name}`);
      } else {
        throw new Error('Invalid file format. Expected questions array or validation data.');
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load data. Please check the file format.');
    } finally {
      setIsLoading(false);
    }
  };

  const startValidation = async () => {
    if (!originalQuestions || originalQuestions.length === 0) {
      toast.error('No questions to validate');
      return;
    }

    setIsValidating(true);
    setValidationProgress({ completed: 0, total: originalQuestions.length, currentQuestion: 'Starting...' });

    try {
      const response = await fetch('/api/validation/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: originalQuestions })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Validation failed');
      }

      const result = await response.json();

      // Convert result to ValidationData format
      const validatedData: ValidationData = {
        metadata: {
          exportedAt: new Date().toISOString(),
          totalQuestions: originalQuestions.length,
          template: 'manual-validation',
          generationMode: 'test',
          hasValidation: true
        },
        validationSummary: result.data.batchSummary ? {
          overallPassed: result.data.overallPassed,
          passRate: Math.round((result.data.batchSummary.passedQuestions / result.data.batchSummary.totalQuestions) * 100),
          averageScore: result.data.batchSummary.averageScore,
          commonIssues: result.data.batchSummary.commonIssues
        } : null,
        questions: originalQuestions.map((q, idx) => {
          const validation = result.data.questions?.find((v: any) => v.questionNumber === q.questionNumber);
          return {
            ...q,
            validation: validation ? {
              passed: validation.passed,
              overallScore: validation.overallScore,
              criticalIssues: validation.criticalIssues
            } : null
          };
        })
      };

      setValidationData(validatedData);
      setOriginalQuestions(null);
      toast.success(`Validation completed! ${result.data.batchSummary?.passedQuestions || 0} of ${originalQuestions.length} questions passed.`);
    } catch (error) {
      console.error('Validation error:', error);
      toast.error('Validation failed. Please try again.');
    } finally {
      setIsValidating(false);
      setValidationProgress(null);
    }
  };

  const handleSaveToFirebase = async () => {
    if (!validationData) {
      toast.error('No validation data to save');
      return;
    }

    try {
      const response = await fetch('/api/generate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: validationData.questions,
          mode: validationData.metadata.generationMode || 'practice',
          metadata: {
            generationId: `validation-${Date.now()}`,
            model: 'gpt-5-mini-2025-08-07-validated',
            templateId: validationData.metadata.template,
            validationData: validationData.validationSummary
          }
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save questions');
      }

      const result = await response.json();
      toast.success(`Successfully saved ${result.data.saved} validated questions to database`);
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Failed to save questions to database');
    }
  };

  const getValidationStatusBadge = (question: ValidationData['questions'][0]) => {
    if (!question.validation) {
      return <Badge variant="secondary">No Validation</Badge>;
    }

    if (question.validation.passed) {
      return <Badge variant="default" className="bg-green-100 text-green-800">Passed</Badge>;
    } else {
      return <Badge variant="destructive">Failed</Badge>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600';
    if (score >= 6) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Validation Dashboard</h1>
          <p className="text-gray-600">
            Review and manage validated questions from local JSON files
          </p>
        </div>
      </div>

      {/* File Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Load Validation Data
          </CardTitle>
          <CardDescription>
            Upload a JSON file containing validated questions to review and manage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <input
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="hidden"
                id="validation-file-input"
              />
              <label
                htmlFor="validation-file-input"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <FileText className="h-8 w-8 text-gray-400" />
                <span className="text-sm text-gray-600">
                  Click to select a validation JSON file
                </span>
              </label>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <FileText className="h-4 w-4" />
                  <span>Selected: {selectedFile.name}</span>
                </div>
                {originalQuestions && originalQuestions.length > 0 && (
                  <Button
                    onClick={startValidation}
                    disabled={isValidating}
                    className="ml-4"
                  >
                    {isValidating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Validating...
                      </>
                    ) : (
                      <>
                        <Play className="mr-2 h-4 w-4" />
                        Start Validation
                      </>
                    )}
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Validation Summary */}
      {validationData && validationData.validationSummary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-500" />
              Validation Summary
            </CardTitle>
            <CardDescription>
              Overall validation results for {validationData.metadata.totalQuestions} questions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {validationData.questions.filter(q => q.validation?.passed).length}
                  </div>
                  <div className="text-sm text-gray-600">Passed</div>
                </div>
                <div className="text-center p-3 bg-red-50 rounded-lg">
                  <div className="text-2xl font-bold text-red-600">
                    {validationData.questions.filter(q => !q.validation?.passed).length}
                  </div>
                  <div className="text-sm text-gray-600">Failed</div>
                </div>
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {validationData.validationSummary.averageScore}/10
                  </div>
                  <div className="text-sm text-gray-600">Avg Score</div>
                </div>
                <div className="text-center p-3 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">
                    {validationData.validationSummary.passRate}%
                  </div>
                  <div className="text-sm text-gray-600">Pass Rate</div>
                </div>
              </div>

              {validationData.validationSummary.commonIssues.length > 0 && (
                <div className="p-3 bg-yellow-50 rounded-lg">
                  <h4 className="font-medium text-yellow-800 mb-2">Common Issues:</h4>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {validationData.validationSummary.commonIssues.map((issue, idx) => (
                      <li key={idx}>• {issue}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {validationData.validationSummary.overallPassed ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-yellow-500" />
                  )}
                  <span className="font-medium">
                    {validationData.validationSummary.overallPassed
                      ? 'Overall validation passed'
                      : 'Some questions need review'
                    }
                  </span>
                </div>

                <Button onClick={handleSaveToFirebase}>
                  <Save className="mr-2 h-4 w-4" />
                  Save to Database
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Questions List */}
      {validationData && (
        <Card>
          <CardHeader>
            <CardTitle>Questions Review</CardTitle>
            <CardDescription>
              Detailed view of all validated questions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {validationData.questions.map((question, idx) => (
                <div key={question.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        Q{question.questionNumber} - Level {question.difficultyLevel} {question.questionType}
                      </span>
                      {getValidationStatusBadge(question)}
                      {question.validation && (
                        <span className={`text-xs ${getScoreColor(question.validation.overallScore)}`}>
                          Score: {question.validation.overallScore}/10
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-gray-700 mb-2">{question.questionText}</p>

                  <div className="space-y-1 mb-3">
                    {question.options.map((option, optIdx) => (
                      <div
                        key={optIdx}
                        className={`text-sm ${
                          optIdx === question.correctAnswerIndex
                            ? 'text-green-600 font-medium'
                            : 'text-gray-600'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}. {option}
                      </div>
                    ))}
                  </div>

                  {question.validation && question.validation.criticalIssues.length > 0 && (
                    <div className="text-xs text-red-600 bg-red-50 p-2 rounded">
                      <strong>Issues:</strong> {question.validation.criticalIssues.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!validationData && !isLoading && (
        <Card>
          <CardContent className="text-center py-12">
            <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Validation Data Loaded
            </h3>
            <p className="text-gray-600 mb-4">
              Upload a JSON file containing validated questions to get started
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}