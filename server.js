// server/index.ts
import "dotenv/config";
import { randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";

// server/sheets.ts
import { createHash } from "node:crypto";
import { google } from "googleapis";
var DEFAULT_SHEET_NAME = "\u0417\u0430\u043F\u0438\u0441\u0438";
var SHEET_HEADERS = [
  "\u041A\u043E\u0434",
  "\u0414\u0430\u0442\u0430 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043D\u044F",
  "\u0414\u0430\u0442\u0430 \u0432\u0456\u0437\u0438\u0442\u0443",
  "\u0427\u0430\u0441",
  "\u041C\u0430\u0439\u0441\u0442\u0435\u0440",
  "ID \u043C\u0430\u0439\u0441\u0442\u0440\u0430",
  "\u041F\u043E\u0441\u043B\u0443\u0433\u0438",
  "\u0421\u0443\u043C\u0430 (\u20B4)",
  "\u0422\u0440\u0438\u0432\u0430\u043B\u0456\u0441\u0442\u044C (\u0445\u0432)",
  "\u0406\u043C'\u044F",
  "\u0422\u0435\u043B\u0435\u0444\u043E\u043D/TG",
  "\u041D\u043E\u0442\u0430\u0442\u043A\u0438",
  "\u0421\u0442\u0430\u0442\u0443\u0441"
];
var NEW_BOOKING_STATUS = "\u041D\u043E\u0432\u0438\u0439";
var CANCELLED_BOOKING_STATUS = "\u0421\u043A\u0430\u0441\u043E\u0432\u0430\u043D\u043E";
var HEADER_RANGE_END_COL = "M";
var SHEETS_SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
function normalizePrivateKey(rawKey) {
  const trimmed = rawKey.trim();
  const unquoted = trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'") ? trimmed.slice(1, -1) : trimmed;
  return unquoted.replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();
}
function formatSheetRange(sheetName, cellRange) {
  const safeName = sheetName.replace(/'/g, "''");
  return `'${safeName}'!${cellRange}`;
}
function sanitizeTextCell(value) {
  if (!value) {
    return "";
  }
  return value.replace(/\r?\n/g, " ").trim();
}
function buildBookingRow(booking) {
  const createdAt = booking.createdAt?.trim() || (/* @__PURE__ */ new Date()).toISOString();
  const servicesText = Array.isArray(booking.serviceNames) ? booking.serviceNames.map((s) => sanitizeTextCell(s)).filter(Boolean).join(", ") : "";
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
    status
  ];
}
function parseBookedSlots(rows, dateIso) {
  const targetDate = dateIso.trim();
  if (!targetDate) {
    return [];
  }
  const slots = [];
  const cancelledLower = CANCELLED_BOOKING_STATUS.toLowerCase();
  for (const row of rows) {
    if (!row || row.length === 0) {
      continue;
    }
    const date = String(row[2] ?? "").trim();
    const time = String(row[3] ?? "").trim();
    const masterId = String(row[5] ?? "").trim();
    const status = String(row[12] ?? "").trim() || NEW_BOOKING_STATUS;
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
      status
    });
  }
  return slots;
}
function getSheetsConfig() {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID?.trim() ?? "";
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() ?? "";
  const rawPrivateKey = process.env.GOOGLE_PRIVATE_KEY ?? "";
  const sheetName = process.env.GOOGLE_SHEET_NAME?.trim() || DEFAULT_SHEET_NAME;
  const missing = [];
  if (!spreadsheetId) missing.push("GOOGLE_SHEET_ID");
  if (!clientEmail) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!rawPrivateKey.trim()) missing.push("GOOGLE_PRIVATE_KEY");
  if (missing.length > 0) {
    throw new Error(
      `\u0412\u0456\u0434\u0441\u0443\u0442\u043D\u0456 \u0437\u043C\u0456\u043D\u043D\u0456 \u0441\u0435\u0440\u0435\u0434\u043E\u0432\u0438\u0449\u0430 \u0434\u043B\u044F Google Sheets: ${missing.join(", ")}`
    );
  }
  return {
    spreadsheetId,
    clientEmail,
    privateKey: normalizePrivateKey(rawPrivateKey),
    sheetName
  };
}
var cachedSheetsClient = null;
function getSheetsClient(config) {
  const keySignature = createHash("sha256").update(`${config.clientEmail}\0${config.privateKey}`).digest("hex");
  if (cachedSheetsClient && cachedSheetsClient.keySignature === keySignature) {
    return cachedSheetsClient.client;
  }
  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: config.privateKey,
    scopes: SHEETS_SCOPES
  });
  const client = google.sheets({ version: "v4", auth });
  cachedSheetsClient = { keySignature, client };
  return client;
}
async function ensureHeaderRow() {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);
  const headerRange = formatSheetRange(config.sheetName, `A1:${HEADER_RANGE_END_COL}1`);
  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId: config.spreadsheetId,
    range: headerRange
  });
  const firstRow = existing.data.values?.[0] ?? [];
  const hasAnyHeader = firstRow.some((cell) => String(cell ?? "").trim().length > 0);
  if (hasAnyHeader) {
    return;
  }
  await sheets.spreadsheets.values.update({
    spreadsheetId: config.spreadsheetId,
    range: headerRange,
    valueInputOption: "RAW",
    requestBody: {
      values: [[...SHEET_HEADERS]]
    }
  });
}
async function appendBookingToSheet(booking) {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);
  await ensureHeaderRow();
  const rowValues = buildBookingRow({
    ...booking,
    status: NEW_BOOKING_STATUS
  });
  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: config.spreadsheetId,
    range: formatSheetRange(config.sheetName, `A:${HEADER_RANGE_END_COL}`),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [rowValues]
    }
  });
  return {
    updatedRange: response.data.updates?.updatedRange ?? null
  };
}
async function getBookedSlotsFromSheet(dateIso) {
  const config = getSheetsConfig();
  const sheets = getSheetsClient(config);
  await ensureHeaderRow();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: config.spreadsheetId,
    range: formatSheetRange(config.sheetName, `A2:${HEADER_RANGE_END_COL}`)
  });
  const rows = response.data.values ?? [];
  return parseBookedSlots(rows, dateIso);
}

// server/telegram.ts
var TELEGRAM_TIMEOUT_MS = 8e3;
var TELEGRAM_API_BASE = "https://api.telegram.org";
var TELEGRAM_TOKEN_PATTERN = /^\d+:[A-Za-z0-9_-]+$/;
function escapeTelegramHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function scrubSecret(message, token) {
  if (!token) {
    return message;
  }
  return message.split(token).join("[REDACTED]");
}
function formatCodeTag(code) {
  const trimmed = code.trim();
  const normalized = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  return escapeTelegramHtml(normalized);
}
function formatPrice(amount) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe} \u20B4`;
}
function formatDuration(minutes) {
  const safe = Number.isFinite(minutes) ? Math.round(minutes) : 0;
  return `${safe} \u0445\u0432`;
}
function formatBookingTelegramMessage(booking) {
  const dateDisplay = booking.dateLabel?.trim() || booking.date.trim();
  const servicesList = Array.isArray(booking.serviceNames) ? booking.serviceNames.map((s) => s.trim()).filter(Boolean) : [];
  const servicesText = servicesList.length > 0 ? servicesList.map((s) => `\u2022 ${escapeTelegramHtml(s)}`).join("\n") : "\u2014";
  const lines = [
    `<b>\u041D\u043E\u0432\u0438\u0439 \u0437\u0430\u043F\u0438\u0441 \u0443 \u041A\u0410\u041D\u0422 \xB7 ${formatCodeTag(booking.code)}</b>`,
    "",
    `<b>\u0414\u0430\u0442\u0430:</b> ${escapeTelegramHtml(dateDisplay)}`,
    `<b>\u0427\u0430\u0441:</b> ${escapeTelegramHtml(booking.time.trim())}`,
    `<b>\u041C\u0430\u0439\u0441\u0442\u0435\u0440:</b> ${escapeTelegramHtml(booking.masterName.trim())}`,
    "",
    `<b>\u041F\u043E\u0441\u043B\u0443\u0433\u0438:</b>`,
    servicesText,
    `<b>\u0421\u0443\u043C\u0430:</b> ${escapeTelegramHtml(formatPrice(booking.totalPriceUah))}`,
    `<b>\u0422\u0440\u0438\u0432\u0430\u043B\u0456\u0441\u0442\u044C:</b> ${escapeTelegramHtml(formatDuration(booking.totalDurationMin))}`,
    "",
    `<b>\u041A\u043B\u0456\u0454\u043D\u0442:</b> ${escapeTelegramHtml(booking.clientName.trim())}`,
    `<b>\u041A\u043E\u043D\u0442\u0430\u043A\u0442:</b> ${escapeTelegramHtml(booking.clientContact.trim())}`
  ];
  const notes = booking.notes?.trim();
  if (notes) {
    lines.push(`<b>\u041D\u043E\u0442\u0430\u0442\u043A\u0438:</b> ${escapeTelegramHtml(notes)}`);
  }
  return lines.join("\n");
}
async function sendBookingToTelegram(booking, options = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? "";
  if (!token || !chatId) {
    return {
      sent: false,
      error: "\u041D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E TELEGRAM_BOT_TOKEN \u0430\u0431\u043E TELEGRAM_CHAT_ID \u0443 \u0437\u043C\u0456\u043D\u043D\u0438\u0445 \u0441\u0435\u0440\u0435\u0434\u043E\u0432\u0438\u0449\u0430"
    };
  }
  if (!TELEGRAM_TOKEN_PATTERN.test(token)) {
    return {
      sent: false,
      error: "\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 TELEGRAM_BOT_TOKEN"
    };
  }
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? TELEGRAM_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const endpoint = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: formatBookingTelegramMessage(booking),
        parse_mode: "HTML",
        link_preview_options: {
          is_disabled: true
        }
      }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok) {
      const apiError = data?.description ? scrubSecret(data.description, token) : `HTTP ${response.status}`;
      return {
        sent: false,
        error: `\u041F\u043E\u043C\u0438\u043B\u043A\u0430 Telegram API: ${apiError}`
      };
    }
    return {
      sent: true,
      messageId: data.result?.message_id
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        sent: false,
        error: `\u0422\u0430\u0439\u043C\u0430\u0443\u0442 \u0437'\u0454\u0434\u043D\u0430\u043D\u043D\u044F \u0437 Telegram (${timeoutMs} \u043C\u0441)`
      };
    }
    const message = err instanceof Error ? err.message : "\u041D\u0435\u0432\u0456\u0434\u043E\u043C\u0430 \u043F\u043E\u043C\u0438\u043B\u043A\u0430 \u043C\u0435\u0440\u0435\u0436\u0456";
    return {
      sent: false,
      error: `\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043D\u0430\u0434\u0456\u0441\u043B\u0430\u0442\u0438 \u0441\u043F\u043E\u0432\u0456\u0449\u0435\u043D\u043D\u044F \u0432 Telegram: ${scrubSecret(message, token)}`
    };
  } finally {
    clearTimeout(timer);
  }
}

// server/index.ts
var ANY_MASTER_ID = "any";
var SERVICES_CATALOG = [
  {
    id: "srv-signature-cut",
    name: "\u0427\u043E\u043B\u043E\u0432\u0456\u0447\u0430 \u0441\u0442\u0440\u0438\u0436\u043A\u0430",
    priceUah: 850,
    durationMin: 60
  },
  {
    id: "srv-beard-arch",
    name: "\u0411\u043E\u0440\u043E\u0434\u0430",
    priceUah: 550,
    durationMin: 40
  },
  {
    id: "srv-cut-beard",
    name: "\u0421\u0442\u0440\u0438\u0436\u043A\u0430 \u0442\u0430 \u0431\u043E\u0440\u043E\u0434\u0430",
    priceUah: 1250,
    durationMin: 95
  }
];
var MASTERS_CATALOG = [
  { id: "mst-kovalenko", name: "\u0414\u043C\u0438\u0442\u0440\u043E \u041A\u043E\u0432\u0430\u043B\u0435\u043D\u043A\u043E" },
  { id: "mst-bondar", name: "\u041C\u0430\u043A\u0441\u0438\u043C \u0411\u043E\u043D\u0434\u0430\u0440" },
  { id: "mst-savchenko", name: "\u0410\u043D\u0434\u0440\u0456\u0439 \u0421\u0430\u0432\u0447\u0435\u043D\u043A\u043E" }
];
var SLOTS_CACHE_TTL_MS = 2e4;
var MAX_CACHE_ENTRIES = 200;
var DEFAULT_PORT = 3001;
var DEFAULT_CORS_ORIGIN = "http://localhost:3000";
var DATE_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
var TIME_HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
function isValidIsoDate(value) {
  if (!DATE_ISO_PATTERN.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}
var createBookingSchema = z.object({
  date: z.string().trim().refine(isValidIsoDate, "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0443 \u0434\u0430\u0442\u0443 \u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0456 YYYY-MM-DD"),
  time: z.string().trim().regex(TIME_HHMM_PATTERN, "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u0439 \u0447\u0430\u0441 \u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0456 HH:MM"),
  serviceIds: z.array(z.string().trim().min(1)).min(1, "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 \u043E\u0434\u043D\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443").max(10, "\u0417\u0430\u0431\u0430\u0433\u0430\u0442\u043E \u043F\u043E\u0441\u043B\u0443\u0433 \u0432 \u043E\u0434\u043D\u043E\u043C\u0443 \u0437\u0430\u043F\u0438\u0441\u0456"),
  masterId: z.string().trim().min(1, "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u043C\u0430\u0439\u0441\u0442\u0440\u0430").max(64),
  clientName: z.string().trim().min(2, "\u0406\u043C'\u044F \u043C\u0430\u0454 \u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438").max(100, "\u0406\u043C'\u044F \u0437\u0430\u043D\u0430\u0434\u0442\u043E \u0434\u043E\u0432\u0433\u0435"),
  clientContact: z.string().trim().min(4, "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0442\u0435\u043B\u0435\u0444\u043E\u043D \u0430\u0431\u043E Telegram (\u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 4 \u0441\u0438\u043C\u0432\u043E\u043B\u0438)").max(120, "\u041A\u043E\u043D\u0442\u0430\u043A\u0442 \u0437\u0430\u043D\u0430\u0434\u0442\u043E \u0434\u043E\u0432\u0433\u0438\u0439"),
  notes: z.string().trim().max(500, "\u041D\u043E\u0442\u0430\u0442\u043A\u0430 \u0437\u0430\u043D\u0430\u0434\u0442\u043E \u0434\u043E\u0432\u0433\u0430").optional(),
  dateLabel: z.string().trim().max(60).optional(),
  // Honeypot-поле: для живих користувачів завжди порожнє
  website: z.string().optional()
});
function generateBookingCode() {
  return `K-${randomInt(1e3, 1e4)}`;
}
function resolveServicesFromCatalog(serviceIds) {
  const uniqueIds = Array.from(new Set(serviceIds));
  const catalogById = new Map(SERVICES_CATALOG.map((s) => [s.id, s]));
  const services = [];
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
    totalDurationMin: services.reduce((sum, s) => sum + s.durationMin, 0)
  };
}
function resolveAvailableMaster(requestedMasterId, bookedSlots, dateIso, time) {
  const busyMasterIds = new Set(
    bookedSlots.filter((slot) => slot.date === dateIso && slot.time === time).map((slot) => slot.masterId)
  );
  if (requestedMasterId === ANY_MASTER_ID) {
    const freeMaster = MASTERS_CATALOG.find((m) => !busyMasterIds.has(m.id));
    if (!freeMaster) {
      return { error: "conflict" };
    }
    return { master: freeMaster };
  }
  const master = MASTERS_CATALOG.find((m) => m.id === requestedMasterId);
  if (!master) {
    return { error: "not_found" };
  }
  if (busyMasterIds.has(master.id)) {
    return { error: "conflict" };
  }
  return { master };
}
function parseCorsOrigins(rawOrigin) {
  const source = rawOrigin?.trim() || DEFAULT_CORS_ORIGIN;
  return source.split(",").map((origin) => origin.trim()).filter(Boolean);
}
function createApp(deps = {}) {
  const getBookedSlots = deps.getBookedSlots ?? getBookedSlotsFromSheet;
  const appendBooking = deps.appendBooking ?? appendBookingToSheet;
  const sendTelegram = deps.sendTelegram ?? sendBookingToTelegram;
  const allowedOrigins = parseCorsOrigins(deps.corsOrigin ?? process.env.CORS_ORIGIN);
  const now = deps.now ?? Date.now;
  const nodeEnv = deps.nodeEnv ?? process.env.NODE_ENV;
  const distDir = path.resolve(deps.distDir ?? path.join(process.cwd(), "dist"));
  const slotsCache = /* @__PURE__ */ new Map();
  function getCachedSlots(dateIso) {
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
  function setCachedSlots(dateIso, slots) {
    if (slotsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = slotsCache.keys().next().value;
      if (oldestKey !== void 0) {
        slotsCache.delete(oldestKey);
      }
    }
    slotsCache.set(dateIso, {
      expiresAt: now() + SLOTS_CACHE_TTL_MS,
      slots
    });
  }
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type"]
    })
  );
  app.use(express.json({ limit: "100kb" }));
  const createBookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1e3,
    limit: deps.rateLimitMax ?? 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      error: "\u0417\u0430\u0431\u0430\u0433\u0430\u0442\u043E \u0437\u0430\u043F\u0438\u0442\u0456\u0432. \u0411\u0443\u0434\u044C \u043B\u0430\u0441\u043A\u0430, \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 \u043A\u0456\u043B\u044C\u043A\u0430 \u0445\u0432\u0438\u043B\u0438\u043D."
    }
  });
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/api/bookings/slots", async (req, res) => {
    const rawDate = typeof req.query.date === "string" ? req.query.date.trim() : "";
    if (!isValidIsoDate(rawDate)) {
      res.status(400).json({
        ok: false,
        error: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0443 \u0434\u0430\u0442\u0443 \u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0456 YYYY-MM-DD"
      });
      return;
    }
    const cachedSlots = getCachedSlots(rawDate);
    if (cachedSlots !== null) {
      res.json({
        ok: true,
        date: rawDate,
        slots: cachedSlots,
        cached: true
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
        cached: false
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0437\u0430\u0439\u043D\u044F\u0442\u0456 \u0441\u043B\u043E\u0442\u0438. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u0456\u0437\u043D\u0456\u0448\u0435."
      });
    }
  });
  app.post("/api/bookings", createBookingLimiter, async (req, res) => {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        ok: false,
        error: firstIssue?.message ?? "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456\u0441\u0442\u044C \u0437\u0430\u043F\u043E\u0432\u043D\u0435\u043D\u0438\u0445 \u043F\u043E\u043B\u0456\u0432."
      });
      return;
    }
    const input = parsed.data;
    if (input.website && input.website.trim().length > 0) {
      res.status(200).json({
        ok: true,
        code: generateBookingCode(),
        telegramSent: false,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      return;
    }
    const resolvedServices = resolveServicesFromCatalog(input.serviceIds);
    if (!resolvedServices) {
      res.status(400).json({
        ok: false,
        error: "\u041E\u0431\u0440\u0430\u043D\u043E \u043D\u0435\u0432\u0456\u0434\u043E\u043C\u0443 \u043F\u043E\u0441\u043B\u0443\u0433\u0443."
      });
      return;
    }
    let existingSlots;
    try {
      existingSlots = await getBookedSlots(input.date);
    } catch {
      res.status(502).json({
        ok: false,
        error: "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0432\u0456\u043B\u044C\u043D\u0438\u0439 \u0447\u0430\u0441. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u0456\u0437\u043D\u0456\u0448\u0435."
      });
      return;
    }
    const masterDecision = resolveAvailableMaster(
      input.masterId,
      existingSlots,
      input.date,
      input.time
    );
    if ("error" in masterDecision) {
      if (masterDecision.error === "not_found") {
        res.status(400).json({
          ok: false,
          error: "\u041E\u0431\u0440\u0430\u043D\u043E \u043D\u0435\u0432\u0456\u0434\u043E\u043C\u043E\u0433\u043E \u043C\u0430\u0439\u0441\u0442\u0440\u0430."
        });
        return;
      }
      res.status(409).json({
        ok: false,
        error: "\u0426\u0435\u0439 \u0447\u0430\u0441 \u0443\u0436\u0435 \u0437\u0430\u0439\u043D\u044F\u0442\u0438\u0439. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0438\u0439 \u0441\u043B\u043E\u0442 \u0430\u0431\u043E \u043C\u0430\u0439\u0441\u0442\u0440\u0430."
      });
      return;
    }
    const code = generateBookingCode();
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const sheetBooking = {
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
      notes: input.notes
    };
    try {
      await appendBooking(sheetBooking);
    } catch {
      res.status(502).json({
        ok: false,
        error: "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u0430\u043F\u0438\u0441. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437 \u0447\u0435\u0440\u0435\u0437 \u0445\u0432\u0438\u043B\u0438\u043D\u0443."
      });
      return;
    }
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
      notes: input.notes
    });
    res.status(201).json({
      ok: true,
      code,
      telegramSent: telegramResult.sent,
      createdAt
    });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({
      ok: false,
      error: "\u041C\u0430\u0440\u0448\u0440\u0443\u0442 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E"
    });
  });
  if (nodeEnv === "production" && fs.existsSync(distDir)) {
    const indexHtmlPath = path.resolve(distDir, "index.html");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ ok: false, error: "\u041C\u0430\u0440\u0448\u0440\u0443\u0442 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E" });
        return;
      }
      if (!indexHtmlPath.startsWith(distDir + path.sep)) {
        res.status(403).end();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }
  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && "status" in err && err.status === 400) {
      res.status(400).json({
        ok: false,
        error: "\u041D\u0435\u043A\u043E\u0440\u0435\u043A\u0442\u043D\u0438\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 JSON \u0443 \u0437\u0430\u043F\u0438\u0442\u0456."
      });
      return;
    }
    res.status(500).json({
      ok: false,
      error: "\u0412\u043D\u0443\u0442\u0440\u0456\u0448\u043D\u044F \u043F\u043E\u043C\u0438\u043B\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430."
    });
  });
  return app;
}
var currentFilePath = fileURLToPath(import.meta.url);
var executedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (executedFilePath === currentFilePath) {
  const port = Number.parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10) || DEFAULT_PORT;
  const app = createApp();
  app.listen(port, "0.0.0.0", () => {
    console.log(`\u041A\u0410\u041D\u0422 \u0441\u0435\u0440\u0432\u0435\u0440 \u0437\u0430\u043F\u0443\u0449\u0435\u043D\u043E \u043D\u0430 \u043F\u043E\u0440\u0442\u0443 ${port}`);
  });
}
export {
  ANY_MASTER_ID,
  MASTERS_CATALOG,
  SERVICES_CATALOG,
  SLOTS_CACHE_TTL_MS,
  createApp,
  createBookingSchema,
  generateBookingCode,
  isValidIsoDate,
  resolveAvailableMaster,
  resolveServicesFromCatalog
};
