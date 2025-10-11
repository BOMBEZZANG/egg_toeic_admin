'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Edit3,
  X,
  Save,
  Undo,
  FileText,
  Languages,
  HelpCircle
} from 'lucide-react';
import { toast } from 'sonner';

interface Part6QuestionData {
  id: string;
  questionNumber: number;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  correctAnswer: string;
  explanation: string;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
}

interface Part6PassageData {
  passageId: string;
  passageNumber: number;
  passageText: string;
  passageTextKorean?: string;
  title: string;
  documentType: string;
  questionRange: string;
  questions: Part6QuestionData[];
}

interface Part6PassageEditorProps {
  passage: Part6PassageData;
  onSave: (editedPassage: Part6PassageData) => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function Part6PassageEditor({
  passage,
  onSave,
  onCancel,
  isOpen
}: Part6PassageEditorProps) {
  const [editedPassage, setEditedPassage] = useState<Part6PassageData>(passage);
  const [hasChanges, setHasChanges] = useState(false);
  const [activeTab, setActiveTab] = useState('passage');

  if (!isOpen || !passage) return null;

  const handlePassageFieldChange = (field: keyof Part6PassageData, value: any) => {
    setEditedPassage(prev => ({
      ...prev,
      [field]: value
    }));
    setHasChanges(true);
  };

  const handleQuestionFieldChange = (questionIndex: number, field: keyof Part6QuestionData, value: any) => {
    const updatedQuestions = [...editedPassage.questions];
    updatedQuestions[questionIndex] = {
      ...updatedQuestions[questionIndex],
      [field]: value
    };
    setEditedPassage(prev => ({
      ...prev,
      questions: updatedQuestions
    }));
    setHasChanges(true);
  };

  const handleOptionChange = (questionIndex: number, optionIndex: number, value: string) => {
    const updatedQuestions = [...editedPassage.questions];
    const newOptions = [...updatedQuestions[questionIndex].options];
    newOptions[optionIndex] = value;
    updatedQuestions[questionIndex] = {
      ...updatedQuestions[questionIndex],
      options: newOptions
    };
    setEditedPassage(prev => ({
      ...prev,
      questions: updatedQuestions
    }));
    setHasChanges(true);
  };

  const handleCorrectAnswerChange = (questionIndex: number, optionIndex: number) => {
    const updatedQuestions = [...editedPassage.questions];
    updatedQuestions[questionIndex] = {
      ...updatedQuestions[questionIndex],
      correctAnswerIndex: optionIndex,
      correctAnswer: updatedQuestions[questionIndex].options[optionIndex]
    };
    setEditedPassage(prev => ({
      ...prev,
      questions: updatedQuestions
    }));
    setHasChanges(true);
  };

  const handleSave = () => {
    // Validate passage
    if (!editedPassage.passageText.trim()) {
      toast.error('Passage text (English) is required');
      return;
    }

    if (!editedPassage.title.trim()) {
      toast.error('Passage title is required');
      return;
    }

    // Validate all questions
    for (let i = 0; i < editedPassage.questions.length; i++) {
      const q = editedPassage.questions[i];

      if (!q.questionText.trim()) {
        toast.error(`Question ${i + 1}: Question text is required`);
        return;
      }

      if (q.options.some(opt => !opt.trim())) {
        toast.error(`Question ${i + 1}: All options must be filled`);
        return;
      }

      if (!q.explanation.trim()) {
        toast.error(`Question ${i + 1}: Explanation is required`);
        return;
      }
    }

    onSave(editedPassage);
    setHasChanges(false);
    toast.success('Passage updated successfully');
  };

  const handleReset = () => {
    setEditedPassage(passage);
    setHasChanges(false);
    toast.info('Changes reset');
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-auto">
        <Card className="border-0 shadow-none">
          <CardHeader className="border-b sticky top-0 bg-white z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Edit3 className="h-5 w-5 text-purple-500" />
                <CardTitle>
                  Edit Passage {editedPassage.passageNumber} - {editedPassage.title}
                </CardTitle>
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

          <CardContent className="p-6">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="passage" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Passage
                </TabsTrigger>
                <TabsTrigger value="translation" className="flex items-center gap-2">
                  <Languages className="h-4 w-4" />
                  Korean Translation
                </TabsTrigger>
                <TabsTrigger value="questions" className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4" />
                  Questions ({editedPassage.questions.length})
                </TabsTrigger>
              </TabsList>

              {/* Passage Tab */}
              <TabsContent value="passage" className="space-y-6 mt-6">
                {/* Passage Metadata */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Passage Title</Label>
                    <Input
                      id="title"
                      value={editedPassage.title}
                      onChange={(e) => handlePassageFieldChange('title', e.target.value)}
                      placeholder="Enter passage title..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="documentType">Document Type</Label>
                    <Input
                      id="documentType"
                      value={editedPassage.documentType}
                      onChange={(e) => handlePassageFieldChange('documentType', e.target.value)}
                      placeholder="e.g., email, memo, letter..."
                    />
                  </div>
                </div>

                {/* Passage Text (English) */}
                <div className="space-y-2">
                  <Label htmlFor="passageText">Passage Text (English)</Label>
                  <Textarea
                    id="passageText"
                    value={editedPassage.passageText}
                    onChange={(e) => handlePassageFieldChange('passageText', e.target.value)}
                    rows={15}
                    className="w-full font-mono text-sm"
                    placeholder="Enter the passage text with blanks (e.g., ___131___, ___132___)..."
                  />
                  <p className="text-xs text-gray-500">
                    Make sure to include blank markers like ___131___, ___132___, etc.
                  </p>
                </div>
              </TabsContent>

              {/* Korean Translation Tab */}
              <TabsContent value="translation" className="space-y-6 mt-6">
                <div className="space-y-2">
                  <Label htmlFor="passageTextKorean">Passage Text (Korean Translation)</Label>
                  <Textarea
                    id="passageTextKorean"
                    value={editedPassage.passageTextKorean || ''}
                    onChange={(e) => handlePassageFieldChange('passageTextKorean', e.target.value)}
                    rows={15}
                    className="w-full font-mono text-sm"
                    placeholder="Enter the Korean translation with the same blank markers..."
                  />
                  <p className="text-xs text-gray-500">
                    Keep all blank markers (___131___, ___132___) exactly as they appear in the English version
                  </p>
                </div>

                {/* Preview comparison */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg border">
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">English (Original)</p>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {editedPassage.passageText}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-2">Korean (Translation)</p>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {editedPassage.passageTextKorean || '(No translation)'}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Questions Tab */}
              <TabsContent value="questions" className="space-y-6 mt-6">
                {editedPassage.questions.map((question, qIdx) => (
                  <Card key={qIdx} className="border-2">
                    <CardHeader className="pb-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base">
                            Question {question.questionNumber}
                          </CardTitle>
                          <Badge className={`${
                            question.questionType === 'sentence-insertion' ? 'bg-purple-100 text-purple-700' :
                            question.questionType === 'vocabulary' ? 'bg-blue-100 text-blue-700' :
                            'bg-green-100 text-green-700'
                          }`}>
                            {question.questionType}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Question Text */}
                      <div className="space-y-2">
                        <Label htmlFor={`question-${qIdx}`}>Question Text</Label>
                        <Textarea
                          id={`question-${qIdx}`}
                          value={question.questionText}
                          onChange={(e) => handleQuestionFieldChange(qIdx, 'questionText', e.target.value)}
                          rows={3}
                          className="w-full"
                          placeholder="Enter question text..."
                        />
                      </div>

                      {/* Options */}
                      <div className="space-y-3">
                        <Label>Answer Options</Label>
                        {question.options.map((option, optIdx) => (
                          <div key={optIdx} className="flex items-start gap-3">
                            <div className="flex items-center gap-2 pt-2">
                              <input
                                type="radio"
                                name={`correctAnswer-${qIdx}`}
                                checked={question.correctAnswerIndex === optIdx}
                                onChange={() => handleCorrectAnswerChange(qIdx, optIdx)}
                                className="w-4 h-4 text-purple-600"
                              />
                              <span className="font-medium text-sm">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                            </div>
                            <Input
                              value={option}
                              onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                              className={question.correctAnswerIndex === optIdx ? 'border-green-500 bg-green-50' : ''}
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                            />
                          </div>
                        ))}
                        <p className="text-xs text-gray-500">
                          Select the radio button to mark the correct answer
                        </p>
                      </div>

                      {/* Explanation */}
                      <div className="space-y-2">
                        <Label htmlFor={`explanation-${qIdx}`}>
                          Explanation (Korean, 2-3 sentences)
                        </Label>
                        <Textarea
                          id={`explanation-${qIdx}`}
                          value={question.explanation}
                          onChange={(e) => handleQuestionFieldChange(qIdx, 'explanation', e.target.value)}
                          rows={4}
                          className="w-full"
                          placeholder="정답은 [answer]입니다. [핵심 이유 1-2문장]."
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            </Tabs>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-6 mt-6 border-t sticky bottom-0 bg-white">
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={!hasChanges}
              >
                <Undo className="mr-2 h-4 w-4" />
                Reset All Changes
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onCancel}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={!hasChanges}>
                  <Save className="mr-2 h-4 w-4" />
                  Save Passage
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
