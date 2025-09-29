import { NextRequest, NextResponse } from 'next/server';
import { QuestionService } from '@/lib/services/question-service';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

const questionService = new QuestionService();

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    let questions: any[] = [];

    // Parse file based on type
    if (file.name.endsWith('.xlsx')) {
      questions = await parseExcel(file);
    } else if (file.name.endsWith('.json')) {
      questions = await parseJSON(file);
    } else if (file.name.endsWith('.csv')) {
      questions = await parseCSV(file);
    } else {
      return NextResponse.json(
        { success: false, error: 'Unsupported file format' },
        { status: 400 }
      );
    }

    // Add default metadata to each question
    const questionsWithMetadata = questions.map(question => ({
      ...question,
      createdBy: 'admin', // TODO: Get from auth context
      updatedBy: 'admin',
    }));

    // Import questions
    const result = await questionService.bulkImport(questionsWithMetadata);

    return NextResponse.json({
      success: true,
      data: result,
      message: `Import completed: ${result.success} successful, ${result.failed} failed`,
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to import questions',
      },
      { status: 500 }
    );
  }
}

async function parseExcel(file: File): Promise<any[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer);
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(worksheet);

  return jsonData.map(transformExcelRow);
}

async function parseJSON(file: File): Promise<any[]> {
  const text = await file.text();
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : [data];
}

async function parseCSV(file: File): Promise<any[]> {
  const text = await file.text();
  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      complete: (results) => {
        resolve(results.data.map(transformExcelRow));
      },
      error: (error: any) => {
        reject(new Error(`CSV parse error: ${error.message}`));
      }
    });
  });
}

function transformExcelRow(row: any): any {
  // Transform Excel/CSV row to question format
  return {
    mode: row.mode || row.Mode,
    questionText: row.questionText || row['Question Text'] || row.question,
    options: [
      row.option1 || row['Option 1'] || row.optionA,
      row.option2 || row['Option 2'] || row.optionB,
      row.option3 || row['Option 3'] || row.optionC,
      row.option4 || row['Option 4'] || row.optionD,
    ],
    correctAnswerIndex: parseInt(row.correctAnswerIndex || row['Correct Answer'] || row.correctAnswer) || 0,
    difficultyLevel: parseInt(row.difficultyLevel || row['Difficulty Level'] || row.difficulty) || 1,
    questionType: row.questionType || row['Question Type'] || row.type,
    grammarPoint: row.grammarPoint || row['Grammar Point'] || row.grammar,
    explanation: row.explanation || row.Explanation,
    tags: typeof row.tags === 'string' ? row.tags.split(',').map((t: string) => t.trim()) : row.tags || [],
    testNumber: row.testNumber ? parseInt(row.testNumber) : undefined,
    date: row.date || undefined,
  };
}