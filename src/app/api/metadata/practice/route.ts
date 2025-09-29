import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminRetrievalService } from '../../../../lib/services/metadata-admin-retrieval';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const date = searchParams.get('date');
    const useCache = searchParams.get('cache') !== 'false';

    if (type === 'summary') {
      const summary = await metadataAdminRetrievalService.getPracticeSummary();

      if (!summary) {
        return NextResponse.json(
          { error: 'Practice summary not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: summary,
        cached: false, // Admin service doesn't use client cache
      });
    }

    if (type === 'dates') {
      const dates = await metadataAdminRetrievalService.getAvailablePracticeDates();

      return NextResponse.json({
        success: true,
        data: { availableDates: dates },
        cached: false,
      });
    }

    if (type === 'daily' && date) {
      const dailyMetadata = await metadataAdminRetrievalService.getPracticeDailyMetadata(date);

      if (!dailyMetadata) {
        return NextResponse.json(
          { error: `Practice metadata for ${date} not found` },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: dailyMetadata,
        cached: false,
      });
    }

    return NextResponse.json(
      { error: 'Invalid parameters. Use type=summary|dates|daily, and date for daily type' },
      { status: 400 }
    );

  } catch (error) {
    console.error('Error in practice metadata API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}