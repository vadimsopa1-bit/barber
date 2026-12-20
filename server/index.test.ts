import test from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  createApp,
  isValidIsoDate,
  resolveAvailableMaster,
  resolveServicesFromCatalog,
  type ServerDependencies,
} from './index';
import type { BookedSlot, SheetBookingInput } from './sheets';
import type { TelegramBookingInput } from './telegram';

async function withServer(
  deps: ServerDependencies,
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = createApp(deps);
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('isValidIsoDate validates calendar dates strictly', () => {
  assert.equal(isValidIsoDate('2026-12-21'), true);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidIsoDate('21-12-2026'), false);
});

test('resolveServicesFromCatalog recomputes price and duration server-side', () => {
  const resolved = resolveServicesFromCatalog([
    'srv-signature-cut',
    'srv-beard-arch',
    'srv-signature-cut',
  ]);
  assert.ok(resolved);
  assert.equal(resolved.totalPriceUah, 1400);
  assert.equal(resolved.totalDurationMin, 100);
  assert.deepEqual(resolved.serviceNames, ['Чоловіча стрижка', 'Борода']);
  assert.equal(resolveServicesFromCatalog(['srv-fake']), null);
});

test('resolveAvailableMaster detects conflict and selects free master for any', () => {
  const slots: BookedSlot[] = [
    { date: '2026-12-21', time: '14:00', masterId: 'mst-kovalenko', status: 'Новий' },
  ];
  assert.deepEqual(
    resolveAvailableMaster('mst-kovalenko', slots, '2026-12-21', '14:00'),
    { error: 'conflict' }
  );
  const picked = resolveAvailableMaster('any', slots, '2026-12-21', '14:00');
  assert.ok('master' in picked);
  assert.equal(picked.master.id, 'mst-bondar');
});

test('GET /api/health returns ok: true', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });
});

test('GET /api/bookings/slots caches results for 20s and resets after booking', async () => {
  let currentTime = 1_000_000;
  let sheetsReads = 0;
  const booked: BookedSlot[] = [
    { date: '2026-12-21', time: '10:00', masterId: 'mst-kovalenko', status: 'Новий' },
  ];
  const saved: SheetBookingInput[] = [];
  const telegramSent: TelegramBookingInput[] = [];

  await withServer(
    {
      now: () => currentTime,
      getBookedSlots: async (dateIso) => {
        sheetsReads += 1;
        return booked.filter((b) => b.date === dateIso);
      },
      appendBooking: async (booking) => {
        saved.push(booking);
        booked.push({
          date: booking.date,
          time: booking.time,
          masterId: booking.masterId,
          status: 'Новий',
        });
        return { updatedRange: "'Записи'!A2:M2" };
      },
      sendTelegram: async (booking) => {
        telegramSent.push(booking);
        return { sent: true, messageId: 1 };
      },
    },
    async (baseUrl) => {
      const badRes = await fetch(`${baseUrl}/api/bookings/slots?date=invalid`);
      assert.equal(badRes.status, 400);

      const first = await fetch(`${baseUrl}/api/bookings/slots?date=2026-12-21`);
      const firstBody = (await first.json()) as { ok: boolean; cached: boolean; slots: BookedSlot[] };
      assert.equal(first.status, 200);
      assert.equal(firstBody.cached, false);
      assert.equal(firstBody.slots.length, 1);
      assert.equal(sheetsReads, 1);

      currentTime += 10_000;
      const second = await fetch(`${baseUrl}/api/bookings/slots?date=2026-12-21`);
      const secondBody = (await second.json()) as { cached: boolean };
      assert.equal(secondBody.cached, true);
      assert.equal(sheetsReads, 1);

      // Пробуємо підробити ціну з браузера — сервер мусить перерахувати
      const createRes = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-12-21',
          time: '12:00',
          serviceIds: ['srv-cut-beard'],
          masterId: 'mst-bondar',
          clientName: 'Ігор',
          clientContact: '+380671234567',
          totalPriceUah: 1,
          totalDurationMin: 1,
        }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as {
        ok: boolean;
        code: string;
        telegramSent: boolean;
        createdAt: string;
      };
      assert.equal(created.ok, true);
      assert.match(created.code, /^K-\d{4}$/);
      assert.equal(created.telegramSent, true);
      assert.ok(created.createdAt);

      assert.equal(saved.length, 1);
      assert.equal(saved[0].totalPriceUah, 1250);
      assert.equal(saved[0].totalDurationMin, 95);
      assert.equal(telegramSent.length, 1);

      // Кеш має скинутися після успішного запису
      const afterBooking = await fetch(`${baseUrl}/api/bookings/slots?date=2026-12-21`);
      const afterBody = (await afterBooking.json()) as { cached: boolean; slots: BookedSlot[] };
      assert.equal(afterBody.cached, false);
      assert.equal(afterBody.slots.length, 2);

      // Повторне бронювання того ж слота у того ж майстра -> 409 Conflict
      const conflictRes = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-12-21',
          time: '12:00',
          serviceIds: ['srv-signature-cut'],
          masterId: 'mst-bondar',
          clientName: 'Петро',
          clientContact: '@petro_test',
        }),
      });
      assert.equal(conflictRes.status, 409);
    }
  );
});

test('POST /api/bookings silently rejects honeypot spam without saving', async () => {
  let appendCalls = 0;
  let telegramCalls = 0;

  await withServer(
    {
      getBookedSlots: async () => [],
      appendBooking: async () => {
        appendCalls += 1;
        return { updatedRange: null };
      },
      sendTelegram: async () => {
        telegramCalls += 1;
        return { sent: true };
      },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: '2026-12-21',
          time: '15:00',
          serviceIds: ['srv-signature-cut'],
          masterId: 'any',
          clientName: 'Bot',
          clientContact: 'bot@spam.test',
          website: 'https://spam.example',
        }),
      });
      assert.equal(res.status, 200);
      assert.equal(appendCalls, 0);
      assert.equal(telegramCalls, 0);
    }
  );
});
