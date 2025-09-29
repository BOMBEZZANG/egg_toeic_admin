'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Eye,
  Save,
  Edit,
  Clock,
  DollarSign,
  Sparkles,
  FileText,
} from 'lucide-react';
import { GeneratedQuestion, GenerationResponse, ValidationError } from '@/types/generation';

interface GenerationPreviewProps {
  response: GenerationResponse | null;
  loading?: boolean;
  onSave?: (questions: GeneratedQuestion[]) => Promise<void>;
  onEdit?: (question: GeneratedQuestion) => void;
  saving?: boolean;
}

export function GenerationPreview({
  response,
  loading,
  onSave,
  onEdit,
  saving,
}: GenerationPreviewProps) {
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([]);
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
            <p className="text-lg font-medium">Generating Questions...</p>
            <p className="text-sm text-muted-foreground">This may take a few seconds</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!response) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center text-muted-foreground">
            <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg">No questions generated yet</p>
            <p className="text-sm">Configure your settings and click generate</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { questions, metadata, validation } = response;

  const toggleQuestionSelection = (questionId: string) => {
    setSelectedQuestions(prev =>
      prev.includes(questionId)
        ? prev.filter(id => id !== questionId)
        : [...prev, questionId]
    );
  };

  const selectAll = () => {
    setSelectedQuestions(questions.map(q => q.id));
  };

  const deselectAll = () => {
    setSelectedQuestions([]);
  };

  const handleSaveSelected = async () => {
    if (!onSave) return;
    const questionsToSave = questions.filter(q => selectedQuestions.includes(q.id));
    await onSave(questionsToSave);
  };

  const getValidationIcon = (errors: ValidationError[]) => {
    if (errors.length === 0) return <CheckCircle className="h-4 w-4 text-green-500" />;
    return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
  };

  const getOptionLetter = (index: number) => {
    return String.fromCharCode(65 + index); // A, B, C, D
  };

  return (
    <div className="space-y-6">
      {/* Metadata Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Generation Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{questions.length}</div>
              <div className="text-xs text-muted-foreground">Questions</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                ${metadata.estimatedCost.toFixed(4)}
              </div>
              <div className="text-xs text-muted-foreground">Cost</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {Math.round(metadata.generationTime / 1000)}s
              </div>
              <div className="text-xs text-muted-foreground">Time</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">
                {metadata.tokensUsed.toLocaleString()}
              </div>
              <div className="text-xs text-muted-foreground">Tokens</div>
            </div>
          </div>

          {/* Validation Status */}
          <div className="flex items-center gap-2 mb-4">
            {validation.passed ? (
              <>
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm text-green-600">All questions passed validation</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
                <span className="text-sm text-yellow-600">
                  {validation.errors.length} validation issues found
                </span>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={selectedQuestions.length === questions.length ? deselectAll : selectAll}
            >
              {selectedQuestions.length === questions.length ? 'Deselect All' : 'Select All'}
            </Button>
            {onSave && (
              <Button
                size="sm"
                onClick={handleSaveSelected}
                disabled={selectedQuestions.length === 0 || saving}
              >
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-3 w-3" />
                    Save Selected ({selectedQuestions.length})
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Questions List */}
      <Card>
        <CardHeader>
          <CardTitle>Generated Questions</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-96">
            <div className="space-y-4">
              {questions.map((question, index) => {
                const hasErrors = validation.errors.some(error => error.index === index);
                const questionErrors = validation.errors.filter(error => error.index === index);

                return (
                  <div
                    key={question.id}
                    className={`border rounded-lg p-4 transition-colors ${
                      selectedQuestions.includes(question.id)
                        ? 'border-primary bg-primary/5'
                        : hasErrors
                        ? 'border-yellow-300 bg-yellow-50'
                        : 'border-border'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedQuestions.includes(question.id)}
                          onChange={() => toggleQuestionSelection(question.id)}
                          className="rounded"
                        />
                        <Badge variant="outline">
                          Q{question.questionNumber}
                        </Badge>
                        <Badge
                          variant={question.questionType === 'grammar' ? 'default' : 'secondary'}
                        >
                          {question.questionType}
                        </Badge>
                        <Badge variant="outline">
                          Level {question.difficultyLevel}
                        </Badge>
                        {getValidationIcon(questionErrors)}
                      </div>
                      <div className="flex gap-1">
                        {onEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEdit(question)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3">
                      {/* Question Text */}
                      <div>
                        <p className="font-medium text-sm text-muted-foreground mb-1">
                          {question.questionCategory}
                        </p>
                        <p className="text-base">{question.questionText}</p>
                      </div>

                      {/* Options */}
                      <div className="grid grid-cols-2 gap-2">
                        {question.options.map((option, optionIndex) => (
                          <div
                            key={optionIndex}
                            className={`p-2 rounded text-sm ${
                              optionIndex === question.correctAnswerIndex
                                ? 'bg-green-100 text-green-800 border border-green-300'
                                : 'bg-gray-50 text-gray-700'
                            }`}
                          >
                            <strong>{getOptionLetter(optionIndex)}.</strong> {option}
                          </div>
                        ))}
                      </div>

                      {/* Expandable Details */}
                      <Accordion type="single" collapsible className="w-full">
                        <AccordionItem value={question.id} className="border-none">
                          <AccordionTrigger className="hover:no-underline py-2">
                            <span className="text-sm text-muted-foreground">
                              View details and explanation
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3 pt-2">
                            {/* Explanation */}
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">
                                Explanation:
                              </p>
                              <p className="text-sm">{question.explanation}</p>
                            </div>

                            {/* Grammar Point */}
                            {question.grammarPoint && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  Grammar Point:
                                </p>
                                <Badge variant="outline">{question.grammarPoint}</Badge>
                              </div>
                            )}

                            {/* Tags */}
                            {question.tags.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-muted-foreground mb-1">
                                  Tags:
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {question.tags.map((tag, tagIndex) => (
                                    <Badge key={tagIndex} variant="secondary" className="text-xs">
                                      {tag}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Question ID */}
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">
                                Question ID:
                              </p>
                              <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                                {question.id}
                              </code>
                            </div>

                            {/* Validation Errors */}
                            {questionErrors.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-red-600 mb-1">
                                  Validation Issues:
                                </p>
                                <ul className="list-disc list-inside space-y-1">
                                  {questionErrors.map((error, errorIndex) => (
                                    <li key={errorIndex} className="text-sm text-red-600">
                                      <strong>{error.field}:</strong> {error.message}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}