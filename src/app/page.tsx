'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import UploadArea from '@/components/UploadArea';
import type { ParseResult, LogisticsRecord } from '@/types';
import { FileSpreadsheet, History, Upload } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);

  const handleDataParsed = (result: ParseResult) => {
    setParseResult(result);
    if (result.success && result.data) {
      // Save data to sessionStorage and navigate to preview
      sessionStorage.setItem('importData', JSON.stringify(result.data));
      router.push('/preview');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="max-w-5xl mx-auto p-6">
        {/* Header */}
        <div className="text-center mb-12 pt-12">
          <div className="inline-flex p-4 bg-blue-500 rounded-2xl shadow-lg mb-6">
            <FileSpreadsheet className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            物流运单批量导入系统
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            支持多模板 Excel 自动识别，智能列映射，批量导入运单数据
          </p>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {[
            {
              icon: Upload,
              title: '多模板支持',
              desc: '自动识别不同列名、列序的 Excel 模板，支持拖拽上传',
            },
            {
              icon: FileSpreadsheet,
              title: '智能预览编辑',
              desc: '类 Excel 表格预览，点击即编辑，实时校验错误',
            },
            {
              icon: History,
              title: '历史记录',
              desc: '查看所有已导入运单，支持搜索和分页',
            },
          ].map((feature, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700"
            >
              <div className="inline-flex p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg mb-4">
                <feature.icon className="w-6 h-6 text-blue-500" />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                {feature.title}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {feature.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Upload Area */}
        <div className="mb-8">
          <UploadArea onDataParsed={handleDataParsed} />
        </div>

        {/* Quick Links */}
        <div className="text-center">
          <button
            onClick={() => router.push('/orders')}
            className="inline-flex items-center gap-2 text-blue-500 hover:text-blue-600"
          >
            <History className="w-4 h-4" />
            查看已导入运单
          </button>
        </div>

        {/* Template Info */}
        <div className="mt-12 bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            支持的模板格式
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              '标准模板（中文列名）',
              '电商模板（有标题行、合并单元格）',
              '英文模板（English column names）',
              '分组模板（收发件人分组、多行列头）',
              '多工作表模板（含说明页）',
            ].map((name, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
              >
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 dark:text-green-400 font-semibold text-sm">
                  {idx + 1}
                </div>
                <span className="text-sm text-gray-700 dark:text-gray-300">{name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Download Sample Templates */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
            需要测试模板？
          </p>
          <a
            href="http://106.12.10.129:10010/uploads/excel.zip"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg text-sm transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            下载测试模板包
          </a>
        </div>
      </div>
    </div>
  );
}
