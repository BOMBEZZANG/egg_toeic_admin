import { NextRequest, NextResponse } from 'next/server';
import { TagService } from '@/lib/services/tag-service';

const tagService = new TagService();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');

    let tags;
    if (search) {
      tags = await tagService.searchTags(search);
    } else {
      tags = await tagService.getTags();
    }

    return NextResponse.json({
      success: true,
      data: tags,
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

export async function POST(request: NextRequest) {
  try {
    const { name, description, color, category } = await request.json();

    if (!name || !category) {
      return NextResponse.json(
        { success: false, error: 'Name and category are required' },
        { status: 400 }
      );
    }

    const tagId = await tagService.createTag({
      name,
      description,
      color,
      category,
      createdBy: 'admin', // TODO: Get from authentication
    });

    return NextResponse.json({
      success: true,
      data: { id: tagId },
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