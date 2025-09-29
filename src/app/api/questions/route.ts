import { NextRequest, NextResponse } from 'next/server';
import { QuestionService } from '@/lib/services/question-service';

const questionService = new QuestionService();

// GET - Fetch questions with optional filters
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const filters = {
      mode: searchParams.get('mode') as 'exam' | 'practice' | undefined,
      status: searchParams.get('status') as 'draft' | 'in_review' | 'approved' | 'published' | undefined,
      difficultyLevel: searchParams.get('difficultyLevel') ? parseInt(searchParams.get('difficultyLevel')!) as 1 | 2 | 3 : undefined,
      questionType: searchParams.get('questionType') as 'grammar' | 'vocabulary' | undefined,
      search: searchParams.get('search') || undefined,
      tags: searchParams.get('tags')?.split(',').filter(Boolean) || undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined,
      offset: searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : undefined,
    };

    // Remove undefined values
    const cleanFilters = Object.fromEntries(
      Object.entries(filters).filter(([_, value]) => value !== undefined)
    );

    const questions = await questionService.getQuestions(cleanFilters);

    return NextResponse.json({
      success: true,
      data: questions,
      total: questions.length
    });

  } catch (error) {
    console.error('Error fetching questions:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch questions'
      },
      { status: 500 }
    );
  }
}

// POST - Create a new question
export async function POST(request: NextRequest) {
  try {
    const questionData = await request.json();

    // Validate required fields
    if (!questionData.questionText || !questionData.options || !questionData.explanation) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const questionId = await questionService.createQuestion(questionData);

    return NextResponse.json({
      success: true,
      data: { id: questionId },
      message: 'Question created successfully'
    });

  } catch (error) {
    console.error('Error creating question:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create question'
      },
      { status: 500 }
    );
  }
}

// PUT - Update a question
export async function PUT(request: NextRequest) {
  try {
    const { id, ...updateData } = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Question ID is required' },
        { status: 400 }
      );
    }

    await questionService.updateQuestion(id, updateData);

    return NextResponse.json({
      success: true,
      message: 'Question updated successfully'
    });

  } catch (error) {
    console.error('Error updating question:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update question'
      },
      { status: 500 }
    );
  }
}

// DELETE - Delete a question
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Question ID is required' },
        { status: 400 }
      );
    }

    await questionService.deleteQuestion(id);

    return NextResponse.json({
      success: true,
      message: 'Question deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting question:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete question'
      },
      { status: 500 }
    );
  }
}