'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Edit3,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Save,
  Undo,
  Shield
} from 'lucide-react';
import { toast } from 'sonner';

interface QuestionData {
  id: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary';
  explanation: string;
  grammarPoint?: string;
  tags: string[];
  questionNumber?: number;
}

interface ValidationData {
  passed: boolean;
  overallScore: number;
  criticalIssues: string[];
  validationResult?: any;
}

interface QuestionEditorProps {
  question: QuestionData;
  validation?: ValidationData;
  onSave: (editedQuestion: QuestionData) => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function QuestionEditor({
  question,
  validation,
  onSave,
  onCancel,
  isOpen
}: QuestionEditorProps) {
  const [editedQuestion, setEditedQuestion] = useState<QuestionData>(question);
  const [hasChanges, setHasChanges] = useState(false);

  if (!isOpen) return null;

  const handleFieldChange = (field: keyof QuestionData, value: any) => {
    setEditedQuestion(prev => ({
      ...prev,
      [field]: value
    }));
    setHasChanges(true);
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...editedQuestion.options];
    newOptions[index] = value;
    setEditedQuestion(prev => ({
      ...prev,
      options: newOptions
    }));
    setHasChanges(true);
  };

  const handleCorrectAnswerChange = (index: number) => {
    setEditedQuestion(prev => ({
      ...prev,
      correctAnswerIndex: index
    }));
    setHasChanges(true);
  };

  const handleTagsChange = (tagsString: string) => {
    const tags = tagsString.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
    setEditedQuestion(prev => ({
      ...prev,
      tags
    }));
    setHasChanges(true);
  };

  const handleSave = () => {
    // Basic validation
    if (!editedQuestion.questionText.trim()) {
      toast.error('Question text is required');
      return;
    }

    if (editedQuestion.options.some(opt => !opt.trim())) {
      toast.error('All options must be filled');
      return;
    }

    if (!editedQuestion.explanation.trim()) {
      toast.error('Explanation is required');
      return;
    }

    onSave(editedQuestion);
    setHasChanges(false);
    toast.success('Question updated successfully');
  };

  const handleReset = () => {
    setEditedQuestion(question);
    setHasChanges(false);
    toast.info('Changes reset');
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto">
        <Card className="border-0 shadow-none">
          <CardHeader className="border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Edit3 className="h-5 w-5 text-blue-500" />
                <CardTitle>Edit Question {question.questionNumber || ''}</CardTitle>
                {validation && (
                  <div className="flex items-center gap-2">
                    {validation.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-yellow-500" />
                    )}
                    <span className="text-sm text-gray-600">
                      Validation Score: {validation.overallScore}/10
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {hasChanges && (
                  <Badge variant="outline" className="text-orange-600 border-orange-200">
                    Unsaved changes
                  </Badge>
                )}
                <Button variant="outline" size="sm" onClick={onCancel}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {/* Validation Issues */}
            {validation && validation.criticalIssues.length > 0 && (
              <Card className="border-yellow-200 bg-yellow-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2 text-yellow-800">
                    <Shield className="h-4 w-4" />
                    Validation Issues
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {validation.criticalIssues.map((issue, idx) => (
                      <li key={idx}>• {issue}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Question Metadata */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <Label htmlFor="difficulty">Difficulty Level</Label>
                <Select
                  value={editedQuestion.difficultyLevel.toString()}
                  onValueChange={(value) => handleFieldChange('difficultyLevel', parseInt(value) as 1 | 2 | 3)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Level 1 (Easy)</SelectItem>
                    <SelectItem value="2">Level 2 (Medium)</SelectItem>
                    <SelectItem value="3">Level 3 (Hard)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="type">Question Type</Label>
                <Select
                  value={editedQuestion.questionType}
                  onValueChange={(value) => handleFieldChange('questionType', value as 'grammar' | 'vocabulary')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vocabulary">Vocabulary</SelectItem>
                    <SelectItem value="grammar">Grammar</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {editedQuestion.questionType === 'grammar' && (
                <div>
                  <Label htmlFor="grammarPoint">Grammar Point</Label>
                  <Input
                    id="grammarPoint"
                    value={editedQuestion.grammarPoint || ''}
                    onChange={(e) => handleFieldChange('grammarPoint', e.target.value)}
                    placeholder="e.g., Present Perfect"
                  />
                </div>
              )}

              <div>
                <Label htmlFor="tags">Tags (comma-separated)</Label>
                <Input
                  id="tags"
                  value={editedQuestion.tags.join(', ')}
                  onChange={(e) => handleTagsChange(e.target.value)}
                  placeholder="e.g., business, formal, idiom"
                />
              </div>
            </div>

            {/* Question Text */}
            <div>
              <Label htmlFor="questionText">Question Text</Label>
              <Textarea
                id="questionText"
                value={editedQuestion.questionText}
                onChange={(e) => handleFieldChange('questionText', e.target.value)}
                rows={3}
                className="mt-1"
                placeholder="Enter the question text..."
              />
            </div>

            {/* Options */}
            <div>
              <Label>Answer Options</Label>
              <div className="space-y-3 mt-2">
                {editedQuestion.options.map((option, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="flex items-center gap-2 min-w-[80px]">
                      <Button
                        variant={editedQuestion.correctAnswerIndex === index ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleCorrectAnswerChange(index)}
                        className="w-8 h-8 p-0"
                      >
                        {String.fromCharCode(65 + index)}
                      </Button>
                      {editedQuestion.correctAnswerIndex === index && (
                        <Check className="h-4 w-4 text-green-500" />
                      )}
                    </div>
                    <Input
                      value={option}
                      onChange={(e) => handleOptionChange(index, e.target.value)}
                      placeholder={`Option ${String.fromCharCode(65 + index)}`}
                      className="flex-1"
                    />
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Click the letter button to set as correct answer
              </p>
            </div>

            {/* Explanation */}
            <div>
              <Label htmlFor="explanation">Explanation</Label>
              <Textarea
                id="explanation"
                value={editedQuestion.explanation}
                onChange={(e) => handleFieldChange('explanation', e.target.value)}
                rows={4}
                className="mt-1"
                placeholder="Explain why the correct answer is right and why other options are wrong..."
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleReset} disabled={!hasChanges}>
                  <Undo className="h-4 w-4 mr-2" />
                  Reset Changes
                </Button>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={onCancel}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={!hasChanges}>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}