import type { SheetBookingInput } from './sheets';

export const TELEGRAM_TIMEOUT_MS = 8000;
const TELEGRAM_API_BASE = 'https://api.telegram.org';
const TELEGRAM_TOKEN_PATTERN = /^\d+:[A-Za-z0-9_-]+$/;

export interface TelegramBookingInput
  extends Pick<
    SheetBookingInput,
    | 'code'
    | 'date'
    | 'time'
    | 'masterName'
    | 'serviceNames'
    | 'totalPriceUah'
    | 'totalDurationMin'
    | 'clientName'
    | 'clientContact'
    | 'notes'
  > {
  dateLabel?: string;
}

export type TelegramSendResult =
  | { sent: true; messageId?: number }
  | { sent: false; error: string };

export interface TelegramSendOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Екранує спеціальні символи HTML для Telegram Bot API (parse_mode: "HTML").
 */
export function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function scrubSecret(message: string, token: string): string {
  if (!token) {
    return message;
  }
  return message.split(token).join('[REDACTED]');
}

function formatCodeTag(code: string): string {
  const trimmed = code.trim();
  const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return escapeTelegramHtml(normalized);
}

function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe} ₴`;
}

function formatDuration(minutes: number): string {
  const safe = Number.isFinite(minutes) ? Math.round(minutes) : 0;
  return `${safe} хв`;
}

/**
 * Формує читабельне HTML-повідомлення про новий запис для адміністратора барбершопу.
 * Усі користувацькі поля екрануються перед вставкою.
 */
export function formatBookingTelegramMessage(booking: TelegramBookingInput): string {
  const dateDisplay = booking.dateLabel?.trim() || booking.date.trim();
  const servicesList = Array.isArray(booking.serviceNames)
    ? booking.serviceNames.map((s) => s.trim()).filter(Boolean)
    : [];
  const servicesText =
    servicesList.length > 0
      ? servicesList.map((s) => `• ${escapeTelegramHtml(s)}`).join('\n')
      : '—';

  const lines: string[] = [
    `<b>Новий запис у КАНТ · ${formatCodeTag(booking.code)}</b>`,
    '',
    `<b>Дата:</b> ${escapeTelegramHtml(dateDisplay)}`,
    `<b>Час:</b> ${escapeTelegramHtml(booking.time.trim())}`,
    `<b>Майстер:</b> ${escapeTelegramHtml(booking.masterName.trim())}`,
    '',
    `<b>Послуги:</b>`,
    servicesText,
    `<b>Сума:</b> ${escapeTelegramHtml(formatPrice(booking.totalPriceUah))}`,
    `<b>Тривалість:</b> ${escapeTelegramHtml(formatDuration(booking.totalDurationMin))}`,
    '',
    `<b>Клієнт:</b> ${escapeTelegramHtml(booking.clientName.trim())}`,
    `<b>Контакт:</b> ${escapeTelegramHtml(booking.clientContact.trim())}`,
  ];

  const notes = booking.notes?.trim();
  if (notes) {
    lines.push(`<b>Нотатки:</b> ${escapeTelegramHtml(notes)}`);
  }

  return lines.join('\n');
}

/**
 * Надсилає сповіщення про новий запис у Telegram через Bot API.
 * Ніколи не кидає фатальну помилку — повертає `{ sent: false, error }`,
 * щоб збереження запису в Google Sheets не блокувалося.
 */
export async function sendBookingToTelegram(
  booking: TelegramBookingInput,
  options: TelegramSendOptions = {}
): Promise<TelegramSendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? '';

  if (!token || !chatId) {
    return {
      sent: false,
      error: 'Не задано TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID у змінних середовища',
    };
  }

  if (!TELEGRAM_TOKEN_PATTERN.test(token)) {
    return {
      sent: false,
      error: 'Некоректний формат TELEGRAM_BOT_TOKEN',
    };
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? TELEGRAM_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: formatBookingTelegramMessage(booking),
        parse_mode: 'HTML',
        link_preview_options: {
          is_disabled: true,
        },
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; description?: string; result?: { message_id?: number } }
      | null;

    if (!response.ok || !data?.ok) {
      const apiError = data?.description
        ? scrubSecret(data.description, token)
        : `HTTP ${response.status}`;
      return {
        sent: false,
        error: `Помилка Telegram API: ${apiError}`,
      };
    }

    return {
      sent: true,
      messageId: data.result?.message_id,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        sent: false,
        error: `Таймаут з'єднання з Telegram (${timeoutMs} мс)`,
      };
    }

    const message = err instanceof Error ? err.message : 'Невідома помилка мережі';
    return {
      sent: false,
      error: `Не вдалося надіслати сповіщення в Telegram: ${scrubSecret(message, token)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}
