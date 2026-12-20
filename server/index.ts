import 'dotenv/config';
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  appendBookingToSheet,
  getBookedSlotsFromSheet,
  type BookedSlot,
  type SheetBookingInput,
} from './sheets';
import { sendBookingToTelegram, type TelegramBookingInput, type TelegramSendResult } from './telegram';

export interface CatalogService {
  id: string;
  name: string;
  priceUah: number;
  durationMin: number;
}

export interface CatalogMaster {
  id: string;
  name: string;
}

export const ANY_MASTER_ID = 'any';

/**
 * Серверний довідник послуг (джерело істини для цін і тривалості).
 * Синхронізований із каталогом клієнтської частини.
 */
export const SERVICES_CATALOG: readonly CatalogService[] = [
  {
    id: 'srv-signature-cut',
    name: 'Чоловіча стрижка',
    priceUah: 850,
    durationMin: 60,
  },
  {
    id: 'srv-beard-arch',
    name: 'Борода',
    priceUah: 550,
    durationMin: 40,
  },
  {
    id: 'srv-cut-beard',
    name: 'Стрижка та борода',
    priceUah: 1250,
    durationMin: 95,
  },
];

export const MASTERS_CATALOG: readonly CatalogMaster[] = [
  { id: 'mst-kovalenko', name: 'Дмитро Коваленко' },
  { id: 'mst-bondar', name: 'Максим Бондар' },
  { id: 'mst-savchenko', name: 'Андрій Савченко' },
];

export const SLOTS_CACHE_TTL_MS = 20_000;
const MAX_CACHE_ENTRIES = 200;
const DEFAULT_PORT = 3001;
const DEFAULT_CORS_ORIGIN = 'http://localhost:3000';

const DATE_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidIsoDate(value: string): boolean {
  if (!DATE_ISO_PATTERN.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const createBookingSchema = z.object({
  date: z
    .string()
    .trim()
    .refine(isValidIsoDate, 'Вкажіть коректну дату у форматі YYYY-MM-DD'),
  time: z
    .string()
    .trim()
    .regex(TIME_HHMM_PATTERN, 'Вкажіть коректний час у форматі HH:MM'),
  serviceIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Оберіть щонайменше одну послугу')
    .max(10, 'Забагато послуг в одному записі'),
  masterId: z.string().trim().min(1, 'Оберіть майстра').max(64),
  clientName: z
    .string()
    .trim()
    .min(2, "Ім'я має містити щонайменше 2 символи")
    .max(100, "Ім'я занадто довге"),
  clientContact: z
    .string()
    .trim()
    .min(4, 'Вкажіть телефон або Telegram (щонайменше 4 символи)')
    .max(120, 'Контакт занадто довгий'),
  notes: z.string().trim().max(500, 'Нотатка занадто довга').optional(),
  dateLabel: z.string().trim().max(60).optional(),
  // Honeypot-поле: для живих користувачів завжди порожнє
  website: z.string().optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export function generateBookingCode(): string {
  return `K-${randomInt(1000, 10000)}`;
}

export function resolveServicesFromCatalog(serviceIds: string[]): {
  services: CatalogService[];
  serviceNames: string[];
  totalPriceUah: number;
  totalDurationMin: number;
} | null {
  const uniqueIds = Array.from(new Set(serviceIds));
  const catalogById = new Map(SERVICES_CATALOG.map((s) => [s.id, s]));
  const services: CatalogService[] = [];

  for (const id of uniqueIds) {
    const found = catalogById.get(id);
    if (!found) {
      return null;
    }
    services.push(found);
  }

  return {
    services,
    serviceNames: services.map((s) => s.name),
    totalPriceUah: services.reduce((sum, s) => sum + s.priceUah, 0),
    totalDurationMin: services.reduce((sum, s) => sum + s.durationMin, 0),
  };
}

export function resolveAvailableMaster(
  requestedMasterId: string,
  bookedSlots: readonly BookedSlot[],
  dateIso: string,
  time: string
): { master: CatalogMaster } | { error: 'not_found' | 'conflict' } {
  const busyMasterIds = new Set(
    bookedSlots
      .filter((slot) => slot.date === dateIso && slot.time === time)
      .map((slot) => slot.masterId)
  );

  if (requestedMasterId === ANY_MASTER_ID) {
    const freeMaster = MASTERS_CATALOG.find((m) => !busyMasterIds.has(m.id));
    if (!freeMaster) {
      return { error: 'conflict' };
    }
    return { master: freeMaster };
  }

  const master = MASTERS_CATALOG.find((m) => m.id === requestedMasterId);
  if (!master) {
    return { error: 'not_found' };
  }

  if (busyMasterIds.has(master.id)) {
    return { error: 'conflict' };
  }

  return { master };
}

function parseCorsOrigins(rawOrigin: string | undefined): string[] {
  const source = rawOrigin?.trim() || DEFAULT_CORS_ORIGIN;
  return source
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

interface CacheEntry {
  expiresAt: number;
  slots: BookedSlot[];
}

export interface ServerDependencies {
  getBookedSlots?: (dateIso: string) => Promise<BookedSlot[]>;
  appendBooking?: (booking: SheetBookingInput) => Promise<{ updatedRange: string | null }>;
  sendTelegram?: (booking: TelegramBookingInput) => Promise<TelegramSendResult>;
  corsOrigin?: string;
  rateLimitMax?: number;
  nodeEnv?: string;
  distDir?: string;
  now?: () => number;
}

export function createApp(deps: ServerDependencies = {}) {
  const getBookedSlots = deps.getBookedSlots ?? getBookedSlotsFromSheet;
  const appendBooking = deps.appendBooking ?? appendBookingToSheet;
  const sendTelegram = deps.sendTelegram ?? sendBookingToTelegram;
  const allowedOrigins = parseCorsOrigins(deps.corsOrigin ?? process.env.CORS_ORIGIN);
  const now = deps.now ?? Date.now;
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV;
  const distDir = path.resolve(deps.distDir ?? path.join(process.cwd(), 'dist'));

  const slotsCache = new Map<string, CacheEntry>();

  function getCachedSlots(dateIso: string): BookedSlot[] | null {
    const entry = slotsCache.get(dateIso);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt <= now()) {
      slotsCache.delete(dateIso);
      return null;
    }
    return entry.slots;
  }

  function setCachedSlots(dateIso: string, slots: BookedSlot[]): void {
    if (slotsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = slotsCache.keys().next().value;
      if (oldestKey !== undefined) {
        slotsCache.delete(oldestKey);
      }
    }
    slotsCache.set(dateIso, {
      expiresAt: now() + SLOTS_CACHE_TTL_MS,
      slots,
    });
  }

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    cors({
      origin(origin, callback) {
        // Дозволяємо запити без заголовка Origin (same-origin, curl, healthcheck)
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })
  );

  app.use(express.json({ limit: '100kb' }));

  const createBookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.rateLimitMax ?? 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: 'Забагато запитів. Будь ласка, спробуйте через кілька хвилин.',
    },
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/bookings/slots', async (req: Request, res: Response) => {
    const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';

    if (!isValidIsoDate(rawDate)) {
      res.status(400).json({
        ok: false,
        error: 'Вкажіть коректну дату у форматі YYYY-MM-DD',
      });
      return;
    }

    const cachedSlots = getCachedSlots(rawDate);
    if (cachedSlots !== null) {
      res.json({
        ok: true,
        date: rawDate,
        slots: cachedSlots,
        cached: true,
      });
      return;
    }

    try {
      const slots = await getBookedSlots(rawDate);
      setCachedSlots(rawDate, slots);
      res.json({
        ok: true,
        date: rawDate,
        slots,
        cached: false,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Не вдалося завантажити зайняті слоти. Спробуйте пізніше.',
      });
    }
  });

  app.post('/api/bookings', createBookingLimiter, async (req: Request, res: Response) => {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        ok: false,
        error: firstIssue?.message ?? 'Перевірте правильність заповнених полів.',
      });
      return;
    }

    const input = parsed.data;

    // Тихе відхилення спам-ботів при заповненому honeypot-полі
    if (input.website && input.website.trim().length > 0) {
      res.status(200).json({
        ok: true,
        code: generateBookingCode(),
        telegramSent: false,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    // Серверний перерахунок суми й тривалості за каталогом
    const resolvedServices = resolveServicesFromCatalog(input.serviceIds);
    if (!resolvedServices) {
      res.status(400).json({
        ok: false,
        error: 'Обрано невідому послугу.',
      });
      return;
    }

    let existingSlots: BookedSlot[];
    try {
      existingSlots = await getBookedSlots(input.date);
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Не вдалося перевірити вільний час. Спробуйте пізніше.',
      });
      return;
    }

    const masterDecision = resolveAvailableMaster(
      input.masterId,
      existingSlots,
      input.date,
      input.time
    );

    if ('error' in masterDecision) {
      if (masterDecision.error === 'not_found') {
        res.status(400).json({
          ok: false,
          error: 'Обрано невідомого майстра.',
        });
        return;
      }

      res.status(409).json({
        ok: false,
        error: 'Цей час уже зайнятий. Оберіть інший слот або майстра.',
      });
      return;
    }

    const code = generateBookingCode();
    const createdAt = new Date().toISOString();

    const sheetBooking: SheetBookingInput = {
      code,
      createdAt,
      date: input.date,
      time: input.time,
      masterId: masterDecision.master.id,
      masterName: masterDecision.master.name,
      serviceNames: resolvedServices.serviceNames,
      totalPriceUah: resolvedServices.totalPriceUah,
      totalDurationMin: resolvedServices.totalDurationMin,
      clientName: input.clientName,
      clientContact: input.clientContact,
      notes: input.notes,
    };

    try {
      await appendBooking(sheetBooking);
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Не вдалося зберегти запис. Спробуйте ще раз через хвилину.',
      });
      return;
    }

    // Скидаємо кеш слотів одразу після успішного запису в таблицю
    slotsCache.delete(input.date);

    const telegramResult = await sendTelegram({
      code,
      date: input.date,
      dateLabel: input.dateLabel,
      time: input.time,
      masterName: masterDecision.master.name,
      serviceNames: resolvedServices.serviceNames,
      totalPriceUah: resolvedServices.totalPriceUah,
      totalDurationMin: resolvedServices.totalDurationMin,
      clientName: input.clientName,
      clientContact: input.clientContact,
      notes: input.notes,
    });

    res.status(201).json({
      ok: true,
      code,
      telegramSent: telegramResult.sent,
      createdAt,
    });
  });

  // Невідомі API-маршрути завжди повертають JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      error: 'Маршрут не знайдено',
    });
  });

  if (nodeEnv === 'production' && fs.existsSync(distDir)) {
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'Маршрут не знайдено' });
        return;
      }
      if (!indexHtmlPath.startsWith(distDir + path.sep)) {
        res.status(403).end();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  // Обробка помилок парсингу JSON (без витоку стектрейсу)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({
        ok: false,
        error: 'Некоректний формат JSON у запиті.',
      });
      return;
    }

    res.status(500).json({
      ok: false,
      error: 'Внутрішня помилка сервера.',
    });
  });

  return app;
}

const currentFilePath = fileURLToPath(import.meta.url);
const executedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (executedFilePath === currentFilePath) {
  const port = Number.parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10) || DEFAULT_PORT;
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`КАНТ сервер запущено на порту ${port}`);
  });
}
