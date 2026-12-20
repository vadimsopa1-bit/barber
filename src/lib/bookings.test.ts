import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANY_MASTER_ID,
  buildSavedBookingRecord,
  formatTelegramSummary,
  getNextSevenDays,
  isSlotBooked,
  pickAvailableMasterId,
  validateBookingContact,
} from './bookings';
import { MASTERS, SERVICES } from './mock-data';

test('getNextSevenDays returns 7 sequential Ukrainian day options', () => {
  const days = getNextSevenDays(new Date(2026, 11, 20));
  assert.equal(days.length, 7);
  assert.equal(days[0].iso, '2026-12-20');
  assert.ok(days[0].label.startsWith('Сьогодні'));
  assert.ok(days[1].label.startsWith('Завтра'));
  assert.equal(days[6].iso, '2026-12-26');
});

test('isSlotBooked and pickAvailableMasterId handle specific and any master', () => {
  const allMasterIds = MASTERS.map((m) => m.id);
  const existing = [
    buildSavedBookingRecord({
      code: 'KNT-1001',
      services: [SERVICES[0]],
      master: MASTERS[0],
      date: '2026-12-20',
      dateLabel: 'Сьогодні, 20 груд',
      time: '14:00',
      clientName: 'Олексій',
      clientContact: '+380501112233',
      createdAt: '2026-12-20T09:00:00.000Z',
    }),
  ];

  // Specific booked master is blocked
  assert.equal(
    isSlotBooked(existing, '2026-12-20', '14:00', MASTERS[0].id, allMasterIds),
    true
  );
  // Another master is still free
  assert.equal(
    isSlotBooked(existing, '2026-12-20', '14:00', MASTERS[1].id, allMasterIds),
    false
  );
  // "Any" master is still free while 2 barbers are available
  assert.equal(
    isSlotBooked(existing, '2026-12-20', '14:00', ANY_MASTER_ID, allMasterIds),
    false
  );
  assert.equal(
    pickAvailableMasterId(existing, '2026-12-20', '14:00', ANY_MASTER_ID, MASTERS),
    MASTERS[1].id
  );
  assert.equal(
    pickAvailableMasterId(existing, '2026-12-20', '14:00', MASTERS[0].id, MASTERS),
    null
  );

  // Fill remaining 2 masters -> "any" becomes blocked
  const fullSlot = [
    ...existing,
    buildSavedBookingRecord({
      code: 'KNT-1002',
      services: [SERVICES[0]],
      master: MASTERS[1],
      date: '2026-12-20',
      dateLabel: 'Сьогодні, 20 груд',
      time: '14:00',
      clientName: 'Тарас',
      clientContact: '@taras_ua',
      createdAt: '2026-12-20T09:01:00.000Z',
    }),
    buildSavedBookingRecord({
      code: 'KNT-1003',
      services: [SERVICES[0]],
      master: MASTERS[2],
      date: '2026-12-20',
      dateLabel: 'Сьогодні, 20 груд',
      time: '14:00',
      clientName: 'Ігор',
      clientContact: '+380671112233',
      createdAt: '2026-12-20T09:02:00.000Z',
    }),
  ];

  assert.equal(
    isSlotBooked(fullSlot, '2026-12-20', '14:00', ANY_MASTER_ID, allMasterIds),
    true
  );
  assert.equal(
    pickAvailableMasterId(fullSlot, '2026-12-20', '14:00', ANY_MASTER_ID, MASTERS),
    null
  );
});

test('validateBookingContact accepts phone or @telegram and rejects invalid input', () => {
  assert.deepEqual(validateBookingContact('Олексій', '+380 50 123 45 67'), {
    nameError: null,
    contactError: null,
  });
  assert.deepEqual(validateBookingContact('Макс', '@maks_kyiv'), {
    nameError: null,
    contactError: null,
  });

  const invalid = validateBookingContact('А', '123');
  assert.ok(invalid.nameError);
  assert.ok(invalid.contactError);
});

test('formatTelegramSummary includes booking code, master, date, and total', () => {
  const rec = buildSavedBookingRecord({
    code: 'KNT-4821',
    services: [SERVICES[2]],
    master: MASTERS[0],
    date: '2026-12-21',
    dateLabel: 'Завтра, 21 груд',
    time: '16:00',
    clientName: 'Олексій',
    clientContact: '@oleksii',
    createdAt: '2026-12-20T10:00:00.000Z',
  });

  const text = formatTelegramSummary(rec);
  assert.ok(text.includes('ФРЕЙМ ШОП'));
  assert.ok(!text.includes('КАНТ'));
  assert.ok(text.includes('KNT-4821'));
  assert.ok(text.includes(MASTERS[0].name));
  assert.ok(text.includes('16:00'));
  assert.ok(text.includes('₴'));
});
