import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BookingApiError,
  fetchBookedSlots,
  mergeBookedSlots,
  submitBooking,
  type BookedSlot,
} from './api';
import type { SavedBooking } from './bookings';

const TEST_GAS_URL = 'https://script.google.com/macros/s/test-deploy-id/exec';

test('mergeBookedSlots combines local bookings and remote slots without duplicates', () => {
  const local: SavedBooking[] = [
    {
      code: 'K-1001',
      serviceIds: ['srv-signature-cut'],
      serviceNames: ['Чоловіча стрижка'],
      masterId: 'mst-kovalenko',
      masterName: 'Дмитро Коваленко',
      date: '2026-12-21',
      dateLabel: 'Пн, 21 груд',
      time: '10:00',
      totalPriceUah: 850,
      totalDurationMin: 60,
      clientName: 'Олег',
      clientContact: '+380501234567',
      createdAt: '2026-12-20T10:00:00.000Z',
    },
  ];
  const remote: BookedSlot[] = [
    { date: '2026-12-21', time: '10:00', masterId: 'mst-kovalenko', status: 'Новий' },
    { date: '2026-12-21', time: '12:00', masterId: 'mst-bondar', status: 'Новий' },
  ];

  const merged = mergeBookedSlots(local, remote);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].code, 'K-1001');
  assert.equal(merged[1].time, '12:00');
  assert.equal(merged[1].masterId, 'mst-bondar');
});

test('fetchBookedSlots requests GET VITE_GAS_URL?date=... and returns data.slots', async () => {
  const originalFetch = globalThis.fetch;
  const prevUrl = process.env.VITE_GAS_URL;
  process.env.VITE_GAS_URL = TEST_GAS_URL;

  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), `${TEST_GAS_URL}?date=2026-12-21`);
    assert.equal(init?.method, 'GET');
    return new Response(
      JSON.stringify({
        ok: true,
        slots: [{ date: '2026-12-21', time: '14:00', masterId: 'mst-bondar', status: 'Новий' }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const slots = await fetchBookedSlots('2026-12-21');
    assert.equal(slots.length, 1);
    assert.equal(slots[0].time, '14:00');
  } finally {
    globalThis.fetch = originalFetch;
    if (prevUrl === undefined) delete process.env.VITE_GAS_URL;
    else process.env.VITE_GAS_URL = prevUrl;
  }
});

test('submitBooking posts text/plain JSON to VITE_GAS_URL and handles GAS 409 conflict', async () => {
  const originalFetch = globalThis.fetch;
  const prevUrl = process.env.VITE_GAS_URL;
  process.env.VITE_GAS_URL = TEST_GAS_URL;

  const payload = {
    date: '2026-12-21',
    time: '15:00',
    serviceIds: ['srv-signature-cut'],
    masterId: 'mst-kovalenko',
    clientName: 'Ігор',
    clientContact: '+380671234567',
  };

  try {
    let capturedUrl = '';
    let capturedContentType = '';
    let capturedBody = '';
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url);
      const headers = new Headers(init?.headers);
      capturedContentType = headers.get('Content-Type') ?? '';
      capturedBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({
          ok: true,
          code: 'K-5432',
          telegramSent: true,
          createdAt: '2026-12-20T12:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const created = await submitBooking(payload);
    assert.equal(capturedUrl, TEST_GAS_URL);
    assert.equal(capturedContentType, 'text/plain;charset=utf-8');
    assert.deepEqual(JSON.parse(capturedBody), payload);
    assert.equal(created.code, 'K-5432');
    assert.equal(created.telegramSent, true);

    // GAS повертає HTTP 200, але в JSON { ok: false, status: 409 }
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ ok: false, status: 409, error: 'Слот зайнято' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    await assert.rejects(
      () => submitBooking(payload),
      (err: unknown) =>
        err instanceof BookingApiError && err.isConflict && err.status === 409
    );

    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };

    await assert.rejects(
      () => submitBooking(payload),
      (err: unknown) => err instanceof BookingApiError && err.status === 0
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (prevUrl === undefined) delete process.env.VITE_GAS_URL;
    else process.env.VITE_GAS_URL = prevUrl;
  }
});
