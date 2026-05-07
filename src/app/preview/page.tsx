'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import DataTable from '@/components/DataTable';
import { validateAllRecords } from '@/lib/validation';
import type { LogisticsRecord, ValidationError } from '@/types';
import { Loader2, CheckCircle, AlertTriangle, ArrowLeft, Download, Send } from 'lucide-react';

interface PreviewPageProps {
  searchParams: { data?: string };
}

export default function PreviewPage() {
  const router = useRouter();
  const [data, setData] = useState<LogisticsRecord[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('importData');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {}
      }
    }
    return [];
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    totalRows: number;
    successCount: number;
    failureCount: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);
  const [submitProgress, setSubmitProgress] = useState(0);

  const errors = validateAllRecords(data);
  const hasErrors = errors.length > 0;

  const handleDataChange = (newData: LogisticsRecord[]) => {
    setData(newData);
    sessionStorage.setItem('importData', JSON.stringify(newData));
  };

  const handleExport = () => {
    import('@/lib/excel-parser').then(({ exportToExcel }) => {
      exportToExcel(data, 'export_modified.xlsx');
    });
  };

  const handleSubmit = async () => {
    if (hasErrors) {
      alert('请先修正所有错误再提交！');
      return;
    }

    setIsSubmitting(true);
    setSubmitProgress(0);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setSubmitProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: data }),
      });

      clearInterval(progressInterval);
      setSubmitProgress(100);

      const result = await response.json();
      setSubmitResult(result);
    } catch (error) {
      console.error('Submit error:', error);
      setSubmitResult({
        success: false,
        totalRows: data.length,
        successCount: 0,
        failureCount: data.length,
        errors: [{ row: 0, message: `提交失败: ${error instanceof Error ? error.message : String(error)}` }],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoBack = () => {
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-6">
      <div className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={handleGoBack}
              className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                数据预览与编辑
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                点击单元格可编辑，请修正所有错误后提交
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <Download className="w-4 h-4" />
              导出 Excel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || hasErrors}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg font-semibold transition-all ${
                hasErrors
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : isSubmitting
                  ? 'bg-blue-400 text-white cursor-wait'
                  : 'bg-blue-500 text-white hover:bg-blue-600 shadow-lg hover:shadow-xl'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  提交中 ({submitProgress}%)
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  提交下单
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error alert */}
        {hasErrors && (
          <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-200">
                存在 {errors.length} 处错误，请修正后再提交
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                错误行会以红色高亮显示，鼠标悬停可查看错误信息
              </p>
            </div>
          </div>
        )}

        {/* Submit Progress Bar */}
        {isSubmitting && (
          <div className="mb-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                正在提交订单...
              </span>
              <span className="text-sm text-blue-600 dark:text-blue-300">
                {submitProgress}%
              </span>
            </div>
            <div className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${submitProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Submit Result */}
        {submitResult && (
          <div className={`mb-4 border rounded-lg p-4 ${
            submitResult.success
              ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
              : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
          }`}>
            <div className="flex items-start gap-3">
              {submitResult.success ? (
                <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
              )}
              <div className="flex-1">
                <p className={`font-semibold ${
                  submitResult.success ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
                }`}>
                  {submitResult.success ? '提交成功！' : '提交失败'}
                </p>
                <div className={`text-sm mt-1 ${
                  submitResult.success ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
                }`}>
                  <p>总条数: {submitResult.totalRows}</p>
                  <p>成功: {submitResult.successCount}</p>
                  <p>失败: {submitResult.failureCount}</p>
                  {submitResult.errors.length > 0 && (
                    <ul className="list-disc list-inside mt-2">
                      {submitResult.errors.slice(0, 5).map((err, idx) => (
                        <li key={idx}>第 {err.row} 行: {err.message}</li>
                      ))}
                      {submitResult.errors.length > 5 && (
                        <li>...还有 {submitResult.errors.length - 5} 个错误</li>
                      )}
                    </ul>
                  )}
                </div>
                {submitResult.success && (
                  <button
                    onClick={() => router.push('/orders')}
                    className="mt-3 text-sm px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                  >
                    查看已导入运单
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Data Table */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <DataTable data={data} onChange={handleDataChange} />
        </div>
      </div>
    </div>
  );
}
