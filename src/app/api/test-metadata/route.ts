import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminService } from '../../../lib/services/metadata-admin-service';

export async function GET(request: NextRequest) {
  try {
    console.log('🧪 Testing metadata service connectivity...');

    // Create a test question
    const testQuestion = {
      id: 'TEST_' + Date.now(),
      mode: 'practice' as const,
      questionText: 'Test question for metadata',
      options: ['A', 'B', 'C', 'D'],
      correctAnswerIndex: 0,
      difficultyLevel: 1 as const,
      questionType: 'vocabulary' as const,
      explanation: 'Test explanation',
      tags: ['test'],
      date: new Date().toISOString().split('T')[0],
      status: 'draft' as const,
      createdAt: new Date(),
      createdBy: 'test',
      updatedAt: new Date(),
      updatedBy: 'test',
      version: 1,
    };

    console.log('🔄 Attempting to create test metadata...');

    // Try to create metadata
    await metadataAdminService.uploadPracticeSetWithMetadata(
      testQuestion.date,
      [testQuestion]
    );

    console.log('✅ Test metadata created successfully');

    return NextResponse.json({
      success: true,
      message: 'Metadata service test completed successfully',
      testQuestion,
    });

  } catch (error) {
    console.error('❌ Metadata service test failed:', error);

    return NextResponse.json({
      success: false,
      error: 'Metadata service test failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    }, { status: 500 });
  }
}