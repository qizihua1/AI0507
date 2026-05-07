import { NextRequest, NextResponse } from 'next/server';
import { fetchOrders } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '20', 10);
    const externalCode = searchParams.get('externalCode') || undefined;
    const receiverName = searchParams.get('receiverName') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const result = await fetchOrders({
      page,
      pageSize,
      externalCode,
      receiverName,
      startDate,
      endDate,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Orders API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: `服务器错误: ${error instanceof Error ? error.message : String(error)}`,
      },
      { status: 500 }
    );
  }
}
