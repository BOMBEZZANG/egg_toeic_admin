'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { Switch } from '../ui/switch';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Alert, AlertDescription } from '../ui/alert';
import { Separator } from '../ui/separator';
import { LoadingSpinner } from '../shared/loading-spinner';
import {
  Upload,
  Calendar,
  BookOpen,
  FileText,
  Settings,
  AlertCircle,
  CheckCircle,
  Clock,
  Zap,
} from 'lucide-react';
import { PracticeSetRequest, ExamRoundRequest, UploadProgress } from '../../lib/services/question-upload-service';

interface UploadFormProps {
  type: 'practice' | 'exam';
  onUploadComplete?: (batchId: string, result: any) => void;
  className?: string;
}

interface FormData {
  // Common fields
  questionCount: number;
  level1Count: number;
  level2Count: number;
  grammarCount: number;
  vocabularyCount: number;
  source: 'gpt' | 'manual' | 'csv';
  customPrompt: string;
  categories: string[];

  // Practice specific
  date: string;

  // Exam specific
  roundId: string;
  roundNumber: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  timeLimit: number;
  passingScore: number;
}

const defaultFormData: FormData = {
  questionCount: 10,
  level1Count: 5,
  level2Count: 5,
  grammarCount: 5,
  vocabularyCount: 5,
  source: 'gpt',
  customPrompt: '',
  categories: [],
  date: new Date().toISOString().split('T')[0],
  roundId: '',
  roundNumber: 1,
  difficulty: 'intermediate',
  timeLimit: 60,
  passingScore: 70,
};

export function UploadForm({ type, onUploadComplete, className }: UploadFormProps) {
  const [formData, setFormData] = useState<FormData>(defaultFormData);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState<string | null>(null);
  const [customCategories, setCustomCategories] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const predefinedCategories = [
    'present-tense',
    'past-tense',
    'future-tense',
    'conditionals',
    'modals',
    'passive-voice',
    'relative-clauses',
    'prepositions',
    'business-vocabulary',
    'travel-vocabulary',
    'technology-vocabulary',
    'academic-vocabulary',
  ];

  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setErrors([]);
    setSuccess(null);
  };

  const handleCategoryToggle = (category: string) => {
    const categories = formData.categories.includes(category)
      ? formData.categories.filter(c => c !== category)
      : [...formData.categories, category];
    handleInputChange('categories', categories);
  };

  const addCustomCategories = () => {
    if (customCategories.trim()) {
      const newCategories = customCategories
        .split(',')
        .map(c => c.trim())
        .filter(c => c && !formData.categories.includes(c));

      if (newCategories.length > 0) {
        handleInputChange('categories', [...formData.categories, ...newCategories]);
        setCustomCategories('');
      }
    }
  };

  const validateForm = (): string[] => {
    const errors: string[] = [];

    if (formData.questionCount <= 0) {
      errors.push('Question count must be positive');
    }

    if (formData.level1Count + formData.level2Count !== formData.questionCount) {
      errors.push('Level counts must sum to total question count');
    }

    if (formData.grammarCount + formData.vocabularyCount !== formData.questionCount) {
      errors.push('Grammar and vocabulary counts must sum to total question count');
    }

    if (type === 'practice') {
      if (!formData.date) {
        errors.push('Date is required for practice sets');
      }
    }

    if (type === 'exam') {
      if (!formData.roundId.trim()) {
        errors.push('Round ID is required for exam rounds');
      }
      if (formData.roundNumber <= 0) {
        errors.push('Round number must be positive');
      }
      if (formData.timeLimit <= 0) {
        errors.push('Time limit must be positive');
      }
      if (formData.passingScore < 0 || formData.passingScore > 100) {
        errors.push('Passing score must be between 0 and 100');
      }
    }

    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setUploading(true);
    setUploadProgress({ phase: 'generation', progress: 0, message: 'Starting upload...' });
    setErrors([]);
    setSuccess(null);

    try {
      const endpoint = type === 'practice' ? '/api/upload/practice' : '/api/upload/exam';

      const requestData = type === 'practice'
        ? {
            date: formData.date,
            questionCount: formData.questionCount,
            level1Count: formData.level1Count,
            level2Count: formData.level2Count,
            grammarCount: formData.grammarCount,
            vocabularyCount: formData.vocabularyCount,
            categories: formData.categories.length > 0 ? formData.categories : undefined,
            customPrompt: formData.customPrompt || undefined,
            source: formData.source,
            userId: 'admin', // TODO: Get from auth context
          } as PracticeSetRequest
        : {
            roundId: formData.roundId,
            roundNumber: formData.roundNumber,
            questionCount: formData.questionCount,
            level1Count: formData.level1Count,
            level2Count: formData.level2Count,
            grammarCount: formData.grammarCount,
            vocabularyCount: formData.vocabularyCount,
            difficulty: formData.difficulty,
            timeLimit: formData.timeLimit,
            passingScore: formData.passingScore,
            customPrompt: formData.customPrompt || undefined,
            source: formData.source,
            userId: 'admin', // TODO: Get from auth context
          } as ExamRoundRequest;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setUploadProgress({
          phase: 'completed',
          progress: 100,
          message: `Successfully uploaded ${result.data.questionsUploaded} questions`,
          batchId: result.data.batchId,
        });
        setSuccess(`Upload completed! Batch ID: ${result.data.batchId}`);

        if (onUploadComplete) {
          onUploadComplete(result.data.batchId, result.data);
        }

        // Reset form after successful upload
        setTimeout(() => {
          setFormData(defaultFormData);
          setUploadProgress(null);
        }, 3000);
      } else {
        const errorMessage = result.error || 'Upload failed';
        const errorDetails = result.errors || [];
        setErrors([errorMessage, ...errorDetails]);
        setUploadProgress({
          phase: 'error',
          progress: 0,
          message: errorMessage,
          errors: [errorMessage, ...errorDetails],
        });
      }
    } catch (error) {
      console.error('Upload error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      setErrors([errorMessage]);
      setUploadProgress({
        phase: 'error',
        progress: 0,
        message: errorMessage,
        errors: [errorMessage],
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          {type === 'practice' ? <BookOpen className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
          <span>Upload {type === 'practice' ? 'Practice Set' : 'Exam Round'}</span>
        </CardTitle>
        <CardDescription>
          Generate and upload {type} questions with automatic metadata creation
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Configuration */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Basic Configuration</h3>

            {type === 'practice' && (
              <div>
                <Label htmlFor="date">Practice Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => handleInputChange('date', e.target.value)}
                  disabled={uploading}
                />
              </div>
            )}

            {type === 'exam' && (
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="roundId">Round ID</Label>
                  <Input
                    id="roundId"
                    placeholder="e.g., ROUND_2024_01"
                    value={formData.roundId}
                    onChange={(e) => handleInputChange('roundId', e.target.value)}
                    disabled={uploading}
                  />
                </div>
                <div>
                  <Label htmlFor="roundNumber">Round Number</Label>
                  <Input
                    id="roundNumber"
                    type="number"
                    min="1"
                    value={formData.roundNumber}
                    onChange={(e) => handleInputChange('roundNumber', parseInt(e.target.value) || 0)}
                    disabled={uploading}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="questionCount">Total Questions</Label>
                <Input
                  id="questionCount"
                  type="number"
                  min="1"
                  max="100"
                  value={formData.questionCount}
                  onChange={(e) => handleInputChange('questionCount', parseInt(e.target.value) || 0)}
                  disabled={uploading}
                />
              </div>
              <div>
                <Label htmlFor="level1Count">Level 1 Questions</Label>
                <Input
                  id="level1Count"
                  type="number"
                  min="0"
                  max={formData.questionCount}
                  value={formData.level1Count}
                  onChange={(e) => handleInputChange('level1Count', parseInt(e.target.value) || 0)}
                  disabled={uploading}
                />
              </div>
              <div>
                <Label htmlFor="level2Count">Level 2 Questions</Label>
                <Input
                  id="level2Count"
                  type="number"
                  min="0"
                  max={formData.questionCount}
                  value={formData.level2Count}
                  onChange={(e) => handleInputChange('level2Count', parseInt(e.target.value) || 0)}
                  disabled={uploading}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="grammarCount">Grammar Questions</Label>
                <Input
                  id="grammarCount"
                  type="number"
                  min="0"
                  max={formData.questionCount}
                  value={formData.grammarCount}
                  onChange={(e) => handleInputChange('grammarCount', parseInt(e.target.value) || 0)}
                  disabled={uploading}
                />
              </div>
              <div>
                <Label htmlFor="vocabularyCount">Vocabulary Questions</Label>
                <Input
                  id="vocabularyCount"
                  type="number"
                  min="0"
                  max={formData.questionCount}
                  value={formData.vocabularyCount}
                  onChange={(e) => handleInputChange('vocabularyCount', parseInt(e.target.value) || 0)}
                  disabled={uploading}
                />
              </div>
            </div>
          </div>

          {/* Exam Specific Settings */}
          {type === 'exam' && (
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Exam Settings</h3>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label htmlFor="difficulty">Difficulty</Label>
                  <Select
                    value={formData.difficulty}
                    onValueChange={(value: 'beginner' | 'intermediate' | 'advanced') =>
                      handleInputChange('difficulty', value)
                    }
                    disabled={uploading}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="timeLimit">Time Limit (minutes)</Label>
                  <Input
                    id="timeLimit"
                    type="number"
                    min="1"
                    max="180"
                    value={formData.timeLimit}
                    onChange={(e) => handleInputChange('timeLimit', parseInt(e.target.value) || 0)}
                    disabled={uploading}
                  />
                </div>
                <div>
                  <Label htmlFor="passingScore">Passing Score (%)</Label>
                  <Input
                    id="passingScore"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.passingScore}
                    onChange={(e) => handleInputChange('passingScore', parseInt(e.target.value) || 0)}
                    disabled={uploading}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Advanced Settings */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                checked={showAdvanced}
                onCheckedChange={setShowAdvanced}
                disabled={uploading}
              />
              <Label className="flex items-center space-x-2 cursor-pointer">
                <Settings className="h-4 w-4" />
                <span>Advanced Settings</span>
              </Label>
            </div>

            {showAdvanced && (
              <div className="space-y-4 pl-6 border-l-2 border-muted">
                <div>
                  <Label htmlFor="source">Question Source</Label>
                  <Select
                    value={formData.source}
                    onValueChange={(value: 'gpt' | 'manual' | 'csv') =>
                      handleInputChange('source', value)
                    }
                    disabled={uploading}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gpt">
                        <div className="flex items-center space-x-2">
                          <Zap className="h-4 w-4" />
                          <span>GPT Generation</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="manual" disabled>Manual Entry (Coming Soon)</SelectItem>
                      <SelectItem value="csv" disabled>CSV Import (Coming Soon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="categories">Categories</Label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {predefinedCategories.map(category => (
                      <Badge
                        key={category}
                        variant={formData.categories.includes(category) ? 'default' : 'outline'}
                        className="cursor-pointer"
                        onClick={() => handleCategoryToggle(category)}
                      >
                        {category}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex space-x-2">
                    <Input
                      placeholder="Add custom categories (comma-separated)"
                      value={customCategories}
                      onChange={(e) => setCustomCategories(e.target.value)}
                      disabled={uploading}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addCustomCategories}
                      disabled={uploading || !customCategories.trim()}
                    >
                      Add
                    </Button>
                  </div>
                  {formData.categories.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {formData.categories.map(category => (
                        <Badge key={category} variant="secondary" className="text-xs">
                          {category}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <Label htmlFor="customPrompt">Custom Prompt</Label>
                  <Textarea
                    id="customPrompt"
                    placeholder="Additional instructions for question generation..."
                    value={formData.customPrompt}
                    onChange={(e) => handleInputChange('customPrompt', e.target.value)}
                    disabled={uploading}
                    rows={3}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Upload Progress */}
          {uploadProgress && (
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                {uploadProgress.phase === 'completed' ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : uploadProgress.phase === 'error' ? (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                ) : uploading ? (
                  <LoadingSpinner className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
                <span className="text-sm font-medium">{uploadProgress.message}</span>
              </div>
              <Progress value={uploadProgress.progress} className="w-full" />
              {uploadProgress.batchId && (
                <p className="text-xs text-muted-foreground">
                  Batch ID: {uploadProgress.batchId}
                </p>
              )}
            </div>
          )}

          {/* Error Messages */}
          {errors.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <ul className="list-disc list-inside space-y-1">
                  {errors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* Success Message */}
          {success && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          <Separator />

          {/* Submit Button */}
          <Button
            type="submit"
            className="w-full"
            disabled={uploading}
            size="lg"
          >
            {uploading ? (
              <LoadingSpinner className="h-4 w-4 mr-2" />
            ) : (
              <Upload className="h-4 w-4 mr-2" />
            )}
            {uploading
              ? `Uploading ${type === 'practice' ? 'Practice Set' : 'Exam Round'}...`
              : `Upload ${type === 'practice' ? 'Practice Set' : 'Exam Round'}`
            }
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}