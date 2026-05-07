import { NextRequest, NextResponse } from 'next/server';
import { parseExcelFile } from '@/lib/excel-parser';

export const runtime = 'nodejs';
export const maxDuration = 60; // 60 seconds timeout for large files

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, errors: [{ message: '没有上传文件' }] },
        { status: 400 }
      );
    }

    // Validate file type
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    
    if (!validTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls)$/)) {
      return NextResponse.json(
        { success: false, errors: [{ message: '文件格式错误，请上传 .xlsx 或 .xls 文件' }] },
        { status: 400 }
      );
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, errors: [{ message: '文件过大，请上传 10MB 以内的文件' }] },
        { status: 400 }
      );
    }

    // Parse the Excel file
    const result = await parseExcelFile(file);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Upload API error:', error);
    return NextResponse.json(
      {
        success: false,
        errors: [
          {
            message: `服务器错误: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
      },
      { status: 500 }
    );
  }
}
