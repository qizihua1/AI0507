import { NextRequest, NextResponse } from 'next/server';
import { insertOrder, getExistingExternalCodes } from '@/lib/db';
import type { LogisticsRecord } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { records } = body as { records: LogisticsRecord[] };

    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { success: false, error: '没有要提交的数据' },
        { status: 400 }
      );
    }

    const results = {
      successCount: 0,
      failureCount: 0,
      errors: [] as Array<{ row: number; message: string }>,
    };

    // Get existing external codes for duplicate check
    const existingCodes = await getExistingExternalCodes();

    // Submit each record
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      
      const result = await insertOrder({
        externalCode: record.externalCode,
        senderName: record.senderName,
        senderPhone: record.senderPhone,
        senderAddress: record.senderAddress,
        receiverName: record.receiverName,
        receiverPhone: record.receiverPhone,
        receiverAddress: record.receiverAddress,
        weight: record.weight,
        quantity: record.quantity,
        tempZone: record.tempZone,
        note: record.note,
      });

      if (result.success) {
        results.successCount++;
      } else {
        results.failureCount++;
        results.errors.push({
          row: i + 1,
          message: result.error || '未知错误',
        });
      }

      // Optional: Add a small delay to prevent overwhelming the database
      if (i % 100 === 0) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }

    return NextResponse.json({
      success: results.failureCount === 0,
      totalRows: records.length,
      successCount: results.successCount,
      failureCount: results.failureCount,
      errors: results.errors,
    });
  } catch (error) {
    console.error('Submit API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: `服务器错误: ${error instanceof Error ? error.message : String(error)}`,
      },
      { status: 500 }
    );
  }
}
