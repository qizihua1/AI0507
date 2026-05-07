'use client';

import { useState, useCallback, useRef } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import type { ParseResult, ColumnMapping, LogisticsRecord, ValidationError } from '@/types';
import { COLUMN_ALIASES, type LogisticsRecordKey } from '@/types';
import { validateAllRecords } from '@/lib/validation';
import { saveTemplateMapping } from '@/lib/excel-parser';
import { exportToExcel } from '@/lib/excel-parser';

interface UploadAreaProps {
  onDataParsed: (result: ParseResult) => void;
  onProgress?: (progress: { current: number; total: number; percentage: number }) => void;
}

export default function UploadArea({ onDataParsed }: UploadAreaProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [currentMapping, setCurrentMapping] = useState<ColumnMapping>({});
  const [parsedData, setParsedData] = useState<LogisticsRecord[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [progress, setProgress] = useState({ current: 0, total: 0, percentage: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      alert('请上传 .xlsx 或 .xls 格式的文件');
      return;
    }

    setIsLoading(true);
    setProgress({ current: 0, total: 0, percentage: 0 });

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data: ParseResult = await response.json();
      setResult(data);

      if (data.success && data.data) {
        setParsedData(data.data);
        // Validate the data
        const errors = validateAllRecords(data.data);
        setValidationErrors(errors);
        
        // Check if template was matched
        if (!data.templateMatched && data.detectedMapping) {
          setHeaders(Object.keys(data.detectedMapping));
          setCurrentMapping(data.detectedMapping);
          setShowMappingModal(true);
        } else if (data.templateMatched) {
          // Template matched, proceed normally
          onDataParsed(data);
        }
      }
    } catch (error) {
      console.error('Upload error:', error);
      setResult({
        success: false,
        data: [],
        errors: [{ row: 0, type: 'file', message: `上传失败: ${error instanceof Error ? error.message : String(error)}` }],
      });
    } finally {
      setIsLoading(false);
    }
  }, [onDataParsed]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleMappingChange = (excelColumn: string, field: string) => {
    setCurrentMapping(prev => ({
      ...prev,
      [excelColumn]: field === '' ? null : field as LogisticsRecordKey,
    }));
  };

  const handleSaveMapping = () => {
    saveTemplateMapping(headers, currentMapping);
    setShowMappingModal(false);
    // Re-process with new mapping
    onDataParsed({
      success: true,
      data: parsedData,
      errors: [],
      templateMatched: true,
    });
  };

  const handleExport = () => {
    if (parsedData.length > 0) {
      exportToExcel(parsedData, 'export.xlsx');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Upload Area */}
      <div
        className={`border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 ${
          isDragging
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.02]'
            : 'border-gray-300 dark:border-gray-600 hover:border-blue-400 dark:hover:border-blue-500'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleFileInput}
        />
        
        {isLoading ? (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
            <p className="text-gray-600 dark:text-gray-300">
              正在解析文件... {progress.percentage}%
            </p>
            {progress.total > 0 && (
              <div className="w-full max-w-md bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 cursor-pointer">
            <div className="p-4 bg-blue-50 dark:bg-blue-900/30 rounded-full">
              <Upload className="w-10 h-10 text-blue-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-700 dark:text-gray-200">
                拖拽文件到此处，或点击上传
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                支持 .xlsx 和 .xls 格式，最大 10MB
              </p>
            </div>
            <FileSpreadsheet className="w-8 h-8 text-gray-400" />
          </div>
        )}
      </div>

      {/* Result Display */}
      {result && !isLoading && (
        <div className="mt-6">
          {result.success ? (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-green-800 dark:text-green-200">
                    文件解析成功！
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                    共解析 {result.data?.length || 0} 条数据
                    {result.templateName && `（文件: ${result.templateName}）`}
                    {result.templateMatched && ' - 已自动匹配模板'}
                  </p>
                  {validationErrors.length > 0 && (
                    <p className="text-sm text-amber-600 dark:text-amber-400 mt-2">
                      发现 {validationErrors.length} 个验证错误，请查看预览页面
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
                <div>
                  <p className="font-semibold text-red-800 dark:text-red-200">
                    解析失败
                  </p>
                  <ul className="text-sm text-red-700 dark:text-red-300 mt-1 list-disc list-inside">
                    {result.errors.map((err, idx) => (
                      <li key={idx}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Column Mapping Modal */}
      {showMappingModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                手动设置列映射
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                请为每个 Excel 列指定对应的系统字段
              </p>
            </div>
            <div className="p-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left p-2 font-semibold">Excel 列名</th>
                      <th className="text-left p-2 font-semibold">映射到系统字段</th>
                    </tr>
                  </thead>
                  <tbody>
                    {headers.map((header, idx) => (
                      <tr key={idx} className="border-b border-gray-100 dark:border-gray-700">
                        <td className="p-2 font-medium">{header || `列 ${idx + 1}`}</td>
                        <td className="p-2">
                          <select
                            value={currentMapping[header] || ''}
                            onChange={(e) => handleMappingChange(header, e.target.value)}
                            className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                          >
                            <option value="">-- 不导入 --</option>
                            <option value="externalCode">外部编码</option>
                            <option value="senderName">发件人姓名</option>
                            <option value="senderPhone">发件人电话</option>
                            <option value="senderAddress">发件人地址</option>
                            <option value="receiverName">收件人姓名</option>
                            <option value="receiverPhone">收件人电话</option>
                            <option value="receiverAddress">收件人地址</option>
                            <option value="weight">重量(kg)</option>
                            <option value="quantity">件数</option>
                            <option value="tempZone">温层</option>
                            <option value="note">备注</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
              <button
                onClick={() => setShowMappingModal(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                取消
              </button>
              <button
                onClick={handleSaveMapping}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                保存并继续
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
