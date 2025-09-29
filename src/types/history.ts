export interface QuestionHistoryEntry {
  id: string;
  questionId: string;
  action: 'created' | 'updated' | 'status_changed' | 'tag_added' | 'tag_removed' | 'deleted' | 'restored';
  timestamp: Date;
  userId: string;
  userName: string;
  changes?: HistoryChange[];
  comment?: string;
  metadata?: Record<string, any>;
}

export interface HistoryChange {
  field: string;
  previousValue: any;
  newValue: any;
  fieldType?: 'text' | 'array' | 'number' | 'boolean' | 'object';
}

export interface QuestionHistory {
  questionId: string;
  entries: QuestionHistoryEntry[];
  totalChanges: number;
  lastModified: Date;
  createdBy: string;
  lastModifiedBy: string;
}

export interface HistoryFilter {
  action?: QuestionHistoryEntry['action'];
  userId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  limit?: number;
}

export interface HistoryStats {
  totalEntries: number;
  byAction: Record<QuestionHistoryEntry['action'], number>;
  byUser: Array<{ userId: string; userName: string; count: number }>;
  recentActivity: QuestionHistoryEntry[];
  mostModifiedQuestions: Array<{ questionId: string; changeCount: number }>;
}