import { adminDb, isFirebaseConfigured } from '@/lib/firebase/admin';
import { Tag, TagStats, TagFormData } from '@/types/tag';
import { QuestionService } from './question-service';

export class TagService {
  private db = adminDb();
  private useMockData = !isFirebaseConfigured();
  private questionService = new QuestionService();

  async getTags(): Promise<Tag[]> {
    if (this.useMockData || !this.db) {
      // Mock implementation
      return [
        {
          id: 'tag_1',
          name: 'Present Perfect',
          description: 'Questions about present perfect tense',
          color: '#3b82f6',
          category: 'grammar',
          questionCount: 5,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'admin',
        },
        {
          id: 'tag_2',
          name: 'Business Vocabulary',
          description: 'Common business terms and phrases',
          color: '#22c55e',
          category: 'vocabulary',
          questionCount: 12,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'admin',
        },
        {
          id: 'tag_3',
          name: 'Listening Skills',
          description: 'Listening comprehension exercises',
          color: '#f97316',
          category: 'skill',
          questionCount: 8,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'admin',
        },
      ];
    }

    try {
      const snapshot = await this.db.collection('tags').orderBy('name', 'asc').get();
      const tags = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      })) as Tag[];

      // Calculate question count for each tag
      for (const tag of tags) {
        tag.questionCount = await this.getTagQuestionCount(tag.name);
      }

      return tags;
    } catch (error) {
      console.error('Error getting tags:', error);
      return [];
    }
  }

  async getTag(id: string): Promise<Tag | null> {
    if (this.useMockData || !this.db) {
      const tags = await this.getTags();
      return tags.find(tag => tag.id === id) || null;
    }

    try {
      const doc = await this.db.collection('tags').doc(id).get();
      if (!doc.exists) return null;

      const tag = {
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data()?.createdAt?.toDate() || new Date(),
        updatedAt: doc.data()?.updatedAt?.toDate() || new Date(),
      } as Tag;

      tag.questionCount = await this.getTagQuestionCount(tag.name);
      return tag;
    } catch (error) {
      console.error('Error getting tag:', error);
      return null;
    }
  }

  async createTag(tagData: TagFormData & { createdBy: string }): Promise<string> {
    if (this.useMockData || !this.db) {
      const tagId = `tag_${Date.now()}`;
      console.log('Mock: Created tag', tagId);
      return tagId;
    }

    try {
      // Check if tag with same name already exists
      const existingSnapshot = await this.db
        .collection('tags')
        .where('name', '==', tagData.name)
        .limit(1)
        .get();

      if (!existingSnapshot.empty) {
        throw new Error('Tag with this name already exists');
      }

      const docRef = await this.db.collection('tags').add({
        ...tagData,
        questionCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      return docRef.id;
    } catch (error) {
      console.error('Error creating tag:', error);
      throw error;
    }
  }

  async updateTag(id: string, tagData: Partial<TagFormData>): Promise<boolean> {
    if (this.useMockData || !this.db) {
      console.log('Mock: Updated tag', id);
      return true;
    }

    try {
      // If name is being updated, check if it already exists
      if (tagData.name) {
        const existingSnapshot = await this.db
          .collection('tags')
          .where('name', '==', tagData.name)
          .limit(1)
          .get();

        if (!existingSnapshot.empty && existingSnapshot.docs[0].id !== id) {
          throw new Error('Tag with this name already exists');
        }
      }

      await this.db.collection('tags').doc(id).update({
        ...tagData,
        updatedAt: new Date(),
      });

      return true;
    } catch (error) {
      console.error('Error updating tag:', error);
      throw error;
    }
  }

  async deleteTag(id: string): Promise<boolean> {
    if (this.useMockData || !this.db) {
      console.log('Mock: Deleted tag', id);
      return true;
    }

    try {
      const tag = await this.getTag(id);
      if (!tag) {
        throw new Error('Tag not found');
      }

      // Check if tag is being used by questions
      if (tag.questionCount && tag.questionCount > 0) {
        throw new Error(`Cannot delete tag "${tag.name}" as it is used by ${tag.questionCount} question(s). Remove the tag from all questions first.`);
      }

      await this.db.collection('tags').doc(id).delete();
      return true;
    } catch (error) {
      console.error('Error deleting tag:', error);
      throw error;
    }
  }

  private async getTagQuestionCount(tagName: string): Promise<number> {
    try {
      const questions = await this.questionService.getQuestions();
      return questions.filter(question =>
        question.tags && question.tags.includes(tagName)
      ).length;
    } catch (error) {
      console.error('Error getting tag question count:', error);
      return 0;
    }
  }

  async getTagStats(): Promise<TagStats> {
    try {
      const tags = await this.getTags();
      const stats: TagStats = {
        totalTags: tags.length,
        byCategory: {
          grammar: 0,
          vocabulary: 0,
          skill: 0,
          difficulty: 0,
          general: 0,
        },
        mostUsedTags: [],
        unusedTags: [],
      };

      for (const tag of tags) {
        if (tag.category) {
          stats.byCategory[tag.category]++;
        }

        if (tag.questionCount === 0) {
          stats.unusedTags.push(tag);
        }
      }

      // Sort tags by usage count and get top 10
      stats.mostUsedTags = tags
        .filter(tag => tag.questionCount && tag.questionCount > 0)
        .sort((a, b) => (b.questionCount || 0) - (a.questionCount || 0))
        .slice(0, 10)
        .map(tag => ({ tag, count: tag.questionCount || 0 }));

      return stats;
    } catch (error) {
      console.error('Error getting tag stats:', error);
      return {
        totalTags: 0,
        byCategory: { grammar: 0, vocabulary: 0, skill: 0, difficulty: 0, general: 0 },
        mostUsedTags: [],
        unusedTags: [],
      };
    }
  }

  async searchTags(query: string): Promise<Tag[]> {
    const tags = await this.getTags();
    if (!query) return tags;

    const lowercaseQuery = query.toLowerCase();
    return tags.filter(tag =>
      tag.name.toLowerCase().includes(lowercaseQuery) ||
      (tag.description && tag.description.toLowerCase().includes(lowercaseQuery))
    );
  }

  async bulkDeleteTags(tagIds: string[]): Promise<{
    successCount: number;
    errorCount: number;
    errors: string[];
  }> {
    const result = {
      successCount: 0,
      errorCount: 0,
      errors: [] as string[],
    };

    for (const tagId of tagIds) {
      try {
        await this.deleteTag(tagId);
        result.successCount++;
      } catch (error) {
        result.errorCount++;
        result.errors.push(`Failed to delete tag ${tagId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return result;
  }
}