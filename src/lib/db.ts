// Database utility - uses Vercel Postgres in production, with fallback for development
let sql: any;

try {
  const { sql: pgSql } = require('@vercel/postgres');
  sql = pgSql;
} catch {
  // Development mode - will be available on Vercel
  console.log('@vercel/postgres not found - database features will use fallback');
}

export interface OrderRecord {
  id: number;
  external_code: string | null;
  sender_name: string;
  sender_phone: string;
  sender_address: string;
  receiver_name: string;
  receiver_phone: string;
  receiver_address: string;
  weight: number;
  quantity: number;
  temp_zone: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResult {
  data: OrderRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Check if database is available
 */
function isDatabaseAvailable(): boolean {
  return !!sql && typeof sql === 'object';
}

/**
 * Insert a single order into the database
 */
export async function insertOrder(order: {
  externalCode?: string;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  weight: number;
  quantity: number;
  tempZone: string;
  note?: string;
}): Promise<{ success: boolean; id?: number; error?: string }> {
  try {
    if (!isDatabaseAvailable()) {
      // Fallback for development without database
      return { success: true, id: Math.floor(Math.random() * 10000) };
    }
    const result = await sql`
      INSERT INTO orders (
        external_code, sender_name, sender_phone, sender_address,
        receiver_name, receiver_phone, receiver_address,
        weight, quantity, temp_zone, note
      ) VALUES (
        ${order.externalCode || null},
        ${order.senderName},
        ${order.senderPhone},
        ${order.senderAddress},
        ${order.receiverName},
        ${order.receiverPhone},
        ${order.receiverAddress},
        ${order.weight},
        ${order.quantity},
        ${order.tempZone},
        ${order.note || null}
      )
      RETURNING id
    `;
    return { success: true, id: result.rows[0]?.id };
  } catch (error: any) {
    if (error?.code === '23505') {
      return { success: false, error: '外部编码已存在: ' + (order.externalCode || '') };
    }
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Get existing external codes for duplicate checking
 */
export async function getExistingExternalCodes(): Promise<Set<string>> {
  try {
    if (!isDatabaseAvailable()) {
      return new Set();
    }
    const result = await sql`
      SELECT external_code FROM orders 
      WHERE external_code IS NOT NULL AND external_code != ''
    `;
    const codes = new Set<string>();
    result.rows.forEach((row: any) => {
      if (row.external_code) codes.add(row.external_code);
    });
    return codes;
  } catch (error) {
    console.error('Error fetching external codes:', error);
    return new Set();
  }
}

/**
 * Fetch orders with pagination and filtering
 */
export async function fetchOrders({
  page = 1,
  pageSize = 20,
  externalCode,
  receiverName,
  startDate,
  endDate,
}: {
  page?: number;
  pageSize?: number;
  externalCode?: string;
  receiverName?: string;
  startDate?: string;
  endDate?: string;
}): Promise<PaginatedResult> {
  try {
    if (!isDatabaseAvailable()) {
      return {
        data: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
      };
    }

    const offset = (page - 1) * pageSize;
    
    const conditions: string[] = [];
    const params: any[] = [];

    if (externalCode) {
      conditions.push('external_code ILIKE $' + (params.length + 1));
      params.push('%' + externalCode + '%');
    }

    if (receiverName) {
      conditions.push('receiver_name ILIKE $' + (params.length + 1));
      params.push('%' + receiverName + '%');
    }

    if (startDate) {
      conditions.push('created_at >= $' + (params.length + 1));
      params.push(startDate);
    }

    if (endDate) {
      conditions.push('created_at <= $' + (params.length + 1));
      params.push(endDate);
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const countQuery = 'SELECT COUNT(*) as total FROM orders ' + whereClause;
    const countResult = await sql.query(countQuery, params);
    const total = parseInt(countResult.rows[0]?.total || '0', 10);

    const dataQuery = 'SELECT * FROM orders ' + whereClause +
      ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    const dataResult = await sql.query(dataQuery, [...params, pageSize, offset]);

    return {
      data: dataResult.rows as OrderRecord[],
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  } catch (error) {
    console.error('Error fetching orders:', error);
    return {
      data: [],
      total: 0,
      page,
      pageSize,
      totalPages: 0,
    };
  }
}
