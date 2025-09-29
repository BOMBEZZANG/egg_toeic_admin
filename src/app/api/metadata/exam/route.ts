import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminRetrievalService } from '../../../../lib/services/metadata-admin-retrieval';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const roundId = searchParams.get('roundId');
    const useCache = searchParams.get('cache') !== 'false';

    if (type === 'summary') {
      const summary = await metadataAdminRetrievalService.getExamSummary();

      if (!summary) {
        return NextResponse.json(
          { error: 'Exam summary not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: summary,
        cached: false,
      });
    }

    if (type === 'rounds') {
      const rounds = await metadataAdminRetrievalService.getAvailableExamRounds();

      return NextResponse.json({
        success: true,
        data: { availableRounds: rounds },
        cached: false,
      });
    }

    if (type === 'round' && roundId) {
      const roundMetadata = await metadataAdminRetrievalService.getExamRoundMetadata(roundId);

      if (!roundMetadata) {
        return NextResponse.json(
          { error: `Exam round metadata for ${roundId} not found` },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        data: roundMetadata,
        cached: false,
      });
    }

    return NextResponse.json(
      { error: 'Invalid parameters. Use type=summary|rounds|round, and roundId for round type' },
      { status: 400 }
    );

  } catch (error) {
    console.error('Error in exam metadata API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}