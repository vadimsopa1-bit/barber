import {
  formatDuration,
  formatPriceUah,
  type Master,
  type Service,
} from './mock-data';

export const BOOKINGS_STORAGE_KEY = 'kant_barbershop_bookings_v1';

export const ANY_MASTER_ID = 'any';

export const AVAILABLE_TIME_SLOTS = [
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
];

export interface SavedBooking {
  code: string;
  serviceIds: string[];
  serviceNames: string[];
  masterId: string;
  masterName: string;
  date: string; // YYYY-MM-DD
  dateLabel: string;
  time: string;
  totalPriceUah: number;
  totalDurationMin: number;
  clientName: string;
  clientContact: string;
  createdAt: string;
}

export interface DayOption {
  iso: string; // YYYY-MM-DD
  weekdayShort: string; // Нд, Пн, ...
  dayNum: string; // 20, 21, ...
  monthShort: string; // груд., січ.
  label: string; // Сьогодні, 20 груд. / Пн, 21 груд.
}

const WEEKDAYS_UK = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MONTHS_SHORT_UK = [
  'січ',
  'лют',
  'бер',
  'квіт',
  'трав',
  'черв',
  'лип',
  'серп',
  'вер',
  'жовт',
  'лист',
  'груд',
];

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNextSevenDays(baseDate: Date = new Date()): DayOption[] {
  const days: DayOption[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i);
    const weekdayShort = WEEKDAYS_UK[d.getDay()];
    const dayNum = String(d.getDate());
    const monthShort = MONTHS_SHORT_UK[d.getMonth()];
    const label =
      i === 0
        ? `Сьогодні, ${dayNum} ${monthShort}`
        : i === 1
          ? `Завтра, ${dayNum} ${monthShort}`
          : `${weekdayShort}, ${dayNum} ${monthShort}`;

    days.push({
      iso: formatIsoDate(d),
      weekdayShort,
      dayNum,
      monthShort,
      label,
    });
  }
  return days;
}

export function formatDateLabelFromIso(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return iso;
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return `${WEEKDAYS_UK[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT_UK[d.getMonth()]}`;
}

export function isSlotBooked(
  bookings: SavedBooking[],
  dateIso: string,
  time: string,
  masterId: string,
  allMasterIds: string[]
): boolean {
  const matching = bookings.filter((b) => b.date === dateIso && b.time === time);
  if (matching.length === 0) {
    return false;
  }

  if (masterId === ANY_MASTER_ID) {
    const bookedMasters = new Set(matching.map((b) => b.masterId));
    return allMasterIds.every((id) => bookedMasters.has(id));
  }

  return matching.some((b) => b.masterId === masterId);
}

export function pickAvailableMasterId(
  bookings: SavedBooking[],
  dateIso: string,
  time: string,
  requestedMasterId: string,
  masters: Master[]
): string | null {
  if (requestedMasterId !== ANY_MASTER_ID) {
    const taken = bookings.some(
      (b) =>
        b.date === dateIso &&
        b.time === time &&
        b.masterId === requestedMasterId
    );
    return taken ? null : requestedMasterId;
  }

  const freeMaster = masters.find(
    (m) =>
      !bookings.some(
        (b) => b.date === dateIso && b.time === time && b.masterId === m.id
      )
  );
  return freeMaster ? freeMaster.id : null;
}

export function validateBookingContact(name: string, contact: string): {
  nameError: string | null;
  contactError: string | null;
} {
  const trimmedName = name.trim();
  const trimmedContact = contact.trim();

  let nameError: string | null = null;
  let contactError: string | null = null;

  if (trimmedName.length < 2) {
    nameError = 'Вкажіть імʼя (щонайменше 2 літери).';
  }

  const digits = trimmedContact.replace(/\D/g, '');
  const isTelegramHandle = /^@[a-zA-Z0-9_]{3,}$/.test(trimmedContact);
  const isPhone = digits.length >= 9;

  if (!trimmedContact) {
    contactError = 'Вкажіть номер телефону або @username у Telegram.';
  } else if (!isTelegramHandle && !isPhone) {
    contactError = 'Введіть коректний номер телефону або @telegram.';
  }

  return { nameError, contactError };
}

export function formatTelegramSummary(booking: SavedBooking): string {
  return [
    `Вітаю! Запис у ФРЕЙМ ШОП`,
    `Код: ${booking.code}`,
    `Послуги: ${booking.serviceNames.join(', ')}`,
    `Майстер: ${booking.masterName}`,
    `Коли: ${booking.dateLabel} о ${booking.time}`,
    `Сума: ${formatPriceUah(booking.totalPriceUah)} (${formatDuration(booking.totalDurationMin)})`,
    `Гість: ${booking.clientName} (${booking.clientContact})`,
  ].join('\n');
}

export function loadSavedBookings(): SavedBooking[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is SavedBooking =>
        Boolean(item) &&
        typeof item.code === 'string' &&
        typeof item.date === 'string' &&
        typeof item.time === 'string' &&
        typeof item.masterId === 'string'
    );
  } catch {
    return [];
  }
}

export function persistSavedBookings(bookings: SavedBooking[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // Ігноруємо помилки квоти або приватного режиму браузера
  }
}

export function buildSavedBookingRecord(params: {
  code: string;
  services: Service[];
  master: Master;
  date: string;
  dateLabel: string;
  time: string;
  clientName: string;
  clientContact: string;
  createdAt: string;
}): SavedBooking {
  return {
    code: params.code,
    serviceIds: params.services.map((s) => s.id),
    serviceNames: params.services.map((s) => s.name),
    masterId: params.master.id,
    masterName: params.master.name,
    date: params.date,
    dateLabel: params.dateLabel,
    time: params.time,
    totalPriceUah: params.services.reduce((sum, s) => sum + s.priceUah, 0),
    totalDurationMin: params.services.reduce((sum, s) => sum + s.durationMin, 0),
    clientName: params.clientName.trim(),
    clientContact: params.clientContact.trim(),
    createdAt: params.createdAt,
  };
}
