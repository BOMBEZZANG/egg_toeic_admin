import { NextRequest, NextResponse } from 'next/server';
import { HistoryService } from '@/lib/services/history-service';

const historyService = new HistoryService();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const questionId = searchParams.get('questionId');
    const action = searchParams.get('action');
    const userId = searchParams.get('userId');
    const limit = searchParams.get('limit');

    const filter = {
      action: action as any,
      userId: userId || undefined,
      limit: limit ? parseInt(limit) : undefined,
    };

    let history;
    if (questionId) {
      history = await historyService.getQuestionHistory(questionId, filter);
    } else {
      history = await historyService.getFullHistory(filter);
    }

    return NextResponse.json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}