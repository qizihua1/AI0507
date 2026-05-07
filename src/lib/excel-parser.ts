import * as XLSX from 'xlsx';
import type {
  LogisticsRecord,
  ColumnMapping,
  ParseResult,
  ParseError,
  TemplateFingerprint,
} from '../types';
import { COLUMN_ALIASES, type LogisticsRecordKey } from '../types';

// Storage key for template memory
const TEMPLATE_MEMORY_KEY = 'logistics-template-memory';

/**
 * Load template memory from localStorage
 */
function loadTemplateMemory(): Record<string, ColumnMapping> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(TEMPLATE_MEMORY_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

/**
 * Save template memory to localStorage
 */
function saveTemplateMemory(fingerprint: string, mapping: ColumnMapping): void {
  if (typeof window === 'undefined') return;
  try {
    const memory = loadTemplateMemory();
    memory[fingerprint] = mapping;
    localStorage.setItem(TEMPLATE_MEMORY_KEY, JSON.stringify(memory));
  } catch (e) {
    console.error('Failed to save template memory:', e);
  }
}

/**
 * Generate a fingerprint for a set of column headers
 */
function generateFingerprint(headers: string[]): string {
  const normalized = headers
    .map(h => h.trim().toLowerCase().replace(/\s+/g, ''))
    .sort()
    .join('|');
  
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return `fp_${Math.abs(hash)}_${headers.length}`;
}

/**
 * Normalize a column header for matching
 */
function normalizeHeader(header: string): string {
  if (!header) return '';
  return header
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\s_\(\)（）、，。；：！？·\-]/g, '');
}

/**
 * Match an Excel column header to a system field
 */
function matchColumnToField(
  excelColumn: string
): LogisticsRecordKey | null {
  const normalized = normalizeHeader(excelColumn);

  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (const alias of aliases) {
      const normalizedAlias = normalizeHeader(alias);
      if (normalized === normalizedAlias) {
        return field as LogisticsRecordKey;
      }
      // Partial match for common patterns
      if (normalized.includes(normalizedAlias) || normalizedAlias.includes(normalized)) {
        return field as LogisticsRecordKey;
      }
    }
  }

  // Special case handling for common variations
  if (/发件人/.test(excelColumn) && /姓名/.test(excelColumn)) return 'senderName';
  if (/发件人/.test(excelColumn) && /电话/.test(excelColumn)) return 'senderPhone';
  if (/发件人/.test(excelColumn) && /地址/.test(excelColumn)) return 'senderAddress';
  if (/收件人|收货人|收方|receiver/i.test(excelColumn) && /姓名|name/i.test(excelColumn)) return 'receiverName';
  if (/收件人|收货人|收方|receiver/i.test(excelColumn) && /电话|tel|phone/i.test(excelColumn)) return 'receiverPhone';
  if (/收件人|收货人|收方|receiver/i.test(excelColumn) && /地址|address/i.test(excelColumn)) return 'receiverAddress';
  if (/重量|weight/i.test(excelColumn) && /kg|公斤/i.test(excelColumn)) return 'weight';
  if (/件数|qty|quantity/i.test(excelColumn)) return 'quantity';
  if (/温层|temp|温度/i.test(excelColumn)) return 'tempZone';
  if (/外部编码|ref|外部单号/i.test(excelColumn)) return 'externalCode';
  if (/备注|note/i.test(excelColumn)) return 'note';

  return null;
}

/**
 * Detect the header row in a worksheet
 * Handles merged cells, multi-row headers, title rows
 */
function detectHeaderRow(
  worksheet: XLSX.WorkSheet,
  sheetData: any[][]
): { headerRowIndex: number; headers: string[]; dataStartRow: number } {
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
  
  // Check for merged cells that might indicate a title row
  const merges = worksheet['!merges'] || [];
  
  // Try to find the actual header row by looking for known column patterns
  let bestHeaderRow = -1;
  let bestScore = -1;
  let detectedHeaders: string[] = [];
  let dataStartRow = 0;

  // Scan first 10 rows to find header
  for (let rowIdx = 0; rowIdx < Math.min(10, sheetData.length); rowIdx++) {
    const row = sheetData[rowIdx];
    if (!row) continue;

    let score = 0;
    const headers: string[] = [];
    let hasData = false;

    for (let colIdx = 0; colIdx < row.length; colIdx++) {
      const cellValue = row[colIdx];
      if (cellValue === null || cellValue === undefined || cellValue === '') {
        headers.push('');
        continue;
      }

      const strValue = String(cellValue).trim();
      headers.push(strValue);

      // Score based on known column patterns
      if (matchColumnToField(strValue)) {
        score += 10;
      }

      // Check if this looks like data (phone number, address, etc.)
      if (/^1[3-9]\d{9}$/.test(strValue)) hasData = true;
      if (/ORD-\d+/.test(strValue)) hasData = true;
      if (strValue.length > 10 && strValue.includes('省')) hasData = true;
    }

    // If the row has data-like content and no headers, it might be data row
    if (hasData && score < 5) {
      continue; // Skip data rows
    }

    // Check if next row has data-like content (indicating this is header)
    if (rowIdx + 1 < sheetData.length) {
      const nextRow = sheetData[rowIdx + 1];
      if (nextRow) {
        for (let colIdx = 0; colIdx < nextRow.length; colIdx++) {
          const cellValue = nextRow[colIdx];
          if (cellValue && /^1[3-9]\d{9}$/.test(String(cellValue))) hasData = true;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestHeaderRow = rowIdx;
      detectedHeaders = headers;
      dataStartRow = rowIdx + 1;
    }
  }

  // Handle merged header rows (like template 4 where headers span 2 rows)
  if (bestHeaderRow >= 0 && bestHeaderRow + 1 < sheetData.length) {
    const nextRow = sheetData[bestHeaderRow + 1];
    const currentRow = sheetData[bestHeaderRow];
    
    // Check if next row has additional header info
    let hasAdditionalHeaders = false;
    if (nextRow) {
      for (let colIdx = 0; colIdx < nextRow.length; colIdx++) {
        const cellValue = nextRow[colIdx];
        if (cellValue && String(cellValue).trim() && !detectedHeaders[colIdx]) {
          hasAdditionalHeaders = true;
          break;
        }
      }
    }

    // If headers are split across rows, merge them
    if (hasAdditionalHeaders && nextRow) {
      for (let colIdx = 0; colIdx < nextRow.length; colIdx++) {
        const cellValue = nextRow[colIdx];
        if (cellValue && String(cellValue).trim()) {
          const currentHeader = detectedHeaders[colIdx] || '';
          const nextHeader = String(cellValue).trim();
          detectedHeaders[colIdx] = currentHeader ? `${currentHeader}${nextHeader}` : nextHeader;
        }
      }
      dataStartRow = bestHeaderRow + 2;
    }
  }

  // Handle merged cells in headers (template 2, 4)
  if (merges.length > 0 && bestHeaderRow >= 0) {
    for (const merge of merges) {
      if (merge.s.r === bestHeaderRow) {
        // This merge is in the header row
        const mainCellValue = detectedHeaders[merge.s.c] || '';
        for (let col = merge.s.c + 1; col <= merge.e.c; col++) {
          if (!detectedHeaders[col] || detectedHeaders[col] === '') {
            detectedHeaders[col] = mainCellValue;
          }
        }
      }
    }
  }

  return {
    headerRowIndex: bestHeaderRow,
    headers: detectedHeaders.map(h => h || ''),
    dataStartRow,
  };
}

/**
 * Auto-detect column mapping from headers
 */
function autoDetectMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};

  headers.forEach((header, index) => {
    if (!header || header.trim() === '') {
      mapping[`column_${index}`] = null;
      return;
    }
    const field = matchColumnToField(header);
    mapping[header || `column_${index}`] = field;
  });

  return mapping;
}

/**
 * Parse Excel file with progress callback
 */
export async function parseExcelFile(
  file: File,
  onProgress?: (progress: { current: number; total: number; percentage: number }) => void
): Promise<ParseResult> {
  const errors: ParseError[] = [];

  try {
    // Read file as ArrayBuffer
    const arrayBuffer = await readFileAsArrayBuffer(file);
    
    // Parse workbook
    const workbook = XLSX.read(arrayBuffer, {
      type: 'array',
      cellDates: true,
      cellStyles: true,
    });

    // Check if workbook has sheets
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return {
        success: false,
        data: [],
        errors: [{ row: 0, type: 'file', message: 'Excel 文件中没有找到任何工作表' }],
      };
    }

    // Find the data sheet (prefer sheets with data, skip empty or title-only sheets)
    let targetSheetName = workbook.SheetNames[0];
    
    // For template5-multisheet, we need to find the data sheet
    if (workbook.SheetNames.length > 1) {
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
        if (data.length > 3) {
          targetSheetName = sheetName;
          break;
        }
      }
    }

    const worksheet = workbook.Sheets[targetSheetName];
    if (!worksheet) {
      return {
        success: false,
        data: [],
        errors: [{ row: 0, type: 'file', message: `找不到工作表: ${targetSheetName}` }],
      };
    }

    // Convert to array of arrays
    const sheetData = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: null,
      blankrows: false,
    }) as any[][];

    if (sheetData.length < 2) {
      return {
        success: false,
        data: [],
        errors: [{ row: 0, type: 'file', message: 'Excel 文件为空或没有数据行' }],
      };
    }

    // Detect header row
    const { headerRowIndex, headers, dataStartRow } = detectHeaderRow(worksheet, sheetData);

    if (headerRowIndex < 0 || headers.length === 0) {
      return {
        success: false,
        data: [],
        errors: [{ row: 0, type: 'header', message: '无法识别表头行，请手动设置列映射' }],
      };
    }

    // Auto-detect column mapping
    let columnMapping = autoDetectMapping(headers);
    const detectedMapping = { ...columnMapping };

    // Check for template memory match
    const fingerprint = generateFingerprint(headers);
    const memory = loadTemplateMemory();
    let templateMatched = false;

    if (memory[fingerprint]) {
      columnMapping = memory[fingerprint];
      templateMatched = true;
    }

    // Parse data rows with progress
    const data: LogisticsRecord[] = [];
    const totalRows = sheetData.length - dataStartRow;

    for (let i = dataStartRow; i < sheetData.length; i++) {
      const row = sheetData[i];
      if (!row || row.every(cell => cell === null || cell === undefined || cell === '')) {
        continue; // Skip empty rows
      }

      // Progress callback
      if (onProgress) {
        const current = i - dataStartRow + 1;
        onProgress({
          current,
          total: totalRows,
          percentage: Math.round((current / totalRows) * 100),
        });
      }

      const record: Partial<LogisticsRecord> = {};
      let hasData = false;

      headers.forEach((header, colIndex) => {
        const field = columnMapping[header];
        if (!field || !record.hasOwnProperty(field)) {
          const value = row[colIndex];
          if (value !== null && value !== undefined && value !== '') {
            hasData = true;
            if (field === 'weight') {
              record[field] = parseFloat(String(value));
            } else if (field === 'quantity') {
              record[field] = parseInt(String(value), 10);
            } else {
              record[field as keyof LogisticsRecord] = String(value).trim();
            }
          }
        }
      });

      if (hasData) {
        // Ensure required fields have defaults
        const fullRecord: LogisticsRecord = {
          externalCode: record.externalCode || '',
          senderName: record.senderName || '',
          senderPhone: record.senderPhone || '',
          senderAddress: record.senderAddress || '',
          receiverName: record.receiverName || '',
          receiverPhone: record.receiverPhone || '',
          receiverAddress: record.receiverAddress || '',
          weight: record.weight || 0,
          quantity: record.quantity || 0,
          tempZone: ['常温', '冷藏', '冷冻'].includes(record.tempZone as string) 
            ? record.tempZone as '常温' | '冷藏' | '冷冻'
            : '常温',
          note: record.note || '',
          id: `row_${Date.now()}_${i}`,
        };
        data.push(fullRecord);
      }
    }

    return {
      success: true,
      data,
      errors,
      templateName: file.name,
      sheetName: targetSheetName,
      headerRowIndex,
      detectedMapping,
      templateMatched,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      errors: [
        {
          row: 0,
          type: 'file',
          message: `解析 Excel 文件时出错: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
    };
  }
}

/**
 * Save template mapping to memory
 */
export function saveTemplateMapping(headers: string[], mapping: ColumnMapping): void {
  const fingerprint = generateFingerprint(headers);
  saveTemplateMemory(fingerprint, mapping);
}

/**
 * Get saved template mapping if available
 */
export function getSavedTemplateMapping(headers: string[]): ColumnMapping | null {
  const fingerprint = generateFingerprint(headers);
  const memory = loadTemplateMemory();
  return memory[fingerprint] || null;
}

/**
 * Read file as ArrayBuffer
 */
function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Export data to Excel file
 */
export function exportToExcel(data: LogisticsRecord[], filename: string = 'export.xlsx'): void {
  const worksheet = XLSX.utils.json_to_sheet(
    data.map((record, index) => ({
      '外部编码': record.externalCode || '',
      '发件人姓名': record.senderName,
      '发件人电话': record.senderPhone,
      '发件人地址': record.senderAddress,
      '收件人姓名': record.receiverName,
      '收件人电话': record.receiverPhone,
      '收件人地址': record.receiverAddress,
      '重量(kg)': record.weight,
      '件数': record.quantity,
      '温层': record.tempZone,
      '备注': record.note || '',
    }))
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
  XLSX.writeFile(workbook, filename);
}
