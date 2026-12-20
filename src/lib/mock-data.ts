export type ServiceCategory = 'hair' | 'beard' | 'combo';

export interface Service {
  id: string;
  category: ServiceCategory;
  name: string;
  description: string;
  priceUah: number;
  durationMin: number;
  featured?: boolean;
}

export interface Master {
  id: string;
  name: string;
  initials: string;
  role: string;
  specialty: string;
  experienceYears: number;
  rating: number;
  reviewsCount: number;
  bio: string;
}

export interface Review {
  id: string;
  author: string;
  context: string;
  service: string;
  rating: number;
  text: string;
  date: string;
}

export interface ExperienceStep {
  id: string;
  number: string;
  title: string;
  description: string;
  detail: string;
}

export interface BookingPayload {
  serviceId: string;
  masterId: string;
  date: string;
  time: string;
  clientName: string;
  clientPhone: string;
  notes?: string;
}

export interface BookingResponse {
  ok: true;
  code: string;
  createdAt: string;
}

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory | 'all', string> = {
  all: 'Усі',
  hair: 'Стрижка',
  beard: 'Борода',
  combo: 'Стрижка + Борода',
};

export const SERVICES: Service[] = [
  {
    id: 'srv-signature-cut',
    category: 'hair',
    name: 'Чоловіча стрижка',
    description:
      'Точна форма під ріст волосся, чистий фейд або ножиці, два миття та спокійна укладка.',
    priceUah: 850,
    durationMin: 60,
  },
  {
    id: 'srv-beard-arch',
    category: 'beard',
    name: 'Борода',
    description:
      'Моделювання форми, рівний контур небезпечною бритвою, гарячий рушник та матовий бальзам.',
    priceUah: 550,
    durationMin: 40,
  },
  {
    id: 'srv-cut-beard',
    category: 'combo',
    name: 'Стрижка та борода',
    description:
      'Повний образ за один візит: чоловіча стрижка, борода, гарячий рушник та укладка.',
    priceUah: 1250,
    durationMin: 95,
    featured: true,
  },
];

export const MASTERS: Master[] = [
  {
    id: 'mst-kovalenko',
    name: 'Дмитро Коваленко',
    initials: 'ДК',
    role: 'Старший барбер',
    specialty: 'Класика, ножиці',
    experienceYears: 11,
    rating: 5.0,
    reviewsCount: 184,
    bio: 'Стриже так, щоб форма залишалась охайною і через місяць без довгої укладки зранку.',
  },
  {
    id: 'mst-bondar',
    name: 'Максим Бондар',
    initials: 'МБ',
    role: 'Топ-барбер',
    specialty: 'Fade, чітка борода',
    experienceYears: 7,
    rating: 4.9,
    reviewsCount: 142,
    bio: 'Уважний до переходів і симетрії — усе рівно до міліметра.',
  },
  {
    id: 'mst-savchenko',
    name: 'Андрій Савченко',
    initials: 'АС',
    role: 'Барбер',
    specialty: 'Середня довжина, текстура',
    experienceYears: 5,
    rating: 4.9,
    reviewsCount: 96,
    bio: 'Працює з природною формою волосся й підбирає простий щоденний догляд.',
  },
];

export const EXPERIENCE_STEPS: ExperienceStep[] = [
  {
    id: 'exp-01',
    number: '01',
    title: 'Коротка розмова на старті',
    description:
      'Зʼясовуємо бажану довжину та скільки часу ви витрачаєте на зачіску щодня.',
    detail: 'Без зайвих питань',
  },
  {
    id: 'exp-02',
    number: '02',
    title: 'Архітектура й тиша',
    description:
      'Сірий бетон, матовий камінь, денне світло та спокійний фон замість гучної музики.',
    detail: 'Рейтарська, 19Б',
  },
  {
    id: 'exp-03',
    number: '03',
    title: 'Чиста робота й гарячий рушник',
    description:
      'Стерильний інструмент, японська сталь і компрес із натуральною олією евкаліпта.',
    detail: 'Стерилізація після кожного гостя',
  },
  {
    id: 'exp-04',
    number: '04',
    title: 'Кава та проста порада',
    description:
      'Показуємо, як повторити форму за дві хвилини вдома, і пригощаємо еспресо або тоніком.',
    detail: 'Без навʼязливих продажів',
  },
];

export const REVIEWS: Review[] = [
  {
    id: 'rev-1',
    author: 'Олексій Мельник',
    context: '14 візитів',
    service: 'Чоловіча стрижка',
    rating: 5,
    text: 'Перше місце, де не потрібно пояснювати двічі. Дмитро одразу зрозумів напрямок росту волосся — форма тримається акуратно вже четвертий тиждень.',
    date: 'Листопад 2026',
  },
  {
    id: 'rev-2',
    author: 'Тарас Гнатюк',
    context: '9 візитів',
    service: 'Стрижка та борода',
    rating: 5,
    text: 'Світлий зал без пафосу й гучних басів. Заходжу в обідню перерву: рівні лінії бороди, гарячий рушник, виходиш зі свіжою головою.',
    date: 'Грудень 2026',
  },
  {
    id: 'rev-3',
    author: 'Ігор Поліщук',
    context: '6 візитів',
    service: 'Борода',
    rating: 5,
    text: 'Нічого зайвого не навʼязують — просто ідеальний контур і спокій на сорок хвилин. Чесне чоловіче місце.',
    date: 'Жовтень 2026',
  },
];

export const STUDIO_INFO = {
  brand: 'КАНТ',
  city: 'Київ',
  address: 'вул. Рейтарська, 19Б',
  hours: 'Щодня, 10:00 — 21:00',
  phone: '+380 44 390 12 40',
  email: 'hello@kant-barber.ua',
};

export function filterServicesByCategory(
  services: Service[],
  category: ServiceCategory | 'all'
): Service[] {
  if (category === 'all') {
    return services;
  }
  return services.filter((service) => service.category === category);
}

export function formatPriceUah(amount: number): string {
  return `${amount.toLocaleString('uk-UA')} ₴`;
}

export function formatDuration(minutes: number): string {
  return `${minutes} хв`;
}

export function toggleServiceSelection(
  currentIds: string[],
  serviceId: string
): string[] {
  if (currentIds.includes(serviceId)) {
    return currentIds.filter((id) => id !== serviceId);
  }
  return [...currentIds, serviceId];
}

export interface ServicesSummary {
  services: Service[];
  count: number;
  totalPriceUah: number;
  totalDurationMin: number;
}

export function summarizeSelectedServices(
  allServices: Service[],
  selectedIds: string[]
): ServicesSummary {
  const idSet = new Set(selectedIds);
  const services = allServices.filter((s) => idSet.has(s.id));
  return {
    services,
    count: services.length,
    totalPriceUah: services.reduce((sum, s) => sum + s.priceUah, 0),
    totalDurationMin: services.reduce((sum, s) => sum + s.durationMin, 0),
  };
}

export function formatServicesCountUk(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return `${count} послуга`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} послуги`;
  }
  return `${count} послуг`;
}

function generateBookingCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `KNT-${digits}`;
}

/**
 * Заглушка для майбутньої інтеграції бекенду.
 * Коли буде готовий сервер, достатньо замінити тіло функції на:
 *
 *   const res = await fetch('/api/bookings', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify(data),
 *   });
 *   if (!res.ok) throw new Error('Не вдалося створити запис');
 *   return (await res.json()) as BookingResponse;
 */
export async function submitBooking(
  data: BookingPayload
): Promise<BookingResponse> {
  if (!data.serviceId || !data.masterId || !data.clientName.trim() || !data.clientPhone.trim()) {
    throw new Error('Заповніть обовʼязкові поля для бронювання.');
  }

  await new Promise((resolve) => setTimeout(resolve, 800));

  return {
    ok: true,
    code: generateBookingCode(),
    createdAt: new Date().toISOString(),
  };
}
