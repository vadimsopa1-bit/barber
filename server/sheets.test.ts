import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHEET_HEADERS,
  buildBookingRow,
  formatSheetRange,
  normalizePrivateKey,
  parseBookedSlots,
} from './sheets';

test('normalizePrivateKey converts escaped newlines and strips surrounding quotes', () => {
  const raw = '"-----BEGIN PRIVATE KEY-----\\nLINE1\\nLINE2\\n-----END PRIVATE KEY-----\\n"';
  assert.equal(
    normalizePrivateKey(raw),
    '-----BEGIN PRIVATE KEY-----\nLINE1\nLINE2\n-----END PRIVATE KEY-----'
  );
});

test('normalizePrivateKey keeps already multiline keys intact and normalizes CRLF', () => {
  const raw = '-----BEGIN PRIVATE KEY-----\r\nABC\r\n-----END PRIVATE KEY-----\r\n';
  assert.equal(
    normalizePrivateKey(raw),
    '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----'
  );
});

test('formatSheetRange quotes Ukrainian sheet names and escapes single quotes', () => {
  assert.equal(formatSheetRange('Записи', 'A1:M1'), "'Записи'!A1:M1");
  assert.equal(formatSheetRange("Клієнти 'КАНТ'", 'A2:M'), "'Клієнти ''КАНТ'''!A2:M");
});

test('buildBookingRow matches exact header order and defaults status to Новий', () => {
  const row = buildBookingRow({
    code: 'KNT-1042',
    createdAt: '2026-12-20T12:00:00.000Z',
    date: '2026-12-21',
    time: '15:00',
    masterName: 'Дмитро Коваленко',
    masterId: 'dmitro',
    serviceNames: ['Чоловіча стрижка', 'Борода'],
    totalPriceUah: 1300,
    totalDurationMin: 90,
    clientName: 'Олексій',
    clientContact: '+380671234567',
    notes: 'Без поспіху\nкоротко по боках',
  });

  assert.equal(row.length, SHEET_HEADERS.length);
  assert.deepEqual(row, [
    'KNT-1042',
    '2026-12-20T12:00:00.000Z',
    '2026-12-21',
    '15:00',
    'Дмитро Коваленко',
    'dmitro',
    'Чоловіча стрижка, Борода',
    1300,
    90,
    'Олексій',
    '+380671234567',
    'Без поспіху коротко по боках',
    'Новий',
  ]);
});

test('parseBookedSlots filters by date and ignores cancelled or incomplete rows', () => {
  const rows = [
    ['KNT-1', '2026-12-20', '2026-12-21', '10:00', 'Дмитро', 'dmitro', 'Стрижка', 800, 60, 'Іван', '+380501111111', '', 'Новий'],
    ['KNT-2', '2026-12-20', '2026-12-21', '11:00', 'Максим', 'maksym', 'Борода', 500, 45, 'Петро', '+380502222222', '', 'Скасовано'],
    ['KNT-3', '2026-12-20', '2026-12-21', '12:00', 'Андрій', 'andrii', 'Комплекс', 1200, 90, 'Сергій', '@serhii', '', 'скасовано'],
    ['KNT-4', '2026-12-20', '2026-12-22', '10:00', 'Дмитро', 'dmitro', 'Стрижка', 800, 60, 'Олег', '+380503333333', '', 'Новий'],
    ['KNT-5', '2026-12-20', '2026-12-21', '14:00', 'Максим', 'maksym', 'Стрижка', 800, 60, 'Артем', '+380504444444', '', 'Підтверджено'],
    ['KNT-6', '2026-12-20', '2026-12-21', '', 'Андрій', 'andrii', 'Стрижка', 800, 60, 'Тарас', '+380505555555', '', 'Новий'],
  ];

  const slots = parseBookedSlots(rows, '2026-12-21');
  assert.deepEqual(slots, [
    { date: '2026-12-21', time: '10:00', masterId: 'dmitro', status: 'Новий' },
    { date: '2026-12-21', time: '14:00', masterId: 'maksym', status: 'Підтверджено' },
  ]);
});
