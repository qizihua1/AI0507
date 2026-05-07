// Core types for the logistics Excel import application

export interface LogisticsRecord {
  id?: string; // Frontend-only unique ID for table rows
  externalCode?: string; // 外部编码 (optional)
  senderName: string; // 发件人姓名
  senderPhone: string; // 发件人电话
  senderAddress: string; // 发件人地址
  receiverName: string; // 收件人姓名
  receiverPhone: string; // 收件人电话
  receiverAddress: string; // 收件人地址
  weight: number; // 重量 (kg)
  quantity: number; // 件数
  tempZone: '常温' | '冷藏' | '冷冻'; // 温层
  note?: string; // 备注 (optional)
  [key: string]: string | number | undefined; // Index signature for dynamic access
}

export interface ColumnMapping {
  [excelColumn: string]: keyof LogisticsRecord | null;
}

export interface TemplateFingerprint {
  columns: string[];
  hash: string;
}

export interface TemplateMemory {
  fingerprint: string;
  columnMapping: ColumnMapping;
  createdAt: number;
  updatedAt: number;
}

export interface ParseResult {
  success: boolean;
  data: LogisticsRecord[];
  errors: ParseError[];
  templateName?: string;
  sheetName?: string;
  headerRowIndex?: number;
  detectedMapping?: ColumnMapping;
  templateMatched?: boolean;
}

export interface ParseError {
  row: number;
  field?: string;
  message: string;
  type: 'file' | 'header' | 'data' | 'validation';
}

export interface ValidationError {
  rowIndex: number; // 0-based index in the data array
  rowNumber: number; // 1-based row number in the original file (after header)
  field: keyof LogisticsRecord;
  message: string;
}

export interface SubmitResult {
  success: boolean;
  totalRows: number;
  successCount: number;
  failureCount: number;
  errors: Array<{
    row: number;
    message: string;
  }>;
}

export interface OrderRecord extends LogisticsRecord {
  id: string; // Database ID
  createdAt: string;
  updatedAt: string;
}

export interface OrderQuery {
  page: number;
  pageSize: number;
  externalCode?: string;
  receiverName?: string;
  startDate?: string;
  endDate?: string;
}

export interface PaginatedResult {
  data: OrderRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Column name aliases for auto-detection
export const COLUMN_ALIASES: Record<string, string[]> = {
  externalCode: ['外部编码', '外部单号', 'External Code', 'Ref Code', '订单编号', '单号'],
  senderName: ['发件人姓名', '发件人', 'Sender', '寄件人', 'Sender Name', '发货人'],
  senderPhone: ['发件人电话', '发件人手机', 'Sender Tel', 'Sender Phone', '寄件人电话', '发货人电话'],
  senderAddress: ['发件人地址', 'Sender Address', '寄件人地址', '发货人地址'],
  receiverName: ['收件人姓名', '收件人', 'Receiver', '收货人', '收方', 'Receiver Name', '客户名称'],
  receiverPhone: ['收件人电话', '收件人手机', 'Receiver Tel', 'Receiver Phone', '收货人电话', '客户电话'],
  receiverAddress: ['收件人地址', 'Receiver Address', '收货人地址', '收方地址', '客户地址'],
  weight: ['重量', 'Weight', '重量(kg)', 'Weight(kg)', 'Weight(KG)', '货物重量'],
  quantity: ['件数', 'Qty', 'Quantity', '包裹数量', 'Number of Packages'],
  tempZone: ['温层', 'Temp Zone', 'Temperature', '温度层', '温控'],
  note: ['备注', 'Note', '备注信息', '说明'],
};

export type LogisticsRecordKey = keyof LogisticsRecord;
