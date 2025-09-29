import { NextRequest, NextResponse } from 'next/server';
import { HistoryService } from '@/lib/services/history-service';

const historyService = new HistoryService();

export async function GET(request: NextRequest) {
  try {
    const stats = await historyService.getHistoryStats();

    return NextResponse.json({
      success: true,
      data: stats,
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