import { adminDb, isFirebaseConfigured } from '@/lib/firebase/admin';
import {
  QuestionHistoryEntry,
  HistoryChange,
  QuestionHistory,
  HistoryFilter,
  HistoryStats,
} from '@/types/history';
import { Question } from '@/types/question';

export class HistoryService {
  private db = adminDb();
  private useMockData = !isFirebaseConfigured();

  async recordHistory(entry: Omit<QuestionHistoryEntry, 'id' | 'timestamp'>): Promise<string> {
    if (this.useMockData || !this.db) {
      const historyId = `history_${Date.now()}`;
      console.log('Mock: Recorded history entry', historyId);
      return historyId;
    }

    try {
      const historyData = {
        ...entry,
        timestamp: new Date(),
      };

      const docRef = await this.db.collection('questionHistory').add(historyData);
      return docRef.id;
    } catch (error) {
      console.error('Error recording history:', error);
      throw error;
    }
  }

  async getQuestionHistory(questionId: string, filter?: HistoryFilter): Promise<QuestionHistoryEntry[]> {
    if (this.useMockData || !this.db) {
      return [
        {
          id: 'hist_1',
          questionId,
          action: 'created',
          timestamp: new Date(Date.now() - 86400000), // 1 day ago
          userId: 'admin',
          userName: 'Admin User',
        },
        {
          id: 'hist_2',
          questionId,
          action: 'updated',
          timestamp: new Date(Date.now() - 43200000), // 12 hours ago
          userId: 'admin',
          userName: 'Admin User',
          changes: [
            {
              field: 'questionText',
              previousValue: 'Old question text',
              newValue: 'Updated question text',
              fieldType: 'text',
            },
          ],
        },
        {
          id: 'hist_3',
          questionId,
          action: 'status_changed',
          timestamp: new Date(Date.now() - 21600000), // 6 hours ago
          userId: 'reviewer',
          userName: 'John Reviewer',
          changes: [
            {
              field: 'status',
              previousValue: 'draft',
              newValue: 'approved',
              fieldType: 'text',
            },
          ],
          comment: 'Question approved after review',
        },
      ];
    }

    try {
      let query = this.db
        .collection('questionHistory')
        .where('questionId', '==', questionId)
        .orderBy('timestamp', 'desc');

      if (filter?.action) {
        query = query.where('action', '==', filter.action);
      }

      if (filter?.userId) {
        query = query.where('userId', '==', filter.userId);
      }

      if (filter?.limit) {
        query = query.limit(filter.limit);
      }

      const snapshot = await query.get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date(),
      })) as QuestionHistoryEntry[];
    } catch (error) {
      console.error('Error getting question history:', error);
      return [];
    }
  }

  async getFullHistory(filter?: HistoryFilter): Promise<QuestionHistoryEntry[]> {
    if (this.useMockData || !this.db) {
      return [
        {
          id: 'hist_global_1',
          questionId: 'EXAM_T1_L1_VOC_Q1',
          action: 'created',
          timestamp: new Date(Date.now() - 172800000), // 2 days ago
          userId: 'admin',
          userName: 'Admin User',
        },
        {
          id: 'hist_global_2',
          questionId: 'EXAM_T1_L1_VOC_Q2',
          action: 'updated',
          timestamp: new Date(Date.now() - 86400000), // 1 day ago
          userId: 'author1',
          userName: 'Question Author',
          changes: [
            {
              field: 'options',
              previousValue: ['A', 'B', 'C', 'D'],
              newValue: ['Option A', 'Option B', 'Option C', 'Option D'],
              fieldType: 'array',
            },
          ],
        },
      ];
    }

    try {
      let query = this.db.collection('questionHistory').orderBy('timestamp', 'desc');

      if (filter?.action) {
        query = query.where('action', '==', filter.action);
      }

      if (filter?.userId) {
        query = query.where('userId', '==', filter.userId);
      }

      if (filter?.limit) {
        query = query.limit(filter.limit);
      }

      const snapshot = await query.get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: doc.data().timestamp?.toDate() || new Date(),
      })) as QuestionHistoryEntry[];
    } catch (error) {
      console.error('Error getting full history:', error);
      return [];
    }
  }

  async getHistoryStats(): Promise<HistoryStats> {
    try {
      const history = await this.getFullHistory({ limit: 1000 });

      const stats: HistoryStats = {
        totalEntries: history.length,
        byAction: {
          created: 0,
          updated: 0,
          status_changed: 0,
          tag_added: 0,
          tag_removed: 0,
          deleted: 0,
          restored: 0,
        },
        byUser: [],
        recentActivity: history.slice(0, 10),
        mostModifiedQuestions: [],
      };

      // Count by action
      const userCounts: Record<string, { userId: string; userName: string; count: number }> = {};
      const questionCounts: Record<string, number> = {};

      for (const entry of history) {
        stats.byAction[entry.action]++;

        // Count by user
        const userKey = entry.userId;
        if (!userCounts[userKey]) {
          userCounts[userKey] = {
            userId: entry.userId,
            userName: entry.userName,
            count: 0,
          };
        }
        userCounts[userKey].count++;

        // Count by question
        questionCounts[entry.questionId] = (questionCounts[entry.questionId] || 0) + 1;
      }

      stats.byUser = Object.values(userCounts)
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      stats.mostModifiedQuestions = Object.entries(questionCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([questionId, changeCount]) => ({ questionId, changeCount }));

      return stats;
    } catch (error) {
      console.error('Error getting history stats:', error);
      return {
        totalEntries: 0,
        byAction: {
          created: 0,
          updated: 0,
          status_changed: 0,
          tag_added: 0,
          tag_removed: 0,
          deleted: 0,
          restored: 0,
        },
        byUser: [],
        recentActivity: [],
        mostModifiedQuestions: [],
      };
    }
  }

  // Helper method to create history entry for question changes
  createQuestionChangeHistory(
    questionId: string,
    oldQuestion: Question | null,
    newQuestion: Question,
    userId: string = 'admin',
    userName: string = 'System',
    comment?: string
  ): Omit<QuestionHistoryEntry, 'id' | 'timestamp'> {
    const changes: HistoryChange[] = [];
    let action: QuestionHistoryEntry['action'] = 'updated';

    if (!oldQuestion) {
      action = 'created';
    } else {
      // Compare fields and record changes
      const fieldsToTrack: Array<{ key: keyof Question; type: HistoryChange['fieldType'] }> = [
        { key: 'questionText', type: 'text' },
        { key: 'options', type: 'array' },
        { key: 'correctAnswerIndex', type: 'number' },
        { key: 'explanation', type: 'text' },
        { key: 'tags', type: 'array' },
        { key: 'difficultyLevel', type: 'number' },
        { key: 'questionType', type: 'text' },
        { key: 'status', type: 'text' },
      ];

      for (const field of fieldsToTrack) {
        const oldValue = oldQuestion[field.key];
        const newValue = newQuestion[field.key];

        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          changes.push({
            field: field.key,
            previousValue: oldValue,
            newValue: newValue,
            fieldType: field.type,
          });

          // Special handling for status changes
          if (field.key === 'status') {
            action = 'status_changed';
          }
        }
      }
    }

    return {
      questionId,
      action,
      userId,
      userName,
      changes: changes.length > 0 ? changes : undefined,
      comment,
    };
  }

  // Helper method to create tag history entries
  createTagHistory(
    questionId: string,
    action: 'tag_added' | 'tag_removed',
    tagName: string,
    userId: string = 'admin',
    userName: string = 'System'
  ): Omit<QuestionHistoryEntry, 'id' | 'timestamp'> {
    return {
      questionId,
      action,
      userId,
      userName,
      metadata: { tagName },
    };
  }
}