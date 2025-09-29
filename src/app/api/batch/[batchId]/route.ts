import { NextRequest, NextResponse } from 'next/server';
import { metadataService } from '../../../../lib/services/metadata-service';
import { questionUploadService } from '../../../../lib/services/question-upload-service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await params;

    if (!batchId) {
      return NextResponse.json(
        { error: 'Batch ID is required' },
        { status: 400 }
      );
    }

    const batchOperation = await metadataService.getBatchOperation(batchId);

    if (!batchOperation) {
      return NextResponse.json(
        { error: 'Batch operation not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: batchOperation,
    });

  } catch (error) {
    console.error('Error fetching batch operation:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await params;

    if (!batchId) {
      return NextResponse.json(
        { error: 'Batch ID is required' },
        { status: 400 }
      );
    }

    await questionUploadService.cancelBatch(batchId);

    return NextResponse.json({
      success: true,
      message: 'Batch operation cancelled',
    });

  } catch (error) {
    console.error('Error cancelling batch operation:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}