import { NextRequest, NextResponse } from 'next/server';
import { BulkUploadService } from '@/lib/services/bulk-upload-service';
import { BulkUploadOptions } from '@/types/bulk-upload';

const bulkUploadService = new BulkUploadService();

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const mode = formData.get('mode') as 'preview' | 'import';
    const mappingsStr = formData.get('mappings') as string;
    const optionsStr = formData.get('options') as string;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    // For preview mode, just generate preview
    if (mode === 'preview') {
      const preview = await bulkUploadService.generatePreview(file);
      return NextResponse.json({
        success: true,
        data: preview,
      });
    }

    // For import mode, process the upload
    if (!mappingsStr || !optionsStr) {
      return NextResponse.json(
        { success: false, error: 'Missing mappings or options for import' },
        { status: 400 }
      );
    }

    const mappings = JSON.parse(mappingsStr);
    const options: BulkUploadOptions = JSON.parse(optionsStr);

    const result = await bulkUploadService.processUpload(file, mappings, options);

    return NextResponse.json({
      success: true,
      data: result,
    });

  } catch (error) {
    console.error('Bulk upload error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    );
  }
}