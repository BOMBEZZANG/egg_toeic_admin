import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminRetrievalService } from '@/lib/services/metadata-admin-retrieval';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || '2025-09-25';

    console.log(`🧪 Testing daily metadata retrieval for date: ${date}`);

    // Test 1: Get available practice dates
    const availableDates = await metadataAdminRetrievalService.getAvailablePracticeDates();
    console.log(`📅 Available dates:`, availableDates);

    // Test 2: Get daily metadata for specific date
    const dailyMetadata = await metadataAdminRetrievalService.getPracticeDailyMetadata(date);
    console.log(`📋 Daily metadata for ${date}:`, dailyMetadata);

    // Test 3: Get question IDs for specific date
    const questionIds = await metadataAdminRetrievalService.getPracticeQuestionIds(date);
    console.log(`🔗 Question IDs for ${date}:`, questionIds);

    // Test 4: Get practice summary
    const practiceSummary = await metadataAdminRetrievalService.getPracticeSummary();
    console.log(`📊 Practice summary:`, practiceSummary);

    return NextResponse.json({
      success: true,
      date,
      tests: {
        availableDates: {
          count: availableDates.length,
          dates: availableDates
        },
        dailyMetadata: {
          exists: !!dailyMetadata,
          questionIdsCount: dailyMetadata?.questionIds?.length || 0,
          totalQuestions: dailyMetadata?.totalQuestions || 0,
          levelDistribution: dailyMetadata?.levelDistribution,
          categories: dailyMetadata?.preview?.categories || []
        },
        questionIds: {
          count: questionIds.length,
          ids: questionIds.slice(0, 3) // Show first 3 IDs as sample
        },
        practiceSummary: {
          exists: !!practiceSummary,
          totalQuestions: practiceSummary?.totalQuestions || 0,
          totalSets: practiceSummary?.totalSets || 0,
          categoryStats: practiceSummary?.categoryStats || {},
          levelStats: practiceSummary?.levelStats
        }
      }
    });

  } catch (error) {
    console.error('❌ Test failed:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }
}