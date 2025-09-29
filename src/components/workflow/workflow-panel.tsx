'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  CheckCircle,
  Clock,
  MessageCircle,
  User,
  ArrowRight,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import {
  QuestionStatus,
  StatusTransition,
  ReviewComment,
  ReviewAction,
  STATUS_COLORS,
  STATUS_DESCRIPTIONS,
} from '@/types/workflow';
import { Question } from '@/types/question';

interface WorkflowPanelProps {
  question: Question;
  onStatusChange: (newStatus: QuestionStatus, comment?: string) => Promise<void>;
  onAddComment: (comment: string) => Promise<void>;
}

export function WorkflowPanel({ question, onStatusChange, onAddComment }: WorkflowPanelProps) {
  const [availableTransitions, setAvailableTransitions] = useState<StatusTransition[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [reviewHistory, setReviewHistory] = useState<ReviewAction[]>([]);
  const [newComment, setNewComment] = useState('');
  const [selectedTransition, setSelectedTransition] = useState<QuestionStatus | null>(null);
  const [transitionComment, setTransitionComment] = useState('');
  const [showTransitionDialog, setShowTransitionDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchWorkflowData();
  }, [question.id]);

  const fetchWorkflowData = async () => {
    try {
      // Fetch available transitions
      const transitionsResponse = await fetch(`/api/workflow/transitions?status=${question.status}`);
      const transitionsResult = await transitionsResponse.json();
      if (transitionsResult.success) {
        setAvailableTransitions(transitionsResult.data);
      }

      // Fetch review comments
      const commentsResponse = await fetch(`/api/workflow/comments/${question.id}`);
      const commentsResult = await commentsResponse.json();
      if (commentsResult.success) {
        setComments(commentsResult.data);
      }

      // Fetch review history
      const historyResponse = await fetch(`/api/workflow/history/${question.id}`);
      const historyResult = await historyResponse.json();
      if (historyResult.success) {
        setReviewHistory(historyResult.data);
      }
    } catch (error) {
      console.error('Error fetching workflow data:', error);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    setLoading(true);
    try {
      await onAddComment(newComment.trim());
      setNewComment('');
      await fetchWorkflowData(); // Refresh comments
    } finally {
      setLoading(false);
    }
  };

  const handleStatusTransition = async () => {
    if (!selectedTransition) return;

    setLoading(true);
    try {
      await onStatusChange(selectedTransition, transitionComment.trim() || undefined);
      setShowTransitionDialog(false);
      setSelectedTransition(null);
      setTransitionComment('');
      await fetchWorkflowData(); // Refresh data
    } finally {
      setLoading(false);
    }
  };

  const openTransitionDialog = (status: QuestionStatus) => {
    setSelectedTransition(status);
    setShowTransitionDialog(true);
  };

  const getStatusBadge = (status: QuestionStatus) => (
    <Badge className={STATUS_COLORS[status]} variant="secondary">
      {status.replace('_', ' ').toUpperCase()}
    </Badge>
  );

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Current Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Current Status</span>
            {getStatusBadge(question.status)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 mb-4">
            {STATUS_DESCRIPTIONS[question.status]}
          </p>

          {availableTransitions.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Available Actions:</Label>
              <div className="flex flex-wrap gap-2">
                {availableTransitions.map((transition) => (
                  <Button
                    key={transition.to}
                    variant="outline"
                    size="sm"
                    onClick={() => openTransitionDialog(transition.to)}
                    className="flex items-center gap-2"
                  >
                    <ArrowRight className="h-3 w-3" />
                    {transition.description}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Comment */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4" />
            Add Review Comment
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Add a comment or feedback..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
          />
          <Button
            onClick={handleAddComment}
            disabled={!newComment.trim() || loading}
            size="sm"
          >
            Add Comment
          </Button>
        </CardContent>
      </Card>

      {/* Review Comments */}
      {comments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Review Comments ({comments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-48">
              <div className="space-y-3">
                {comments.map((comment) => (
                  <div key={comment.id} className="border rounded-lg p-3">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        <span className="font-medium text-sm">{comment.userName}</span>
                        {comment.status && (
                          <>
                            <ArrowRight className="h-3 w-3 text-gray-400" />
                            {getStatusBadge(comment.status)}
                          </>
                        )}
                      </div>
                      <span className="text-xs text-gray-500">
                        {formatDate(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm">{comment.comment}</p>
                    {comment.isResolved && (
                      <div className="mt-2">
                        <Badge variant="outline" className="text-green-600">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Resolved
                        </Badge>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Review History */}
      {reviewHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Review History
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-40">
              <div className="space-y-3">
                {reviewHistory.map((action, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="mt-1">
                      {action.type === 'status_change' && (
                        <ArrowRight className="h-4 w-4 text-blue-500" />
                      )}
                      {action.type === 'comment' && (
                        <MessageCircle className="h-4 w-4 text-green-500" />
                      )}
                      {action.type === 'approve' && (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      )}
                      {action.type === 'reject' && (
                        <AlertTriangle className="h-4 w-4 text-red-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">{action.userName}</span>
                        {action.status && (
                          <>
                            <span className="text-xs text-gray-500">changed status to</span>
                            {getStatusBadge(action.status)}
                          </>
                        )}
                        <span className="text-xs text-gray-500 ml-auto">
                          {formatDate(action.timestamp)}
                        </span>
                      </div>
                      {action.comment && (
                        <p className="text-sm text-gray-600">{action.comment}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Status Transition Dialog */}
      <Dialog open={showTransitionDialog} onOpenChange={setShowTransitionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Change Status to {selectedTransition && getStatusBadge(selectedTransition)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>Current:</span>
              {getStatusBadge(question.status)}
              <ArrowRight className="h-4 w-4" />
              <span>New:</span>
              {selectedTransition && getStatusBadge(selectedTransition)}
            </div>
            <div>
              <Label htmlFor="transition-comment">Comment (optional)</Label>
              <Textarea
                id="transition-comment"
                placeholder="Add a reason for this status change..."
                value={transitionComment}
                onChange={(e) => setTransitionComment(e.target.value)}
                rows={3}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowTransitionDialog(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleStatusTransition}
              disabled={loading}
            >
              {loading ? 'Updating...' : 'Update Status'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}