import { adminDb, isFirebaseConfigured } from '@/lib/firebase/admin';
import {
  ReviewComment,
  ReviewAction,
  BulkReviewAction,
  StatusTransition,
  QuestionStatus,
  DEFAULT_WORKFLOW_RULES,
  WorkflowStats,
  ReviewAssignment,
} from '@/types/workflow';
import { Question } from '@/types/question';
import { QuestionService } from './question-service';

export class WorkflowService {
  private db = adminDb();
  private useMockData = !isFirebaseConfigured();
  private questionService = new QuestionService();

  // Status transition methods
  async getAvailableTransitions(
    currentStatus: QuestionStatus,
    userRole: string = 'admin'
  ): Promise<StatusTransition[]> {
    return DEFAULT_WORKFLOW_RULES.filter(
      transition =>
        transition.from === currentStatus &&
        transition.allowedRoles.includes(userRole)
    );
  }

  async transitionQuestionStatus(
    questionId: string,
    newStatus: QuestionStatus,
    userId: string = 'admin',
    userName: string = 'System',
    comment?: string
  ): Promise<boolean> {
    try {
      // Update the question status
      await this.questionService.updateQuestion(questionId, {
        status: newStatus,
        updatedBy: userId,
      });

      // Log the status change
      await this.logReviewAction(questionId, {
        type: 'status_change',
        status: newStatus,
        comment,
        userId,
        userName,
        timestamp: new Date(),
      });

      return true;
    } catch (error) {
      console.error('Error transitioning question status:', error);
      return false;
    }
  }

  async bulkStatusTransition(bulkAction: BulkReviewAction): Promise<{
    successCount: number;
    errorCount: number;
    errors: string[];
  }> {
    const result = {
      successCount: 0,
      errorCount: 0,
      errors: [] as string[],
    };

    for (const questionId of bulkAction.questionIds) {
      try {
        if (bulkAction.action.status) {
          const success = await this.transitionQuestionStatus(
            questionId,
            bulkAction.action.status,
            bulkAction.action.userId,
            bulkAction.action.userName,
            bulkAction.reason
          );

          if (success) {
            result.successCount++;
          } else {
            result.errorCount++;
            result.errors.push(`Failed to update question ${questionId}`);
          }
        }
      } catch (error) {
        result.errorCount++;
        result.errors.push(`Error updating question ${questionId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return result;
  }

  // Review comment methods
  async addReviewComment(comment: Omit<ReviewComment, 'id' | 'createdAt' | 'isResolved'>): Promise<string> {
    if (this.useMockData || !this.db) {
      // Mock implementation
      const commentId = `comment_${Date.now()}`;
      console.log('Mock: Added review comment', commentId);
      return commentId;
    }

    try {
      const commentData = {
        ...comment,
        createdAt: new Date(),
        isResolved: false,
      };

      const docRef = await this.db.collection('reviewComments').add(commentData);
      return docRef.id;
    } catch (error) {
      console.error('Error adding review comment:', error);
      throw error;
    }
  }

  async getReviewComments(questionId: string): Promise<ReviewComment[]> {
    if (this.useMockData || !this.db) {
      // Mock implementation
      return [
        {
          id: 'comment_1',
          questionId,
          userId: 'reviewer1',
          userName: 'John Reviewer',
          comment: 'This question needs clarification in option B.',
          createdAt: new Date(),
          isResolved: false,
        },
        {
          id: 'comment_2',
          questionId,
          userId: 'admin',
          userName: 'Admin User',
          comment: 'Fixed the issue with option B.',
          status: 'approved',
          createdAt: new Date(),
          isResolved: true,
          parentId: 'comment_1',
        },
      ];
    }

    try {
      const snapshot = await this.db
        .collection('reviewComments')
        .where('questionId', '==', questionId)
        .orderBy('createdAt', 'asc')
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      })) as ReviewComment[];
    } catch (error) {
      console.error('Error getting review comments:', error);
      return [];
    }
  }

  async resolveComment(commentId: string, userId: string): Promise<boolean> {
    if (this.useMockData || !this.db) {
      console.log('Mock: Resolved comment', commentId);
      return true;
    }

    try {
      await this.db.collection('reviewComments').doc(commentId).update({
        isResolved: true,
        resolvedBy: userId,
        resolvedAt: new Date(),
      });
      return true;
    } catch (error) {
      console.error('Error resolving comment:', error);
      return false;
    }
  }

  // Review action logging
  private async logReviewAction(questionId: string, action: ReviewAction): Promise<void> {
    if (this.useMockData || !this.db) {
      console.log('Mock: Logged review action', action);
      return;
    }

    try {
      await this.db.collection('reviewActions').add({
        questionId,
        ...action,
      });
    } catch (error) {
      console.error('Error logging review action:', error);
    }
  }

  async getReviewHistory(questionId: string): Promise<ReviewAction[]> {
    if (this.useMockData || !this.db) {
      return [
        {
          type: 'status_change',
          status: 'in_review',
          userId: 'author1',
          userName: 'Question Author',
          timestamp: new Date(Date.now() - 86400000), // 1 day ago
        },
        {
          type: 'comment',
          comment: 'Please check grammar in option C',
          userId: 'reviewer1',
          userName: 'John Reviewer',
          timestamp: new Date(Date.now() - 43200000), // 12 hours ago
        },
        {
          type: 'status_change',
          status: 'approved',
          userId: 'reviewer1',
          userName: 'John Reviewer',
          timestamp: new Date(),
        },
      ];
    }

    try {
      const snapshot = await this.db
        .collection('reviewActions')
        .where('questionId', '==', questionId)
        .orderBy('timestamp', 'desc')
        .get();

      return snapshot.docs.map(doc => ({
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date(),
      })) as ReviewAction[];
    } catch (error) {
      console.error('Error getting review history:', error);
      return [];
    }
  }

  // Workflow statistics
  async getWorkflowStats(): Promise<WorkflowStats> {
    try {
      const questions = await this.questionService.getQuestions();

      const stats: WorkflowStats = {
        totalQuestions: questions.length,
        byStatus: {
          draft: 0,
          in_review: 0,
          approved: 0,
          published: 0,
          archived: 0,
        },
        avgReviewTime: 0,
        pendingReviews: 0,
        overdueReviews: 0,
      };

      let totalReviewTime = 0;
      let reviewedQuestions = 0;

      for (const question of questions) {
        stats.byStatus[question.status]++;

        if (question.status === 'in_review') {
          stats.pendingReviews++;

          // Check if overdue (more than 3 days in review)
          const daysSinceUpdate = (Date.now() - question.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
          if (daysSinceUpdate > 3) {
            stats.overdueReviews++;
          }
        }

        // Calculate average review time for completed reviews
        if (['approved', 'published'].includes(question.status) && question.createdAt && question.updatedAt) {
          const reviewTime = (question.updatedAt.getTime() - question.createdAt.getTime()) / (1000 * 60 * 60 * 24);
          totalReviewTime += reviewTime;
          reviewedQuestions++;
        }
      }

      stats.avgReviewTime = reviewedQuestions > 0 ? totalReviewTime / reviewedQuestions : 0;

      return stats;
    } catch (error) {
      console.error('Error getting workflow stats:', error);
      return {
        totalQuestions: 0,
        byStatus: { draft: 0, in_review: 0, approved: 0, published: 0, archived: 0 },
        avgReviewTime: 0,
        pendingReviews: 0,
        overdueReviews: 0,
      };
    }
  }

  // Review assignment methods
  async assignReviewer(assignment: Omit<ReviewAssignment, 'id' | 'assignedAt' | 'status'>): Promise<string> {
    if (this.useMockData || !this.db) {
      const assignmentId = `assignment_${Date.now()}`;
      console.log('Mock: Assigned reviewer', assignmentId);
      return assignmentId;
    }

    try {
      const assignmentData = {
        ...assignment,
        assignedAt: new Date(),
        status: 'pending' as const,
      };

      const docRef = await this.db.collection('reviewAssignments').add(assignmentData);

      // Update question to in_review status if not already
      await this.transitionQuestionStatus(
        assignment.questionId,
        'in_review',
        'system',
        'System',
        `Assigned to reviewer: ${assignment.reviewerName}`
      );

      return docRef.id;
    } catch (error) {
      console.error('Error assigning reviewer:', error);
      throw error;
    }
  }

  async getReviewAssignments(reviewerId?: string): Promise<ReviewAssignment[]> {
    if (this.useMockData || !this.db) {
      return [
        {
          id: 'assignment_1',
          questionId: 'EXAM_T1_L1_VOC_Q2',
          reviewerId: 'reviewer1',
          reviewerName: 'John Reviewer',
          assignedAt: new Date(),
          dueDate: new Date(Date.now() + 86400000 * 3), // 3 days from now
          status: 'pending',
          priority: 'medium',
        },
      ];
    }

    try {
      let query = this.db.collection('reviewAssignments');

      if (reviewerId) {
        query = query.where('reviewerId', '==', reviewerId);
      }

      const snapshot = await query.orderBy('assignedAt', 'desc').get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        assignedAt: doc.data().assignedAt?.toDate() || new Date(),
        dueDate: doc.data().dueDate?.toDate() || new Date(),
      })) as ReviewAssignment[];
    } catch (error) {
      console.error('Error getting review assignments:', error);
      return [];
    }
  }

  async updateAssignmentStatus(
    assignmentId: string,
    status: ReviewAssignment['status']
  ): Promise<boolean> {
    if (this.useMockData || !this.db) {
      console.log('Mock: Updated assignment status', assignmentId, status);
      return true;
    }

    try {
      await this.db.collection('reviewAssignments').doc(assignmentId).update({
        status,
        updatedAt: new Date(),
      });
      return true;
    } catch (error) {
      console.error('Error updating assignment status:', error);
      return false;
    }
  }
}