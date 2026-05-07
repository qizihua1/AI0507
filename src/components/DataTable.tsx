'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import type { LogisticsRecord, ValidationError } from '@/types';
import { validateAllRecords, recordHasErrors, getFieldLabel } from '@/lib/validation';

interface DataTableProps {
  data: LogisticsRecord[];
  onChange: (data: LogisticsRecord[]) => void;
}

const FIELDS: Array<{
  key: keyof LogisticsRecord;
  label: string;
  required: boolean;
  width: string;
}> = [
  { key: 'externalCode', label: '外部编码', required: false, width: '150px' },
  { key: 'senderName', label: '发件人姓名', required: true, width: '120px' },
  { key: 'senderPhone', label: '发件人电话', required: true, width: '130px' },
  { key: 'senderAddress', label: '发件人地址', required: true, width: '200px' },
  { key: 'receiverName', label: '收件人姓名', required: true, width: '120px' },
  { key: 'receiverPhone', label: '收件人电话', required: true, width: '130px' },
  { key: 'receiverAddress', label: '收件人地址', required: true, width: '200px' },
  { key: 'weight', label: '重量(kg)', required: true, width: '100px' },
  { key: 'quantity', label: '件数', required: true, width: '80px' },
  { key: 'tempZone', label: '温层', required: true, width: '100px' },
  { key: 'note', label: '备注', required: false, width: '150px' },
];

export default function DataTable({ data, onChange }: DataTableProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [externalCodes] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  // Validate data whenever it changes
  useEffect(() => {
    const validationErrors = validateAllRecords(data);
    setErrors(validationErrors);
  }, [data]);

  // Focus input when editing starts
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);

  const handleCellClick = useCallback((rowIndex: number, field: keyof LogisticsRecord) => {
    setEditingCell({ row: rowIndex, field: String(field) });
    setEditValue(String(data[rowIndex][field] || ''));
  }, [data]);

  const handleEditComplete = useCallback(() => {
    if (!editingCell) return;
    
    const { row, field } = editingCell;
    const newData = [...data];
    const value = editValue;

    // Type conversion based on field
    if (field === 'weight') {
      newData[row] = { ...newData[row], [field]: parseFloat(value) || 0 };
    } else if (field === 'quantity') {
      newData[row] = { ...newData[row], [field]: parseInt(value, 10) || 0 };
    } else {
      newData[row] = { ...newData[row], [field]: value };
    }

    onChange(newData);
    setEditingCell(null);
  }, [editingCell, editValue, data, onChange]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!editingCell) return;
    
    const { row, field } = editingCell;
    const fieldIndex = FIELDS.findIndex(f => f.key === field);
    
    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        handleEditComplete();
        // Move to next row
        if (row < data.length - 1) {
          setTimeout(() => handleCellClick(row + 1, field as keyof LogisticsRecord), 0);
        }
        break;
      case 'Tab':
        e.preventDefault();
        handleEditComplete();
        // Move to next cell
        const nextFieldIndex = e.shiftKey ? fieldIndex - 1 : fieldIndex + 1;
        if (nextFieldIndex >= 0 && nextFieldIndex < FIELDS.length) {
          setTimeout(() => handleCellClick(row, FIELDS[nextFieldIndex].key), 0);
        }
        break;
      case 'Escape':
        setEditingCell(null);
        break;
    }
  }, [editingCell, data, handleCellClick, handleEditComplete]);

  const handleDeleteRow = useCallback((rowIndex: number) => {
    const newData = data.filter((_, idx) => idx !== rowIndex);
    onChange(newData);
  }, [data, onChange]);

  const handleAddRow = useCallback(() => {
    const newRow: LogisticsRecord = {
      id: `row_${Date.now()}`,
      externalCode: '',
      senderName: '',
      senderPhone: '',
      senderAddress: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      weight: 0,
      quantity: 0,
      tempZone: '常温',
      note: '',
    };
    onChange([...data, newRow]);
  }, [data, onChange]);

  const renderCell = (rowIndex: number, field: keyof LogisticsRecord) => {
    const record = data[rowIndex];
    const value = record[field];
    const isEditing = editingCell?.row === rowIndex && editingCell?.field === field;
    const { hasError, fields: errorFields } = recordHasErrors(rowIndex, errors);
    const hasFieldError = errorFields.has(String(field));
    const isRequired = FIELDS.find(f => f.key === field)?.required || false;

    if (isEditing) {
      if (field === 'tempZone') {
        return (
          <select
            ref={inputRef as any}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={handleEditComplete}
            onKeyDown={handleKeyDown}
            className="w-full px-2 py-1 border border-blue-500 rounded outline-none"
          >
            <option value="常温">常温</option>
            <option value="冷藏">冷藏</option>
            <option value="冷冻">冷冻</option>
          </select>
        );
      }
      return (
        <input
          ref={inputRef as any}
          type={field === 'weight' || field === 'quantity' ? 'number' : 'text'}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleEditComplete}
          onKeyDown={handleKeyDown}
          className="w-full px-2 py-1 border border-blue-500 rounded outline-none"
          step={field === 'weight' ? '0.1' : '1'}
        />
      );
    }

    return (
      <div
        className={`px-2 py-1 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
          hasFieldError ? 'bg-red-50 dark:bg-red-900/30' : ''
        }`}
        onClick={() => handleCellClick(rowIndex, field)}
        title={hasFieldError ? `错误: ${getFieldLabel(String(field))}` : undefined}
      >
        <span className={`${hasFieldError ? 'text-red-600 dark:text-red-400 font-medium' : 'text-gray-900 dark:text-gray-100'}`}>
          {String(value || '')}
        </span>
        {isRequired && !value && (
          <span className="text-red-500 ml-1">*</span>
        )}
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* Table controls */}
      <div className="flex justify-between items-center mb-4">
        <div className="text-sm text-gray-600 dark:text-gray-400">
          共 {data.length} 条数据
          {errors.length > 0 && (
            <span className="text-red-500 ml-2">
              （{errors.length} 处错误）
            </span>
          )}
        </div>
        <button
          onClick={handleAddRow}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm"
        >
          + 添加空行
        </button>
      </div>

      {/* Data table */}
      <div ref={tableRef} className="overflow-auto max-h-[600px] border border-gray-200 dark:border-gray-700 rounded-lg">
        <table className="w-full min-w-max">
          <thead className="sticky top-0 bg-gray-50 dark:bg-gray-800 z-10">
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="p-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 w-12 sticky left-0 bg-gray-50 dark:bg-gray-800 z-20">
                行号
              </th>
              <th className="p-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 w-16">
                操作
              </th>
              {FIELDS.map(field => (
                <th
                  key={field.key}
                  className="p-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 whitespace-nowrap"
                  style={{ minWidth: field.width }}
                >
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((_, rowIndex) => {
              const { hasError } = recordHasErrors(rowIndex, errors);
              return (
                <tr
                  key={rowIndex}
                  className={`border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 ${
                    hasError ? 'bg-red-50/50 dark:bg-red-900/10' : ''
                  }`}
                >
                  <td className="p-2 text-xs text-gray-500 dark:text-gray-400 font-mono sticky left-0 bg-inherit z-20">
                    {rowIndex + 1}
                  </td>
                  <td className="p-2">
                    <button
                      onClick={() => handleDeleteRow(rowIndex)}
                      className="text-red-500 hover:text-red-700 text-xs"
                      title="删除此行"
                    >
                      ✕
                    </button>
                  </td>
                  {FIELDS.map(field => (
                    <td
                      key={field.key}
                      className="p-0 border-r border-gray-100 dark:border-gray-700"
                      style={{ minWidth: field.width }}
                    >
                      {renderCell(rowIndex, field.key)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Error summary */}
      {errors.length > 0 && (
        <div className="mt-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <h3 className="font-semibold text-red-800 dark:text-red-200 mb-2">
            发现 {errors.length} 处错误：
          </h3>
          <ul className="text-sm text-red-700 dark:text-red-300 space-y-1 max-h-40 overflow-y-auto">
            {errors.map((err, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-red-500">•</span>
                <span>
                  第 {err.rowNumber} 行，{getFieldLabel(String(err.field))}：{err.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
