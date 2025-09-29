import { Question } from './question';

export type QuestionStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived';

export interface StatusTransition {
  from: QuestionStatus;
  to: QuestionStatus;
  requiresApproval: boolean;
  allowedRoles: string[];
  description: string;
}

export interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  transitions: StatusTransition[];
}

export interface ReviewComment {
  id: string;
  questionId: string;
  userId: string;
  userName: string;
  comment: string;
  status?: QuestionStatus;
  createdAt: Date;
  isResolved: boolean;
  parentId?: string; // For replies
}

export interface ReviewAction {
  type: 'status_change' | 'comment' | 'approve' | 'reject' | 'request_changes';
  status?: QuestionStatus;
  comment?: string;
  userId: string;
  userName: string;
  timestamp: Date;
}

export interface BulkReviewAction {
  questionIds: string[];
  action: ReviewAction;
  reason?: string;
}

export const DEFAULT_WORKFLOW_RULES: StatusTransition[] = [
  // Draft transitions
  {
    from: 'draft',
    to: 'in_review',
    requiresApproval: false,
    allowedRoles: ['author', 'editor', 'admin'],
    description: 'Submit for review',
  },
  {
    from: 'draft',
    to: 'archived',
    requiresApproval: false,
    allowedRoles: ['author', 'admin'],
    description: 'Archive draft',
  },

  // In Review transitions
  {
    from: 'in_review',
    to: 'draft',
    requiresApproval: false,
    allowedRoles: ['author', 'reviewer', 'admin'],
    description: 'Send back to draft',
  },
  {
    from: 'in_review',
    to: 'approved',
    requiresApproval: true,
    allowedRoles: ['reviewer', 'admin'],
    description: 'Approve question',
  },
  {
    from: 'in_review',
    to: 'archived',
    requiresApproval: true,
    allowedRoles: ['reviewer', 'admin'],
    description: 'Reject and archive',
  },

  // Approved transitions
  {
    from: 'approved',
    to: 'published',
    requiresApproval: false,
    allowedRoles: ['editor', 'admin'],
    description: 'Publish question',
  },
  {
    from: 'approved',
    to: 'in_review',
    requiresApproval: false,
    allowedRoles: ['reviewer', 'admin'],
    description: 'Send back for review',
  },
  {
    from: 'approved',
    to: 'archived',
    requiresApproval: true,
    allowedRoles: ['admin'],
    description: 'Archive approved question',
  },

  // Published transitions
  {
    from: 'published',
    to: 'approved',
    requiresApproval: true,
    allowedRoles: ['editor', 'admin'],
    description: 'Unpublish question',
  },
  {
    from: 'published',
    to: 'archived',
    requiresApproval: true,
    allowedRoles: ['admin'],
    description: 'Archive published question',
  },

  // Archived transitions
  {
    from: 'archived',
    to: 'draft',
    requiresApproval: true,
    allowedRoles: ['admin'],
    description: 'Restore to draft',
  },
];

export const STATUS_COLORS: Record<QuestionStatus, string> = {
  draft: 'bg-gray-100 text-gray-800',
  in_review: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-blue-100 text-blue-800',
  published: 'bg-green-100 text-green-800',
  archived: 'bg-red-100 text-red-800',
};

export const STATUS_DESCRIPTIONS: Record<QuestionStatus, string> = {
  draft: 'Question is being created or edited',
  in_review: 'Question is under review by reviewers',
  approved: 'Question has been approved and ready for publication',
  published: 'Question is live and available to users',
  archived: 'Question is no longer active',
};

export interface WorkflowStats {
  totalQuestions: number;
  byStatus: Record<QuestionStatus, number>;
  avgReviewTime: number; // in days
  pendingReviews: number;
  overdueReviews: number;
}

export interface ReviewAssignment {
  id: string;
  questionId: string;
  reviewerId: string;
  reviewerName: string;
  assignedAt: Date;
  dueDate: Date;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
}