export interface Tag {
  id: string;
  name: string;
  description?: string;
  color?: string;
  category?: 'grammar' | 'vocabulary' | 'skill' | 'difficulty' | 'general';
  questionCount?: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

export interface TagStats {
  totalTags: number;
  byCategory: Record<Tag['category'], number>;
  mostUsedTags: Array<{ tag: Tag; count: number }>;
  unusedTags: Tag[];
}

export interface TagFormData {
  name: string;
  description?: string;
  color?: string;
  category: Tag['category'];
}

export const TAG_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#6b7280', // gray
  '#84cc16', // lime
] as const;

export const TAG_CATEGORIES: Array<{ value: Tag['category']; label: string }> = [
  { value: 'grammar', label: 'Grammar' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'skill', label: 'Skill' },
  { value: 'difficulty', label: 'Difficulty' },
  { value: 'general', label: 'General' },
] as const;