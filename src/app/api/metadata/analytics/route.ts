import { NextRequest, NextResponse } from 'next/server';
import { metadataAdminRetrievalService } from '../../../../lib/services/metadata-admin-retrieval';

export async function GET(request: NextRequest) {
  try {
    const analytics = await metadataAdminRetrievalService.getMetadataAnalytics();

    return NextResponse.json({
      success: true,
      data: analytics,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error in analytics metadata API:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}