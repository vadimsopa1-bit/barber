import { createHash } from 'node:crypto';
import { google, type sheets_v4 } from 'googleapis';

export const DEFAULT_SHEET_NAME = 'Записи';

export const SHEET_HEADERS = [
  'Код',
  'Дата створення',
  'Дата візиту',
  'Час',
  'Майстер',
  'ID майстра',
  'Послуги',
  'Сума (₴)',
  'Тривалість (хв)',
  "Ім'я",
  'Телефон/TG',
  'Нотатки',
  'Статус',
] as const;

export const NEW_BOOKING_STATUS = 'Новий';
export const CANCELLED_BOOKING_STATUS = 'Скасовано';

const HEADER_RANGE_END_COL = 'M';
const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

export interface SheetBookingInput {
  code: string;
  createdAt?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  masterName: string;
  masterId: string;
  serviceNames: string[];
  totalPriceUah: number;
  totalDurationMin: number;
  clientName: string;
  clientContact: string;
  notes?: string;
  status?: string;
}

export interface BookedSlot {
  date: string;
  time: string;
  masterId: string;
  status: string;
}

export interface SheetsEnvConfig {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
  sheetName: string;
}

/**
 * Нормалізує приватний ключ Service Account:
 * прибирає зайві зовнішні лапки (якщо хостинг їх додає) і перетворює `\\n` у реальні переноси рядків.
 */
export function normalizePrivateKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1)
      : trimmed;

  return unquoted.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
}

/**
 * Екранує назву аркуша для A1-нотації Google Sheets API.
 */
export function formatSheetRange(sheetName: string, cellRange: string): string {
  const safeName = sheetName.replace(/'/g, "''");
  return `'${safeName}'!${cellRange}`;
}

/**
 * Безпечно очищає значення від зайвих пробілів по краях.
 */
function sanitizeTextCell(value: string | undefined): string {
  if (!value) {
    return '';
  }
  return value.replace(/\r?\n/g, ' ').trim();
}

/**
 * Формує рядок таблиці у точному порядку заголовків SHEET_HEADERS.
 */
export function buildBookingRow(booking: SheetBookingInput): Array<string | number> {
  const createdAt = booking.createdAt?.trim() || new Date().toISOString();
  const servicesText = Array.isArray(booking.serviceNames)
    ? booking.serviceNames.map((s) => sanitizeTextCell(s)).filter(Boolean).join(', ')
    : '';
  const status = sanitizeTextCell(booking.status) || NEW_BOOKING_STATUS;

  return [
    sanitizeTextCell(booking.code),
    createdAt,
    sanitizeTextCell(booking.date),
    sanitizeTextCell(booking.time),
    sanitizeTextCell(booking.masterName),
    sanitizeTextCell(booking.masterId),
    servicesText,
    Number.isFinite(booking.totalPriceUah) ? booking.totalPriceUah : 0,
    Number.isFinite(booking.totalDurationMin) ? booking.totalDurationMin : 0,
    sanitizeTextCell(booking.clientName),
    sanitizeTextCell(booking.clientContact),
    sanitizeTextCell(booking.notes),
    status,
  ];
}

/**
 * Перетворює сирі рядки Google Sheets у список зайнятих слотів для вказаної дати,
 * ігноруючи заголовок та записи зі статусом «Скасовано».
 */
export function parseBookedSlots(
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  dateIso: string
): BookedSlot[] {
  const targetDate = dateIso.trim();
  if (!targetDate) {
    return [];
  }

  const slots: BookedSlot[] = [];
  const cancelledLower = CANCELLED_BOOKING_STATUS.toLowerCase();

  for (const row of rows) {
    if (!row || row.length === 0) {
      continue;
    }

    const date = String(row[2] ?? '').trim();
    const time = String(row[3] ?? '').trim();
    const masterId = String(row[5] ?? '').trim();
    const status = String(row[12] ?? '').trim() || NEW_BOOKING_STATUS;

    if (!date || !time || !masterId) {
      continue;
    }

    if (date !== targetDate) {
      continue;
    }

    if (status.toLowerCase() === cancelledLower) {
      continue;
    }

    slots.push({
      date,
      time,
      masterId,
      status,
    });
  }

  return slots;
}

/**
 * Зчитує та перевіряє обов'язкові змінні середовища для Google Sheets API.
 */
export function getSheetsConfig(): SheetsEnvConfig {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID?.trim() ?? '';
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ?? '';
  const rawPrivateKey = process.env.GOOGLE_PRIVATE_KEY ?? '';
  const sheetName = process.env.GOOGLE_SHEET_NAME?.trim() || DEFAULT_SHEET_NAME;

  const missing: string[] = [];
  if (!spreadsheetId) missing.push('GOOGLE_SHEET_ID');
  if (!clientEmail) missing.push('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  if (!rawPrivateKey.trim()) missing.push('GOOGLE_PRIVATE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Відсутні змінні середовища для Google Sheets: ${missing.join(', ')}`
    );
  }

  return {
    spreadsheetId,
    clientEmail,
    privateKey: normalizePrivateKey(rawPrivateKey),
    sheetName,
  };
}

let cachedSheetsClient: {
  keySignature: string;
  client: sheets_v4.Sheets;
} | null = null;

function getSheetsClient(config: SheetsEnvConfig): sheets_v4.Sheets {
  const keySignature = createHash('sha256')
    .update(`${config.clientEmail}\0${config.privateKey}`)
    .digest('hex');
  if (cachedSheetsClient && cachedSheetsClient.keySignature === keySignature) {
    return cachedSheetsClient.client;
  }

  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: config.privateKey,
    scopes: SHEETS_SCOPES,
  });

  const client = google.sheets({ version: 'v4', auth });
  cachedSheetsClient = { keySignature, client };
  return client;
}

/**
 * Перевіряє перший рядок аркуша. Якщо аркуш порожній — записує заголовки колонок.
 */
export async function ensureHeaderRow(): Promise<void> {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);
  const headerRange = formatSheetRange(config.sheetName, `A1:${HEADER_RANGE_END_COL}1`);

  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId: config.spreadsheetId,
    range: headerRange,
  });

  const firstRow = existing.data.values?.[0] ?? [];
  const hasAnyHeader = firstRow.some((cell) => String(cell ?? '').trim().length > 0);
  if (hasAnyHeader) {
    return;
  }

  await sheets.spreadsheets.values.update({
    spreadsheetId: config.spreadsheetId,
    range: headerRange,
    valueInputOption: 'RAW',
    requestBody: {
      values: [[...SHEET_HEADERS]],
    },
  });
}

/**
 * Додає новий запис у Google Таблицю зі статусом «Новий».
 * Використовує valueInputOption: 'RAW', щоб уникнути формульної ін'єкції та зберегти телефони як текст.
 */
export async function appendBookingToSheet(
  booking: SheetBookingInput
): Promise<{ updatedRange: string | null }> {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);

  await ensureHeaderRow();

  const rowValues = buildBookingRow({
    ...booking,
    status: NEW_BOOKING_STATUS,
  });

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: config.spreadsheetId,
    range: formatSheetRange(config.sheetName, `A:${HEADER_RANGE_END_COL}`),
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: {
      values: [rowValues],
    },
  });

  return {
    updatedRange: response.data.updates?.updatedRange ?? null,
  };
}

/**
 * Повертає всі зайняті слоти на задану дату (YYYY-MM-DD),
 * ігноруючи рядки зі статусом «Скасовано».
 */
export async function getBookedSlotsFromSheet(dateIso: string): Promise<BookedSlot[]> {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);

  await ensureHeaderRow();

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: config.spreadsheetId,
    range: formatSheetRange(config.sheetName, `A2:${HEADER_RANGE_END_COL}`),
  });

  const rows = response.data.values ?? [];
  return parseBookedSlots(rows, dateIso);
}
