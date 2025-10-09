'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Edit3,
  X,
  Save,
  Undo
} from 'lucide-react';
import { toast } from 'sonner';

interface Part6QuestionData {
  questionNumber: number;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  correctAnswer: string;
  explanation: string;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
}

interface Part6PassageData {
  passageNumber: number;
  passageText: string;
  title: string;
  documentType: string;
  questions: Part6QuestionData[];
}

interface Part6QuestionEditorProps {
  passage: Part6PassageData;
  questionIndex: number;
  onSave: (editedQuestion: Part6QuestionData) => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function Part6QuestionEditor({
  passage,
  questionIndex,
  onSave,
  onCancel,
  isOpen
}: Part6QuestionEditorProps) {
  const question = passage.questions[questionIndex];
  const [editedQuestion, setEditedQuestion] = useState<Part6QuestionData>(question);
  const [hasChanges, setHasChanges] = useState(false);

  if (!isOpen || !question) return null;

  const handleFieldChange = (field: keyof Part6QuestionData, value: any) => {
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
      correctAnswerIndex: index,
      correctAnswer: prev.options[index]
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
                <Edit3 className="h-5 w-5 text-purple-500" />
                <CardTitle>Edit Part 6 Question {question.questionNumber}</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                {hasChanges && (
                  <Badge variant="outline" className="text-orange-600 border-orange-200">
                    Unsaved Changes
                  </Badge>
                )}
                <Button variant="ghost" size="sm" onClick={onCancel}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 p-6">
            {/* Passage Context */}
            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
              <h3 className="font-semibold text-sm text-purple-900 mb-2">
                Passage {passage.passageNumber}: {passage.title}
              </h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">
                {passage.passageText}
              </p>
            </div>

            {/* Question Type Badge */}
            <div>
              <Badge className={`${
                editedQuestion.questionType === 'sentence-insertion' ? 'bg-purple-100 text-purple-700' :
                editedQuestion.questionType === 'vocabulary' ? 'bg-blue-100 text-blue-700' :
                'bg-green-100 text-green-700'
              }`}>
                {editedQuestion.questionType}
              </Badge>
            </div>

            {/* Question Text */}
            <div className="space-y-2">
              <Label htmlFor="questionText">Question Text</Label>
              <Textarea
                id="questionText"
                value={editedQuestion.questionText}
                onChange={(e) => handleFieldChange('questionText', e.target.value)}
                rows={3}
                className="w-full"
                placeholder="Enter question text..."
              />
            </div>

            {/* Options */}
            <div className="space-y-4">
              <Label>Answer Options</Label>
              {editedQuestion.options.map((option, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="radio"
                      name="correctAnswer"
                      checked={editedQuestion.correctAnswerIndex === index}
                      onChange={() => handleCorrectAnswerChange(index)}
                      className="w-4 h-4 text-purple-600"
                    />
                    <span className="font-medium text-sm">
                      {String.fromCharCode(65 + index)}.
                    </span>
                  </div>
                  <Input
                    value={option}
                    onChange={(e) => handleOptionChange(index, e.target.value)}
                    className={editedQuestion.correctAnswerIndex === index ? 'border-green-500' : ''}
                    placeholder={`Option ${String.fromCharCode(65 + index)}`}
                  />
                </div>
              ))}
              <p className="text-sm text-gray-500">
                Select the radio button to mark the correct answer
              </p>
            </div>

            {/* Explanation */}
            <div className="space-y-2">
              <Label htmlFor="explanation">Explanation</Label>
              <Textarea
                id="explanation"
                value={editedQuestion.explanation}
                onChange={(e) => handleFieldChange('explanation', e.target.value)}
                rows={6}
                className="w-full"
                placeholder="Provide detailed explanation for the answer..."
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-4 border-t">
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={!hasChanges}
              >
                <Undo className="mr-2 h-4 w-4" />
                Reset Changes
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onCancel}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={!hasChanges}>
                  <Save className="mr-2 h-4 w-4" />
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
