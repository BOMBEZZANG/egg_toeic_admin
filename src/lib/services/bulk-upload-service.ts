import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import {
  BulkUploadResult,
  BulkUploadError,
  BulkUploadPreview,
  FieldMapping,
  BulkUploadOptions,
  FileType,
  FIELD_MAPPINGS,
  REQUIRED_FIELDS,
  SUPPORTED_FILE_TYPES,
} from '@/types/bulk-upload';
import { Question } from '@/types/question';
import { QuestionService } from './question-service';
import { questionSchema } from '@/lib/validations/question';

export class BulkUploadService {
  private questionService = new QuestionService();

  async parseFile(file: File): Promise<{ data: any[]; headers: string[]; fileType: FileType }> {
    const fileType = this.detectFileType(file);

    switch (fileType) {
      case 'excel':
        return this.parseExcelFile(file);
      case 'csv':
        return this.parseCsvFile(file);
      case 'json':
        return this.parseJsonFile(file);
      default:
        throw new Error(`Unsupported file type: ${file.type}`);
    }
  }

  async generatePreview(file: File): Promise<BulkUploadPreview> {
    const { data, headers } = await this.parseFile(file);

    // Take first 5 rows as sample
    const sampleData = data.slice(0, 5);

    // Generate field mapping suggestions
    const mappingSuggestions = this.generateFieldMappings(headers);

    return {
      headers,
      sampleData,
      totalRows: data.length,
      mappingSuggestions,
    };
  }

  async processUpload(
    file: File,
    mappings: { [sourceField: string]: string },
    options: BulkUploadOptions
  ): Promise<BulkUploadResult> {
    const result: BulkUploadResult = {
      success: false,
      totalProcessed: 0,
      successCount: 0,
      errorCount: 0,
      errors: [],
      duplicates: 0,
      skipped: 0,
    };

    try {
      const { data } = await this.parseFile(file);
      result.totalProcessed = data.length;

      const processedQuestions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[] = [];

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        const rowNumber = i + 2; // Account for header row

        try {
          const question = this.transformRowToQuestion(row, mappings, options);

          // Validate the question
          const validationResult = questionSchema.safeParse(question);

          if (!validationResult.success) {
            result.errors.push({
              row: rowNumber,
              message: `Validation failed: ${validationResult.error.issues.map(issue => issue.message).join(', ')}`,
              data: row,
            });
            result.errorCount++;

            if (!options.skipErrors) {
              break;
            }
            continue;
          }

          // Check for duplicates if needed
          if (options.skipDuplicates) {
            const isDuplicate = await this.checkForDuplicate(validationResult.data);
            if (isDuplicate) {
              result.duplicates++;
              continue;
            }
          }

          processedQuestions.push(validationResult.data);

        } catch (error) {
          result.errors.push({
            row: rowNumber,
            message: error instanceof Error ? error.message : 'Unknown error processing row',
            data: row,
          });
          result.errorCount++;

          if (!options.skipErrors) {
            break;
          }
        }
      }

      // Import the valid questions
      if (processedQuestions.length > 0 && options.mode === 'import') {
        const importResult = await this.importQuestions(processedQuestions);
        result.successCount = importResult.successCount;
        result.errorCount += importResult.errorCount;
        result.errors.push(...importResult.errors);
      } else if (options.mode === 'preview') {
        result.successCount = processedQuestions.length;
      }

      result.success = result.successCount > 0 || result.errorCount === 0;

    } catch (error) {
      result.errors.push({
        row: 0,
        message: error instanceof Error ? error.message : 'Failed to process file',
      });
      result.errorCount++;
    }

    return result;
  }

  private detectFileType(file: File): FileType {
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();

    if (SUPPORTED_FILE_TYPES.excel.includes(extension)) return 'excel';
    if (SUPPORTED_FILE_TYPES.csv.includes(extension)) return 'csv';
    if (SUPPORTED_FILE_TYPES.json.includes(extension)) return 'json';

    throw new Error(`Unsupported file extension: ${extension}`);
  }

  private async parseExcelFile(file: File): Promise<{ data: any[]; headers: string[]; fileType: FileType }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

          const headers = jsonData[0] as string[];
          const rows = jsonData.slice(1).filter(row => row.some(cell => cell !== null && cell !== ''));

          // Convert array rows to objects
          const rowData = rows.map(row => {
            const obj: any = {};
            headers.forEach((header, index) => {
              obj[header] = row[index] || '';
            });
            return obj;
          });

          resolve({ data: rowData, headers, fileType: 'excel' });
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read Excel file'));
      reader.readAsArrayBuffer(file);
    });
  }

  private async parseCsvFile(file: File): Promise<{ data: any[]; headers: string[]; fileType: FileType }> {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const headers = results.meta.fields || [];
          const data = results.data.filter((row: any) =>
            Object.values(row).some(value => value !== null && value !== '')
          );

          if (results.errors.length > 0) {
            reject(new Error(`CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`));
            return;
          }

          resolve({ data, headers, fileType: 'csv' });
        },
        error: (error) => reject(error),
      });
    });
  }

  private async parseJsonFile(file: File): Promise<{ data: any[]; headers: string[]; fileType: FileType }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const jsonData = JSON.parse(e.target?.result as string);

          let data: any[];
          if (Array.isArray(jsonData)) {
            data = jsonData;
          } else if (jsonData.questions && Array.isArray(jsonData.questions)) {
            data = jsonData.questions;
          } else {
            throw new Error('JSON file must contain an array of questions or an object with a "questions" array');
          }

          // Extract headers from first object
          const headers = data.length > 0 ? Object.keys(data[0]) : [];

          resolve({ data, headers, fileType: 'json' });
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read JSON file'));
      reader.readAsText(file);
    });
  }

  private generateFieldMappings(headers: string[]): FieldMapping[] {
    const mappings: FieldMapping[] = [];
    const allFields = [...REQUIRED_FIELDS, 'option1', 'option2', 'option3', 'option4', 'mode', 'difficultyLevel', 'grammarPoint', 'explanation', 'tags', 'testNumber', 'status'];

    // Check each field
    for (const targetField of allFields) {
      if (!(targetField in FIELD_MAPPINGS)) continue;

      const possibleMatches = FIELD_MAPPINGS[targetField as keyof typeof FIELD_MAPPINGS];
      let bestMatch = '';
      let confidence = 0;

      for (const header of headers) {
        const headerLower = header.toLowerCase().replace(/[^a-z0-9]/g, '');

        for (const possible of possibleMatches) {
          const possibleLower = possible.toLowerCase().replace(/[^a-z0-9]/g, '');

          if (headerLower === possibleLower) {
            bestMatch = header;
            confidence = 1.0;
            break;
          } else if (headerLower.includes(possibleLower) || possibleLower.includes(headerLower)) {
            if (confidence < 0.8) {
              bestMatch = header;
              confidence = 0.8;
            }
          }
        }

        if (confidence === 1.0) break;
      }

      if (confidence > 0.5) {
        mappings.push({
          sourceField: bestMatch,
          targetField: targetField,
          required: REQUIRED_FIELDS.includes(targetField as any),
          confidence,
        });
      }
    }

    return mappings;
  }

  private transformRowToQuestion(
    row: any,
    mappings: { [sourceField: string]: string },
    options: BulkUploadOptions
  ): Omit<Question, 'id' | 'createdAt' | 'updatedAt'> {
    const question: any = {
      mode: options.defaultMode,
      difficultyLevel: options.defaultDifficulty,
      status: options.defaultStatus,
      testNumber: options.testNumber,
      tags: options.tags || [],
      createdBy: 'bulk_import',
      updatedBy: 'bulk_import',
      version: 1,
    };

    // Map fields based on provided mappings
    for (const [sourceField, targetField] of Object.entries(mappings)) {
      if (sourceField && targetField && row[sourceField] !== undefined) {
        let value = row[sourceField];

        // Special handling for specific fields
        switch (targetField) {
          case 'options':
            question.options = this.parseOptions(value, row, mappings);
            break;
          case 'correctAnswerIndex':
            question.correctAnswerIndex = parseInt(value) || 0;
            break;
          case 'difficultyLevel':
            question.difficultyLevel = parseInt(value) || options.defaultDifficulty;
            break;
          case 'tags':
            question.tags = this.parseTags(value);
            break;
          case 'testNumber':
            question.testNumber = parseInt(value) || options.testNumber;
            break;
          default:
            question[targetField] = value;
        }
      }
    }

    return question;
  }

  private parseOptions(value: any, row: any, mappings: { [sourceField: string]: string }): string[] {
    if (Array.isArray(value)) {
      return value.map(String);
    }

    if (typeof value === 'string') {
      // Try to parse as JSON first
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          return parsed.map(String);
        }
      } catch {
        // If not JSON, split by common delimiters
        const options = value.split(/[;|,\n]/).map((opt: string) => opt.trim()).filter(Boolean);
        if (options.length >= 2) {
          return options;
        }
      }
    }

    // Check if options are in separate columns (option1, option2, etc.)
    const separateOptions: string[] = [];
    const optionKeys = ['option1', 'option2', 'option3', 'option4', 'option5'];

    for (const optionKey of optionKeys) {
      // Find the source field that maps to this option or check direct key
      const sourceField = Object.keys(mappings).find(key => mappings[key] === optionKey) || optionKey;

      if (row[sourceField] && String(row[sourceField]).trim()) {
        separateOptions.push(String(row[sourceField]).trim());
      }
    }

    if (separateOptions.length >= 2) {
      return separateOptions;
    }

    throw new Error('Options must be an array of at least 2 choices');
  }

  private parseTags(value: any): string[] {
    if (Array.isArray(value)) {
      return value.map(String);
    }

    if (typeof value === 'string' && value.trim()) {
      return value.split(',').map(tag => tag.trim()).filter(Boolean);
    }

    return [];
  }

  private async checkForDuplicate(question: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>): Promise<boolean> {
    try {
      const existingQuestions = await this.questionService.getQuestions({
        search: question.questionText.substring(0, 50), // Search by first 50 characters
      });

      return existingQuestions.some(existing =>
        existing.questionText.toLowerCase().trim() === question.questionText.toLowerCase().trim()
      );
    } catch {
      return false; // If search fails, assume no duplicate
    }
  }

  private async importQuestions(questions: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<{
    successCount: number;
    errorCount: number;
    errors: BulkUploadError[];
  }> {
    const result = {
      successCount: 0,
      errorCount: 0,
      errors: [] as BulkUploadError[],
    };

    for (let i = 0; i < questions.length; i++) {
      try {
        await this.questionService.createQuestion(questions[i]);
        result.successCount++;
      } catch (error) {
        result.errorCount++;
        result.errors.push({
          row: i + 1,
          message: error instanceof Error ? error.message : 'Failed to create question',
          data: questions[i],
        });
      }
    }

    return result;
  }
}