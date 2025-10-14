import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminService } from '../../../../lib/services/metadata-admin-service';

/**
 * POST /api/metadata/part6-practice-generate
 *
 * Scans the part6practiceQuestions collection and generates metadata documents
 * for all Part6 practice questions grouped by date.
 *
 * This creates:
 * - metadata/part6_practice (summary document)
 * - metadata/part6_practice/daily/{date} (daily metadata documents)
 */
export async function POST(request: NextRequest) {
  try {
    console.log('🚀 Starting Part6 practice metadata generation...');

    // Call the metadata service to scan and generate metadata
    await metadataAdminService.generatePart6PracticeMetadataFromExisting();

    return NextResponse.json({
      success: true,
      message: 'Part6 practice metadata generated successfully',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('❌ Error generating Part6 practice metadata:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to generate Part6 practice metadata',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/metadata/part6-practice-generate
 *
 * Returns information about the endpoint
 */
export async function GET(request: NextRequest) {
  return NextResponse.json({
    endpoint: '/api/metadata/part6-practice-generate',
    method: 'POST',
    description: 'Generates metadata for Part6 practice questions from existing questions in part6practiceQuestions collection',
    usage: 'Send a POST request to this endpoint to trigger metadata generation',
  });
}
