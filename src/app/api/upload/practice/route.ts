import { NextRequest, NextResponse } from 'next/server';
import { questionUploadService, PracticeSetRequest } from '../../../../lib/services/question-upload-service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate required fields
    const requiredFields = [
      'date',
      'questionCount',
      'level1Count',
      'level2Count',
      'grammarCount',
      'vocabularyCount',
      'source',
      'userId'
    ];

    const missingFields = requiredFields.filter(field => !body[field]);
    if (missingFields.length > 0) {
      return NextResponse.json(
        {
          error: 'Missing required fields',
          missingFields,
          required: requiredFields
        },
        { status: 400 }
      );
    }

    // Validate counts
    if (body.level1Count + body.level2Count !== body.questionCount) {
      return NextResponse.json(
        { error: 'Level counts must sum to total question count' },
        { status: 400 }
      );
    }

    if (body.grammarCount + body.vocabularyCount !== body.questionCount) {
      return NextResponse.json(
        { error: 'Grammar and vocabulary counts must sum to total question count' },
        { status: 400 }
      );
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(body.date)) {
      return NextResponse.json(
        { error: 'Date must be in YYYY-MM-DD format' },
        { status: 400 }
      );
    }

    // Validate source
    if (!['gpt', 'manual', 'csv'].includes(body.source)) {
      return NextResponse.json(
        { error: 'Source must be one of: gpt, manual, csv' },
        { status: 400 }
      );
    }

    const practiceRequest: PracticeSetRequest = {
      date: body.date,
      questionCount: body.questionCount,
      level1Count: body.level1Count,
      level2Count: body.level2Count,
      grammarCount: body.grammarCount,
      vocabularyCount: body.vocabularyCount,
      categories: body.categories || [],
      customPrompt: body.customPrompt,
      source: body.source,
      userId: body.userId,
    };

    // Start upload process
    const result = await questionUploadService.uploadPracticeSet(practiceRequest);

    if (result.success) {
      return NextResponse.json({
        success: true,
        data: {
          batchId: result.batchId,
          questionsUploaded: result.questionsUploaded,
          metadata: result.metadata,
        },
      }, { status: 201 });
    } else {
      return NextResponse.json({
        success: false,
        error: 'Upload failed',
        errors: result.errors,
        batchId: result.batchId,
      }, { status: 400 });
    }

  } catch (error) {
    console.error('Error in practice upload API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}