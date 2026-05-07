import type { LogisticsRecord, ValidationError } from '../types';

const PHONE_REGEX = /^1[3-9]\d{9}$/;
const TEMP_ZONES = ['常温', '冷藏', '冷冻'];
const TEMP_ZONE_STR = '常温/冷藏/冷冻';

/**
 * Validate a single record
 */
export function validateRecord(
  record: LogisticsRecord,
  index: number,
  existingExternalCodes?: Set<string>,
  allRecords?: LogisticsRecord[],
): ValidationError[] {
  const errors: ValidationError[] = [];
  const rowNumber = index + 1;

  // Required field validation
  if (!record.senderName || record.senderName.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'senderName', message: '发件人姓名不能为空' });
  }

  if (!record.senderPhone || record.senderPhone.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'senderPhone', message: '发件人电话不能为空' });
  } else if (!PHONE_REGEX.test(record.senderPhone.trim())) {
    errors.push({ rowIndex: index, rowNumber, field: 'senderPhone', message: '发件人电话格式错误: ' + String(record.senderPhone) });
  }

  if (!record.senderAddress || record.senderAddress.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'senderAddress', message: '发件人地址不能为空' });
  }

  if (!record.receiverName || record.receiverName.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'receiverName', message: '收件人姓名不能为空' });
  }

  if (!record.receiverPhone || record.receiverPhone.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'receiverPhone', message: '收件人电话不能为空' });
  } else if (!PHONE_REGEX.test(record.receiverPhone.trim())) {
    errors.push({ rowIndex: index, rowNumber, field: 'receiverPhone', message: '收件人电话格式错误: ' + String(record.receiverPhone) });
  }

  if (!record.receiverAddress || record.receiverAddress.trim() === '') {
    errors.push({ rowIndex: index, rowNumber, field: 'receiverAddress', message: '收件人地址不能为空' });
  }

  // Weight validation
  if (record.weight === undefined || record.weight === null || record.weight === 0) {
    errors.push({ rowIndex: index, rowNumber, field: 'weight', message: '重量不能为空' });
  } else if (typeof record.weight !== 'number' || record.weight <= 0) {
    errors.push({ rowIndex: index, rowNumber, field: 'weight', message: '重量必须为正数，当前值: ' + String(record.weight) });
  }

  // Quantity validation
  if (record.quantity === undefined || record.quantity === null || record.quantity === 0) {
    errors.push({ rowIndex: index, rowNumber, field: 'quantity', message: '件数不能为空' });
  } else if (!Number.isInteger(record.quantity) || record.quantity <= 0) {
    errors.push({ rowIndex: index, rowNumber, field: 'quantity', message: '件数必须为正整数，当前值: ' + String(record.quantity) });
  }

  // Temp zone validation
  const tempVal = record.tempZone ? String(record.tempZone) : '(空)';
  if (!record.tempZone || !TEMP_ZONES.includes(record.tempZone)) {
    errors.push({
      rowIndex: index,
      rowNumber,
      field: 'tempZone',
      message: '温层必须为以下之一: ' + TEMP_ZONE_STR + '，当前值: ' + tempVal
    });
  }

  // External code duplicate check (within current batch)
  if (record.externalCode && record.externalCode.trim() !== '') {
    const extCode = record.externalCode.trim();
    
    if (existingExternalCodes && existingExternalCodes.has(extCode)) {
      errors.push({
        rowIndex: index,
        rowNumber,
        field: 'externalCode',
        message: '外部编码已存在于数据库中: ' + extCode
      });
    }

    // Check duplicates within current batch
    if (allRecords) {
      const duplicates: Array<{ i: number }> = [];
      allRecords.forEach((r, i) => {
        if (i < index && r.externalCode && r.externalCode.trim() === extCode) {
          duplicates.push({ i });
        }
      });

      if (duplicates.length > 0) {
        const dupRowsStr = duplicates.map(d => String(d.i + 1)).join(', ');
        errors.push({
          rowIndex: index,
          rowNumber,
          field: 'externalCode',
          message: '外部编码在本批次中重复，与第 ' + dupRowsStr + ' 行重复: ' + extCode
        });
      }
    }
  }

  return errors;
}

/**
 * Validate all records at once
 */
export function validateAllRecords(
  records: LogisticsRecord[],
  existingExternalCodes?: Set<string>,
): ValidationError[] {
  const allErrors: ValidationError[] = [];

  records.forEach((record, index) => {
    const errs = validateRecord(record, index, existingExternalCodes, records);
    allErrors.push(...errs);
  });

  return allErrors;
}

/**
 * Get all unique external codes from records
 */
export function getExternalCodes(records: LogisticsRecord[]): Set<string> {
  const codes = new Set<string>();
  records.forEach(r => {
    if (r.externalCode && r.externalCode.trim() !== '') {
      codes.add(r.externalCode.trim());
    }
  });
  return codes;
}

/**
 * Check if a record has any validation errors
 */
export function recordHasErrors(
  recordIndex: number,
  errors: ValidationError[]
): { hasError: boolean; fields: Set<string>; errorMessages: string[] } {
  const recordErrors = errors.filter(e => e.rowIndex === recordIndex);
  const fields = new Set<string>(recordErrors.map(e => String(e.field)));
  const msgs: string[] = [];
  
  for (let i = 0; i < recordErrors.length; i++) {
    const e = recordErrors[i];
    msgs.push('第 ' + e.rowNumber + ' 行，' + getFieldLabel(String(e.field)) + '：' + e.message);
  }

  return {
    hasError: recordErrors.length > 0,
    fields,
    errorMessages: msgs,
  };
}

/**
 * Get Chinese label for field
 */
export function getFieldLabel(field: string): string {
  const labels: Record<string, string> = {
    externalCode: '外部编码',
    senderName: '发件人姓名',
    senderPhone: '发件人电话',
    senderAddress: '发件人地址',
    receiverName: '收件人姓名',
    receiverPhone: '收件人电话',
    receiverAddress: '收件人地址',
    weight: '重量',
    quantity: '件数',
    tempZone: '温层',
    note: '备注',
  };
  return labels[field] || field;
}
