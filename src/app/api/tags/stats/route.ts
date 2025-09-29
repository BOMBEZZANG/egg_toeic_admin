import { NextRequest, NextResponse } from 'next/server';
import { TagService } from '@/lib/services/tag-service';

const tagService = new TagService();

export async function GET(request: NextRequest) {
  try {
    const stats = await tagService.getTagStats();

    return NextResponse.json({
      success: true,
      data: stats,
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