import { NextRequest, NextResponse } from 'next/server';
import { WorkflowService } from '@/lib/services/workflow-service';
import { QuestionStatus } from '@/types/workflow';

const workflowService = new WorkflowService();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  try {
    const { questionId } = await params;
    const { newStatus, comment, userId = 'admin', userName = 'Admin' } = await request.json();

    if (!newStatus) {
      return NextResponse.json(
        { success: false, error: 'New status is required' },
        { status: 400 }
      );
    }

    const success = await workflowService.transitionQuestionStatus(
      questionId,
      newStatus as QuestionStatus,
      userId,
      userName,
      comment
    );

    if (success) {
      return NextResponse.json({
        success: true,
        message: 'Status updated successfully',
      });
    } else {
      return NextResponse.json(
        { success: false, error: 'Failed to update status' },
        { status: 500 }
      );
    }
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