import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SERVICES,
  MASTERS,
  REVIEWS,
  EXPERIENCE_STEPS,
  STUDIO_INFO,
  SERVICE_CATEGORY_LABELS,
  filterServicesByCategory,
  formatPriceUah,
  formatDuration,
  toggleServiceSelection,
  summarizeSelectedServices,
  formatServicesCountUk,
  submitBooking,
  type ServiceCategory,
} from './mock-data';

test('contains exactly 3 core services (haircut, beard, and combo)', () => {
  assert.equal(SERVICES.length, 3);
  assert.equal(SERVICE_CATEGORY_LABELS.combo, 'Стрижка + Борода');

  const requiredCategories: ServiceCategory[] = ['hair', 'beard', 'combo'];
  for (const cat of requiredCategories) {
    const items = filterServicesByCategory(SERVICES, cat);
    assert.equal(items.length, 1, `Category "${cat}" should have exactly 1 service`);
  }

  for (const service of SERVICES) {
    assert.ok(service.priceUah > 0, `${service.id} price must be positive`);
    assert.ok(service.durationMin >= 15, `${service.id} duration must be realistic`);
  }
});

test('contains 3 masters, 3 reviews, and 4 experience steps', () => {
  assert.equal(MASTERS.length, 3);
  for (const master of MASTERS) {
    assert.equal(master.initials.length, 2);
    assert.ok(master.experienceYears > 0);
    assert.ok(master.rating >= 4.5 && master.rating <= 5);
  }

  assert.equal(REVIEWS.length, 3);
  assert.equal(EXPERIENCE_STEPS.length, 4);
  assert.equal(STUDIO_INFO.brand, 'ФРЕЙМ ШОП');
});

test('formatting helpers return expected UAH and duration strings', () => {
  assert.equal(formatDuration(45), '45 хв');
  assert.ok(formatPriceUah(1250).endsWith('₴'));
  assert.equal(filterServicesByCategory(SERVICES, 'all').length, 3);
});

test('multi-select helpers toggle, summarize, and pluralize services', () => {
  let ids: string[] = [];
  ids = toggleServiceSelection(ids, 'srv-signature-cut');
  ids = toggleServiceSelection(ids, 'srv-beard-arch');
  assert.equal(ids.length, 2);

  const summary = summarizeSelectedServices(SERVICES, ids);
  assert.equal(summary.count, 2);
  assert.equal(summary.totalPriceUah, 850 + 550);
  assert.equal(summary.totalDurationMin, 60 + 40);

  ids = toggleServiceSelection(ids, 'srv-beard-arch');
  assert.deepEqual(ids, ['srv-signature-cut']);

  assert.equal(formatServicesCountUk(1), '1 послуга');
  assert.equal(formatServicesCountUk(2), '2 послуги');
  assert.equal(formatServicesCountUk(4), '4 послуги');
  assert.equal(formatServicesCountUk(5), '5 послуг');
  assert.equal(formatServicesCountUk(11), '11 послуг');
});

test('submitBooking waits ~800ms and returns ok: true with code', async () => {
  const start = Date.now();
  const result = await submitBooking({
    serviceId: SERVICES[0].id,
    masterId: MASTERS[0].id,
    date: '2026-12-22',
    time: '14:00',
    clientName: 'Олексій',
    clientPhone: '+380501112233',
  });
  const elapsed = Date.now() - start;

  assert.equal(result.ok, true);
  assert.match(result.code, /^KNT-\d{4}$/);
  assert.ok(elapsed >= 750, `Expected ~800ms delay, got ${elapsed}ms`);
});

test('submitBooking rejects incomplete payload', async () => {
  await assert.rejects(
    () =>
      submitBooking({
        serviceId: '',
        masterId: '',
        date: '',
        time: '',
        clientName: ' ',
        clientPhone: '',
      }),
    /обовʼязкові поля/
  );
});
