import { Question, ExamSet, DailySet, AdminLog } from './index';

export type FirebaseQuestion = Omit<Question, 'id'>;
export type FirebaseExamSet = Omit<ExamSet, 'id'>;
export type FirebaseDailySet = Omit<DailySet, 'id'>;
export type FirebaseAdminLog = Omit<AdminLog, 'id'>;

export interface FirebaseCollections {
  examQuestions: FirebaseQuestion;
  practiceQuestions: FirebaseQuestion;
  examSets: FirebaseExamSet;
  dailySets: FirebaseDailySet;
  adminLogs: FirebaseAdminLog;
}