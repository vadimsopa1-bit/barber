import type { SavedBooking } from './bookings';

export interface BookedSlot {
  date: string;
  time: string;
  masterId: string;
  status: string;
}

export interface CreateBookingRequest {
  date: string;
  time: string;
  serviceIds: string[];
  masterId: string;
  clientName: string;
  clientContact: string;
  notes?: string;
  dateLabel?: string;
  website?: string;
}

export interface CreateBookingResponse {
  ok: true;
  code: string;
  telegramSent: boolean;
  createdAt: string;
}

export class BookingApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'BookingApiError';
    this.status = status;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }
}

/**
 * Повертає валідований URL веб-додатку Google Apps Script із VITE_GAS_URL.
 */
export function getGasUrl(): string {
  const viteUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_GAS_URL
      : undefined;
  const nodeUrl =
    typeof process !== 'undefined' && process.env
      ? process.env.VITE_GAS_URL
      : undefined;
  const raw = (viteUrl ?? nodeUrl ?? '').trim();

  if (!raw) {
    throw new BookingApiError(
      'Не налаштовано адресу сервісу запису (VITE_GAS_URL).',
      500
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new BookingApiError(
      'Некоректна адреса сервісу запису (VITE_GAS_URL).',
      500
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new BookingApiError(
      'Адреса сервісу запису має використовувати HTTPS.',
      500
    );
  }

  return parsed.toString();
}

/**
 * Отримує зайняті слоти на задану дату (YYYY-MM-DD) із Google Apps Script.
 */
export async function fetchBookedSlots(
  dateIso: string,
  signal?: AbortSignal
): Promise<BookedSlot[]> {
  const baseUrl = getGasUrl();
  const separator = baseUrl.includes('?') ? '&' : '?';
  const requestUrl = `${baseUrl}${separator}date=${encodeURIComponent(dateIso)}`;

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    throw new BookingApiError(
      'Не вдалося підключитися до сервера для перевірки вільного часу.',
      0
    );
  }

  const data = (await response.json().catch(() => null)) as
    | { ok?: boolean; status?: number; slots?: unknown; error?: string }
    | null;

  if (!response.ok || data?.ok === false || !Array.isArray(data?.slots)) {
    const errorStatus =
      typeof data?.status === 'number' ? data.status : response.status;
    throw new BookingApiError(
      data?.error || 'Не вдалося завантажити зайняті слоти.',
      errorStatus
    );
  }

  return data.slots.filter(
    (slot): slot is BookedSlot =>
      Boolean(slot) &&
      typeof slot === 'object' &&
      typeof (slot as BookedSlot).date === 'string' &&
      typeof (slot as BookedSlot).time === 'string' &&
      typeof (slot as BookedSlot).masterId === 'string'
  );
}

/**
 * Надсилає нову заявку на створення запису до Google Apps Script.
 * Використовує Content-Type: text/plain;charset=utf-8, щоб уникнути зайвого CORS preflight.
 */
export async function submitBooking(
  payload: CreateBookingRequest
): Promise<CreateBookingResponse> {
  const gasUrl = getGasUrl();

  let response: Response;
  try {
    response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new BookingApiError(
      'Немає зʼєднання з сервером. Перевірте інтернет і спробуйте ще раз — введені дані збережено.',
      0
    );
  }

  const data = (await response.json().catch(() => null)) as
    | {
        ok?: boolean;
        status?: number;
        code?: string;
        telegramSent?: boolean;
        createdAt?: string;
        error?: string;
      }
    | null;

  const responseStatus =
    typeof data?.status === 'number' ? data.status : response.status;

  if (!response.ok || !data?.ok || !data.code) {
    if (responseStatus === 409) {
      throw new BookingApiError(
        data?.error || 'Цей час щойно зайняли. Оберіть інший вільний слот.',
        409
      );
    }

    throw new BookingApiError(
      data?.error || 'Не вдалося підтвердити запис. Спробуйте ще раз — дані не втрачено.',
      responseStatus
    );
  }

  return {
    ok: true,
    code: data.code,
    telegramSent: Boolean(data.telegramSent),
    createdAt: data.createdAt || new Date().toISOString(),
  };
}

/**
 * Обʼєднує локальні записи користувача з зайнятими слотами із сервера
 * для перевірки зайнятості часу в календарі.
 */
export function mergeBookedSlots(
  localBookings: SavedBooking[],
  remoteSlots: BookedSlot[]
): SavedBooking[] {
  if (remoteSlots.length === 0) {
    return localBookings;
  }

  const seen = new Set(
    localBookings.map((b) => `${b.date}|${b.time}|${b.masterId}`)
  );

  const syntheticRemote: SavedBooking[] = [];
  for (let i = 0; i < remoteSlots.length; i += 1) {
    const slot = remoteSlots[i];
    const key = `${slot.date}|${slot.time}|${slot.masterId}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    syntheticRemote.push({
      code: `remote-${i}`,
      serviceIds: [],
      serviceNames: [],
      masterId: slot.masterId,
      masterName: '',
      date: slot.date,
      dateLabel: '',
      time: slot.time,
      totalPriceUah: 0,
      totalDurationMin: 0,
      clientName: '',
      clientContact: '',
      createdAt: '',
    });
  }

  return [...localBookings, ...syntheticRemote];
}
