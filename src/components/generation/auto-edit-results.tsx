'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
// import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Wrench,
  BarChart3,
  MessageCircle,
  Target,
  Eye,
  EyeOff
} from 'lucide-react';
import { AutoEditResult, BatchAutoEditResult, AutoEditChange } from '@/lib/services/auto-editor-service';

interface AutoEditResultsProps {
  autoEditResults: BatchAutoEditResult;
  onApplyEdits: (results: AutoEditResult[]) => void;
  onPreviewToggle?: (questionId: string, show: boolean) => void;
}

export function AutoEditResults({
  autoEditResults,
  onApplyEdits,
  onPreviewToggle
}: AutoEditResultsProps) {
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [previewingQuestions, setPreviewingQuestions] = useState<Set<string>>(new Set());

  const toggleExpanded = (questionId: string) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(questionId)) {
      newExpanded.delete(questionId);
    } else {
      newExpanded.add(questionId);
    }
    setExpandedQuestions(newExpanded);
  };

  const togglePreview = (questionId: string) => {
    const newPreviewing = new Set(previewingQuestions);
    const isShowing = newPreviewing.has(questionId);

    if (isShowing) {
      newPreviewing.delete(questionId);
    } else {
      newPreviewing.add(questionId);
    }

    setPreviewingQuestions(newPreviewing);
    onPreviewToggle?.(questionId, !isShowing);
  };

  const getChangeIcon = (changeType: AutoEditChange['changeType']) => {
    switch (changeType) {
      case 'fix_duplicate_options':
        return <Target className="h-3 w-3" />;
      case 'fix_correct_answer':
        return <CheckCircle2 className="h-3 w-3" />;
      case 'adjust_difficulty':
        return <BarChart3 className="h-3 w-3" />;
      case 'improve_explanation':
        return <MessageCircle className="h-3 w-3" />;
      default:
        return <Wrench className="h-3 w-3" />;
    }
  };

  const getChangeColor = (changeType: AutoEditChange['changeType']) => {
    switch (changeType) {
      case 'fix_duplicate_options':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'fix_correct_answer':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'adjust_difficulty':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'improve_explanation':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return 'text-green-600';
    if (confidence >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (autoEditResults.editedQuestions === 0) {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-800">
            <CheckCircle2 className="h-5 w-5" />
            No Auto-Edits Needed
          </CardTitle>
          <CardDescription className="text-green-700">
            All questions passed validation or no reliable fixes could be applied automatically.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-blue-500" />
          Auto-Edit Results
        </CardTitle>
        <CardDescription>
          AI automatically fixed {autoEditResults.editedQuestions} of {autoEditResults.totalQuestions} questions based on validation results
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="text-lg font-bold text-blue-600">
                {autoEditResults.summary.duplicateOptionsFixes}
              </div>
              <div className="text-xs text-gray-600">Duplicate Fixes</div>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-lg font-bold text-green-600">
                {autoEditResults.summary.correctAnswerFixes}
              </div>
              <div className="text-xs text-gray-600">Answer Fixes</div>
            </div>
            <div className="text-center p-3 bg-purple-50 rounded-lg">
              <div className="text-lg font-bold text-purple-600">
                {autoEditResults.summary.difficultyAdjustments}
              </div>
              <div className="text-xs text-gray-600">Difficulty Fixes</div>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-lg">
              <div className="text-lg font-bold text-orange-600">
                {autoEditResults.summary.explanationImprovements}
              </div>
              <div className="text-xs text-gray-600">Explanation Fixes</div>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-lg font-bold text-gray-600">
                {autoEditResults.summary.otherChanges}
              </div>
              <div className="text-xs text-gray-600">Other Changes</div>
            </div>
          </div>

          {/* Apply All Button */}
          <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
            <div>
              <div className="font-medium text-blue-800">Auto-edits ready to apply</div>
              <div className="text-sm text-blue-600">
                {autoEditResults.editedQuestions} questions have been automatically improved
              </div>
            </div>
            <Button onClick={() => onApplyEdits(autoEditResults.results)}>
              Apply All Auto-Edits
            </Button>
          </div>

          {/* Individual Results */}
          <div className="space-y-3">
            <h4 className="font-medium">Detailed Changes</h4>
            {autoEditResults.results.map((result) => (
              <Card key={result.questionId} className="border-l-4 border-l-blue-400">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleExpanded(result.questionId)}
                        className="flex items-center gap-2 hover:bg-gray-50 p-1 rounded"
                      >
                        {expandedQuestions.has(result.questionId) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                        <span className="font-medium">
                          Question {result.originalQuestion.questionNumber}
                        </span>
                      </button>

                      <Badge variant="outline" className={getConfidenceColor(result.confidence)}>
                        {result.confidence}% confidence
                      </Badge>

                      <span className="text-sm text-gray-600">
                        {result.changesApplied.length} change{result.changesApplied.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => togglePreview(result.questionId)}
                      >
                        {previewingQuestions.has(result.questionId) ? (
                          <><EyeOff className="h-3 w-3 mr-1" /> Hide Preview</>
                        ) : (
                          <><Eye className="h-3 w-3 mr-1" /> Preview</>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="text-sm text-gray-600">
                    {result.editReason}
                  </div>
                </CardHeader>

                {expandedQuestions.has(result.questionId) && (
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      {/* Changes Applied */}
                      <div>
                        <h5 className="text-sm font-medium mb-2">Changes Applied:</h5>
                        <div className="space-y-2">
                          {result.changesApplied.map((change, idx) => (
                            <div key={idx} className="flex items-start gap-3 p-2 bg-gray-50 rounded">
                              <Badge
                                variant="outline"
                                className={`${getChangeColor(change.changeType)} text-xs`}
                              >
                                {getChangeIcon(change.changeType)}
                                <span className="ml-1 capitalize">
                                  {change.changeType.replace(/_/g, ' ')}
                                </span>
                              </Badge>
                              <div className="flex-1">
                                <div className="text-sm">{change.reason}</div>
                                {change.field !== 'explanation' && (
                                  <div className="text-xs text-gray-500 mt-1">
                                    <span className="line-through text-red-600">
                                      {typeof change.originalValue === 'object'
                                        ? JSON.stringify(change.originalValue)
                                        : String(change.originalValue)}
                                    </span>
                                    {' → '}
                                    <span className="text-green-600">
                                      {typeof change.newValue === 'object'
                                        ? JSON.stringify(change.newValue)
                                        : String(change.newValue)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Preview Warning */}
                      {previewingQuestions.has(result.questionId) && (
                        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded">
                          <div className="flex items-center gap-2 text-yellow-800">
                            <AlertTriangle className="h-4 w-4" />
                            <span className="text-sm font-medium">Preview Mode Active</span>
                          </div>
                          <div className="text-xs text-yellow-700 mt-1">
                            The question in the main view is now showing the auto-edited version.
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}