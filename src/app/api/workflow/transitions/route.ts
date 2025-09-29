import { NextRequest, NextResponse } from 'next/server';
import { WorkflowService } from '@/lib/services/workflow-service';
import { QuestionStatus } from '@/types/workflow';

const workflowService = new WorkflowService();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as QuestionStatus;
    const userRole = searchParams.get('role') || 'admin';

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'Status parameter is required' },
        { status: 400 }
      );
    }

    const transitions = await workflowService.getAvailableTransitions(status, userRole);

    return NextResponse.json({
      success: true,
      data: transitions,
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