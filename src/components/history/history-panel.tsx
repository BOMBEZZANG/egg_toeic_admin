'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Clock,
  User,
  Plus,
  Edit,
  ArrowRight,
  Tag,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { QuestionHistoryEntry, HistoryChange } from '@/types/history';
import { Question } from '@/types/question';

interface HistoryPanelProps {
  question: Question;
}

export function HistoryPanel({ question }: HistoryPanelProps) {
  const [history, setHistory] = useState<QuestionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, [question.id]);

  const fetchHistory = async () => {
    try {
      const response = await fetch(`/api/history?questionId=${question.id}`);
      const result = await response.json();
      if (result.success) {
        setHistory(result.data);
      }
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (action: QuestionHistoryEntry['action']) => {
    switch (action) {
      case 'created':
        return <Plus className="h-4 w-4 text-green-500" />;
      case 'updated':
        return <Edit className="h-4 w-4 text-blue-500" />;
      case 'status_changed':
        return <ArrowRight className="h-4 w-4 text-orange-500" />;
      case 'tag_added':
      case 'tag_removed':
        return <Tag className="h-4 w-4 text-purple-500" />;
      case 'deleted':
        return <Trash2 className="h-4 w-4 text-red-500" />;
      case 'restored':
        return <RotateCcw className="h-4 w-4 text-green-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getActionText = (action: QuestionHistoryEntry['action']) => {
    switch (action) {
      case 'created':
        return 'Created question';
      case 'updated':
        return 'Updated question';
      case 'status_changed':
        return 'Changed status';
      case 'tag_added':
        return 'Added tag';
      case 'tag_removed':
        return 'Removed tag';
      case 'deleted':
        return 'Deleted question';
      case 'restored':
        return 'Restored question';
      default:
        return 'Modified question';
    }
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString();
  };

  const renderChange = (change: HistoryChange) => {
    const { field, previousValue, newValue, fieldType } = change;

    let previousDisplay = String(previousValue || 'None');
    let newDisplay = String(newValue || 'None');

    if (fieldType === 'array') {
      previousDisplay = Array.isArray(previousValue)
        ? previousValue.join(', ')
        : 'None';
      newDisplay = Array.isArray(newValue)
        ? newValue.join(', ')
        : 'None';
    }

    return (
      <div key={field} className="text-xs bg-gray-50 rounded p-2 mt-2">
        <div className="font-medium text-gray-700 mb-1">
          {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
        </div>
        <div className="flex items-center gap-2 text-gray-600">
          <span className="truncate max-w-[100px]" title={previousDisplay}>
            {previousDisplay}
          </span>
          <ArrowRight className="h-3 w-3 text-gray-400" />
          <span className="truncate max-w-[100px]" title={newDisplay}>
            {newDisplay}
          </span>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Question History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32">
            <div>Loading history...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Question History ({history.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No history available for this question.
          </div>
        ) : (
          <ScrollArea className="h-96">
            <div className="space-y-4">
              {history.map((entry, index) => (
                <div key={entry.id} className="relative">
                  {index < history.length - 1 && (
                    <div className="absolute left-4 top-8 bottom-0 w-px bg-gray-200" />
                  )}

                  <div className="flex gap-3">
                    <div className="mt-1 bg-white border rounded-full p-1">
                      {getActionIcon(entry.action)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium">
                          {getActionText(entry.action)}
                        </span>
                        {entry.action === 'tag_added' || entry.action === 'tag_removed' ? (
                          <Badge variant="outline" className="text-xs">
                            {entry.metadata?.tagName}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-600 mb-2">
                        <User className="h-3 w-3" />
                        <span>{entry.userName}</span>
                        <span>•</span>
                        <span>{formatDate(entry.timestamp)}</span>
                      </div>

                      {entry.comment && (
                        <div className="text-sm text-gray-700 mb-2 bg-blue-50 rounded p-2">
                          "{entry.comment}"
                        </div>
                      )}

                      {entry.changes && entry.changes.length > 0 && (
                        <div className="space-y-1">
                          {entry.changes.map(renderChange)}
                        </div>
                      )}
                    </div>
                  </div>

                  {index < history.length - 1 && (
                    <Separator className="mt-4" />
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}