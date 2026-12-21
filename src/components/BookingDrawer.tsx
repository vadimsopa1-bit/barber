'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, Send, Trash2, X } from 'lucide-react';
import {
  MASTERS,
  SERVICES,
  STUDIO_INFO,
  formatDuration,
  formatPriceUah,
  summarizeSelectedServices,
} from '@/src/lib/mock-data';
import {
  BookingApiError,
  fetchBookedSlots,
  mergeBookedSlots,
  submitBooking,
  type BookedSlot,
} from '@/src/lib/api';
import {
  ANY_MASTER_ID,
  AVAILABLE_TIME_SLOTS,
  buildSavedBookingRecord,
  formatTelegramSummary,
  getNextSevenDays,
  isSlotBooked,
  pickAvailableMasterId,
  validateBookingContact,
  type SavedBooking,
} from '@/src/lib/bookings';

export type DrawerMode = 'book' | 'history';

interface BookingDrawerProps {
  open: boolean;
  mode: DrawerMode;
  onModeChange: (mode: DrawerMode) => void;
  onClose: () => void;
  selectedServiceIds: string[];
  onSelectService: (serviceId: string) => void;
  masterId: string;
  onMasterChange: (masterId: string) => void;
  savedBookings: SavedBooking[];
  onBookingCreated: (booking: SavedBooking) => void;
  onCancelBooking: (code: string) => void;
  onToast: (message: string) => void;
}

export default function BookingDrawer({
  open,
  mode,
  onModeChange,
  onClose,
  selectedServiceIds,
  onSelectService,
  masterId,
  onMasterChange,
  savedBookings,
  onBookingCreated,
  onCancelBooking,
  onToast,
}: BookingDrawerProps) {
  const days = useMemo(() => getNextSevenDays(), []);
  const allMasterIds = useMemo(() => MASTERS.map((m) => m.id), []);

  const [selectedDate, setSelectedDate] = useState(days[0].iso);
  const [selectedTime, setSelectedTime] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');

  const [remoteSlots, setRemoteSlots] = useState<BookedSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [serviceError, setServiceError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<SavedBooking | null>(null);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const summary = summarizeSelectedServices(SERVICES, selectedServiceIds);
  const combinedBookings = useMemo(
    () => mergeBookedSlots(savedBookings, remoteSlots),
    [savedBookings, remoteSlots]
  );

  const loadRemoteSlots = useCallback(
    async (dateIso: string, signal?: AbortSignal) => {
      setSlotsLoading(true);
      setSlotsError(null);
      try {
        const slots = await fetchBookedSlots(dateIso, signal);
        setRemoteSlots(slots);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setRemoteSlots([]);
        setSlotsError('Не вдалося оновити вільний час із сервера.');
      } finally {
        if (!signal?.aborted) {
          setSlotsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!open || mode !== 'book' || confirmed) {
      return;
    }

    const controller = new AbortController();
    void loadRemoteSlots(selectedDate, controller.signal);

    return () => {
      controller.abort();
    };
  }, [open, mode, confirmed, selectedDate, loadRemoteSlots]);

  useEffect(() => {
    if (!open || confirmed) {
      return;
    }

    const currentBlocked =
      selectedTime &&
      isSlotBooked(combinedBookings, selectedDate, selectedTime, masterId, allMasterIds);

    if (!selectedTime || currentBlocked) {
      const firstFree = AVAILABLE_TIME_SLOTS.find(
        (slot) =>
          !isSlotBooked(combinedBookings, selectedDate, slot, masterId, allMasterIds)
      );
      setSelectedTime(firstFree ?? '');
    }
  }, [open, confirmed, selectedDate, masterId, selectedTime, combinedBookings, allMasterIds]);

  useEffect(() => {
    if (!open) {
      setConfirmed(null);
      setServiceError(null);
      setTimeError(null);
      setNameError(null);
      setContactError(null);
      setSubmitError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    const focusTimer = window.setTimeout(() => {
      const active = document.activeElement;
      if (active && drawerRef.current?.contains(active)) {
        return;
      }
      closeButtonRef.current?.focus({ preventScroll: true });
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleCopyTelegram = async (booking: SavedBooking) => {
    const text = formatTelegramSummary(booking);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
    onToast('Заявку скопійовано — можна вставити в Telegram');
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServiceError(null);
    setTimeError(null);
    setNameError(null);
    setContactError(null);
    setSubmitError(null);

    let hasError = false;

    if (summary.count === 0) {
      setServiceError('Оберіть послугу: стрижку, бороду або разом.');
      hasError = true;
    }

    const assignedMasterId = selectedTime
      ? pickAvailableMasterId(
          combinedBookings,
          selectedDate,
          selectedTime,
          masterId,
          MASTERS
        )
      : null;

    if (!selectedTime || !assignedMasterId) {
      setTimeError('Оберіть вільний час на цю дату.');
      hasError = true;
    }

    const { nameError: nextNameErr, contactError: nextContactErr } =
      validateBookingContact(clientName, clientContact);
    if (nextNameErr) {
      setNameError(nextNameErr);
      hasError = true;
    }
    if (nextContactErr) {
      setContactError(nextContactErr);
      hasError = true;
    }

    if (hasError || !assignedMasterId) {
      return;
    }

    const assignedMaster =
      MASTERS.find((m) => m.id === assignedMasterId) ?? MASTERS[0];
    const dayObj = days.find((d) => d.iso === selectedDate) ?? days[0];

    setSubmitting(true);
    try {
      const response = await submitBooking({
        serviceIds: summary.services.map((s) => s.id),
        masterId: assignedMaster.id,
        date: selectedDate,
        dateLabel: dayObj.label,
        time: selectedTime,
        clientName: clientName.trim(),
        clientContact: clientContact.trim(),
        website: honeypotWebsite,
      });

      const record = buildSavedBookingRecord({
        code: response.code,
        services: summary.services,
        master: assignedMaster,
        date: selectedDate,
        dateLabel: dayObj.label,
        time: selectedTime,
        clientName,
        clientContact,
        createdAt: response.createdAt,
      });

      onBookingCreated(record);
      setConfirmed(record);
      setClientName('');
      setClientContact('');
      setHoneypotWebsite('');
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof BookingApiError && err.isConflict) {
        const msg =
          err.message ||
          'Цей час щойно зайняли. Оберіть інший вільний слот.';
        setTimeError(msg);
        setSubmitError(msg);
        void loadRemoteSlots(selectedDate);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'Не вдалося підтвердити запис. Спробуйте ще раз — введені дані збережено.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-50 transition-opacity duration-150 ease-out ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Затемнений фон */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#111111]/40 backdrop-blur-[2px]"
      />

      {/* Права монохромна Drawer-панель */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'history' ? 'Мої записи' : `Запис у ${STUDIO_INFO.brand}`}
        data-lenis-prevent
        className={`absolute inset-y-0 right-0 flex h-full max-h-[100dvh] w-full flex-col border-l border-[rgba(17,17,17,0.12)] bg-[#f5f5f5] pt-[env(safe-area-inset-top,0px)] shadow-[0_0_50px_rgba(17,17,17,0.16)] transition-transform duration-[180ms] ease-out sm:max-w-[500px] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Верхня шапка панелі */}
        <div className="flex shrink-0 min-h-[60px] items-center justify-between gap-3 border-b border-[rgba(17,17,17,0.12)] bg-[#ebebeb] px-4 sm:min-h-[68px] sm:gap-4 sm:px-7">
          <div className="flex items-center gap-5 self-stretch sm:gap-6">
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                onModeChange('book');
              }}
              className={`relative inline-flex min-h-[44px] items-center text-sm transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap ${
                mode === 'book'
                  ? 'font-semibold text-[#111111]'
                  : 'text-[#575757] hover:text-[#111111]'
              }`}
            >
              Новий запис
              {mode === 'book' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => onModeChange('history')}
              className={`relative inline-flex min-h-[44px] items-center text-sm transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap ${
                mode === 'history'
                  ? 'font-semibold text-[#111111]'
                  : 'text-[#575757] hover:text-[#111111]'
              }`}
            >
              Мої записи
              {savedBookings.length > 0 && (
                <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#111111] px-1.5 text-[11px] font-medium text-[#f5f5f5] tabular">
                  {savedBookings.length}
                </span>
              )}
              {mode === 'history' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]"
                />
              )}
            </button>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Закрити панель"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[rgba(17,17,17,0.12)] bg-[#f5f5f5] text-[#111111] transition-colors duration-150 ease-out hover:border-[#111111] hover:bg-[#111111] hover:text-[#f5f5f5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Тіло панелі */}
        <div
          ref={scrollBodyRef}
          data-lenis-prevent
          className="flex-1 overflow-y-auto overscroll-contain scroll-pb-20 px-4 pt-5 pb-8 sm:px-7 sm:py-6"
        >
          {mode === 'history' ? (
            <div key="history" className="kant-drawer-view">
              <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#0a0a0b]">
                Мої записи
              </h2>
              <p className="mt-1.5 text-sm text-[#5c5c63]">
                Тут зберігаються ваші візити на цьому пристрої.
              </p>

              {savedBookings.length === 0 ? (
                <div className="mt-10 border-t border-[#dedee3] pt-10 text-center">
                  <p className="text-sm text-[#5c5c63]">
                    Поки що немає активних записів.
                  </p>
                  <button
                    type="button"
                    onClick={() => onModeChange('book')}
                    className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#09090b] px-6 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-800 cursor-pointer"
                  >
                    Обрати час
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  {savedBookings.map((booking) => (
                    <article
                      key={booking.code}
                      className="rounded-sm border border-[#d4d4d8] bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold tracking-[0.06em] text-zinc-500 tabular">
                            {booking.code}
                          </p>
                          <h3 className="mt-1 font-[var(--font-display)] text-base font-semibold text-[#0a0a0b]">
                            {booking.dateLabel} о {booking.time}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#5c5c63]">
                            {booking.masterName}
                          </p>
                        </div>
                        <span className="font-[var(--font-display)] text-sm font-semibold text-[#0a0a0b] tabular whitespace-nowrap">
                          {formatPriceUah(booking.totalPriceUah)}
                        </span>
                      </div>

                      <p className="mt-2.5 text-sm text-[#0a0a0b]">
                        {booking.serviceNames.join(' · ')}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#f0f0f3] pt-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyTelegram(booking)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[#0a0a0b] transition-colors hover:text-zinc-600 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Написати в Telegram</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCancelBooking(booking.code);
                            onToast('Запис скасовано, час знову вільний');
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-black cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Скасувати</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : confirmed ? (
            <div key="confirmed" className="kant-drawer-view py-4" role="status">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-sm bg-[#09090b] text-white">
                <Check className="h-6 w-6" />
              </div>

              <h2 className="mt-6 font-[var(--font-display)] text-3xl font-semibold leading-tight text-[#0a0a0b]">
                Чекаємо вас, {confirmed.clientName}.
              </h2>
              <p className="mt-2 text-sm text-[#5c5c63]">
                {STUDIO_INFO.brand} · {STUDIO_INFO.city}, {STUDIO_INFO.address}. Запис підтверджено.
              </p>

              <div className="mt-8 space-y-4 rounded-sm border border-[#d4d4d8] bg-white p-6 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-zinc-500">Код запису</span>
                  <span className="font-[var(--font-display)] text-lg font-semibold text-[#0a0a0b] tabular">
                    {confirmed.code}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-zinc-500">Дата й час</span>
                  <span className="font-medium text-[#0a0a0b] tabular">
                    {confirmed.dateLabel}, {confirmed.time}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-zinc-500">Майстер</span>
                  <span className="font-medium text-[#0a0a0b]">
                    {confirmed.masterName}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-zinc-500">Послуга</span>
                  <span className="text-right font-medium text-[#0a0a0b]">
                    {confirmed.serviceNames.join(', ')}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-[#e4e4e7] pt-3">
                  <span className="text-zinc-500">Сума</span>
                  <span className="font-[var(--font-display)] text-lg font-semibold text-[#0a0a0b] tabular">
                    {formatPriceUah(confirmed.totalPriceUah)}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => handleCopyTelegram(confirmed)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#09090b] px-6 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-800 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>Написати в Telegram</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('history')}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#d4d4d8] bg-white px-6 text-xs font-semibold uppercase tracking-[0.08em] text-[#0a0a0b] transition-colors hover:border-[#0a0a0b] cursor-pointer"
                >
                  Переглянути всі записи
                </button>
              </div>
            </div>
          ) : (
            <form
              key="form"
              id="kant-booking-form"
              onSubmit={handleSubmit}
              noValidate
              className="kant-drawer-view space-y-8"
            >
              {/* Крок 1: 3 чіткі послуги */}
              <div>
                <h3 className="font-[var(--font-display)] text-xs font-semibold uppercase tracking-[0.08em] text-[#0a0a0b]">
                  1. Послуга
                </h3>

                <div className="mt-3 space-y-2.5">
                  {SERVICES.map((service) => {
                    const checked = selectedServiceIds.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => {
                          setServiceError(null);
                          onSelectService(service.id);
                        }}
                        className={`flex w-full items-center justify-between gap-4 rounded-sm border px-4 py-3.5 text-left transition-all duration-200 cursor-pointer ${
                          checked
                            ? 'border-[#09090b] bg-[#09090b] text-white'
                            : 'border-[#d4d4d8] bg-white text-[#0a0a0b] hover:border-[#09090b]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border transition-colors ${
                              checked
                                ? 'border-white bg-white text-[#09090b]'
                                : 'border-zinc-300 bg-transparent'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </span>
                          <div className="min-w-0">
                            <span className="block text-sm font-semibold">
                              {service.name}
                            </span>
                            <span
                              className={`block text-[11px] tabular ${
                                checked ? 'text-zinc-300' : 'text-zinc-500'
                              }`}
                            >
                              {formatDuration(service.durationMin)}
                            </span>
                          </div>
                        </div>

                        <span className="shrink-0 font-[var(--font-display)] text-sm font-semibold tabular">
                          {formatPriceUah(service.priceUah)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {serviceError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[#9f2f2f]">
                    {serviceError}
                  </p>
                )}
              </div>

              {/* Крок 2: Майстер */}
              <div>
                <h3 className="font-[var(--font-display)] text-xs font-semibold uppercase tracking-[0.08em] text-[#0a0a0b]">
                  2. Майстер
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={masterId === ANY_MASTER_ID}
                    onClick={() => onMasterChange(ANY_MASTER_ID)}
                    className={`min-h-[48px] rounded-sm border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      masterId === ANY_MASTER_ID
                        ? 'border-[#09090b] bg-[#09090b] text-white'
                        : 'border-[#d4d4d8] bg-white text-[#0a0a0b] hover:border-[#09090b]'
                    }`}
                  >
                    <span className="block font-medium">Будь-який вільний</span>
                    <span
                      className={`block text-[11px] ${
                        masterId === ANY_MASTER_ID ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      Найближче вікно
                    </span>
                  </button>

                  {MASTERS.map((master) => {
                    const active = masterId === master.id;
                    return (
                      <button
                        key={master.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onMasterChange(master.id)}
                        className={`flex min-h-[48px] items-center rounded-sm border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                          active
                            ? 'border-[#09090b] bg-[#09090b] text-white'
                            : 'border-[#d4d4d8] bg-white text-[#0a0a0b] hover:border-[#09090b]'
                        }`}
                      >
                        <span className="block font-medium">{master.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Крок 3: Дата і час */}
              <div>
                <h3 className="font-[var(--font-display)] text-xs font-semibold uppercase tracking-[0.08em] text-[#0a0a0b]">
                  3. Дата і час
                </h3>

                <div className="kant-no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-7 sm:gap-1.5 sm:overflow-visible sm:pb-0">
                  {days.map((day) => {
                    const active = selectedDate === day.iso;
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        aria-pressed={active}
                        aria-label={day.label}
                        onClick={() => {
                          setTimeError(null);
                          setSelectedDate(day.iso);
                        }}
                        className={`flex min-h-[58px] min-w-[54px] shrink-0 snap-start flex-col items-center justify-center rounded-sm border py-2.5 transition-colors cursor-pointer sm:min-h-0 sm:min-w-0 sm:shrink ${
                          active
                            ? 'border-[#09090b] bg-[#09090b] text-white'
                            : 'border-[#d4d4d8] bg-white text-[#0a0a0b] hover:border-[#09090b]'
                        }`}
                      >
                        <span
                          className={`text-[11px] ${
                            active ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {day.weekdayShort}
                        </span>
                        <span className="mt-0.5 text-sm font-semibold tabular">
                          {day.dayNum}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex min-h-[16px] items-center justify-between gap-2">
                  {slotsLoading ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Перевіряємо вільний час...</span>
                    </span>
                  ) : slotsError ? (
                    <span className="text-[11px] text-zinc-500">{slotsError}</span>
                  ) : null}
                </div>

                <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {AVAILABLE_TIME_SLOTS.map((slot) => {
                    const booked = isSlotBooked(
                      combinedBookings,
                      selectedDate,
                      slot,
                      masterId,
                      allMasterIds
                    );
                    const active = !booked && selectedTime === slot;

                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={booked}
                        aria-pressed={active}
                        aria-label={booked ? `${slot} — зайнято` : slot}
                        onClick={() => {
                          setTimeError(null);
                          setSelectedTime(slot);
                        }}
                        className={`min-h-[44px] rounded-sm border text-xs font-medium tabular transition-colors ${
                          booked
                            ? 'cursor-not-allowed border-[#e4e4e7] bg-[#ebebee] text-zinc-400 line-through'
                            : active
                              ? 'cursor-pointer border-[#09090b] bg-[#09090b] text-white'
                              : 'cursor-pointer border-[#d4d4d8] bg-white text-[#0a0a0b] hover:border-[#09090b]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>

                {timeError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[#9f2f2f]">
                    {timeError}
                  </p>
                )}
              </div>

              {/* Крок 4: Контакти */}
              <div className="space-y-4">
                <h3 className="font-[var(--font-display)] text-xs font-semibold uppercase tracking-[0.08em] text-[#0a0a0b]">
                  4. Контакти
                </h3>

                <div>
                  <label
                    htmlFor="drawer-client-name"
                    className="block text-xs text-zinc-500"
                  >
                    Імʼя
                  </label>
                  <input
                    id="drawer-client-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    placeholder="Олексій"
                    value={clientName}
                    onChange={(e) => {
                      setNameError(null);
                      setClientName(e.target.value);
                    }}
                    className="mt-1.5 min-h-[46px] w-full border-b border-[#c4c4cc] bg-transparent text-base text-[#0a0a0b] placeholder:text-zinc-400 transition-colors focus:border-[#0a0a0b] focus:outline-none sm:text-sm"
                  />
                  {nameError && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#9f2f2f]">
                      {nameError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="drawer-client-contact"
                    className="block text-xs text-zinc-500"
                  >
                    Телефон або Telegram
                  </label>
                  <input
                    id="drawer-client-contact"
                    name="contact"
                    type="text"
                    inputMode="text"
                    autoComplete="tel"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    placeholder="+380 50 123 45 67 або @username"
                    value={clientContact}
                    onChange={(e) => {
                      setContactError(null);
                      setClientContact(e.target.value);
                    }}
                    className="mt-1.5 min-h-[46px] w-full border-b border-[#c4c4cc] bg-transparent text-base text-[#0a0a0b] placeholder:text-zinc-400 transition-colors focus:border-[#0a0a0b] focus:outline-none sm:text-sm"
                  />
                  {contactError && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#9f2f2f]">
                      {contactError}
                    </p>
                  )}
                </div>
                <div aria-hidden="true" className="hidden">
                  <label htmlFor="drawer-company-website">Website</label>
                  <input
                    id="drawer-company-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypotWebsite}
                    onChange={(e) => setHoneypotWebsite(e.target.value)}
                  />
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Закріплена нижня панель підтвердження */}
        {mode === 'book' && !confirmed && (
          <div className="shrink-0 border-t border-[#dedee3] bg-white px-4 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:px-7 sm:py-4">
            {submitError && (
              <p role="alert" className="mb-3 text-xs font-medium text-[#9f2f2f]">
                {submitError}
              </p>
            )}
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              <div className="min-w-0">
                <p className="truncate text-xs text-zinc-500 tabular">
                  {summary.count > 0
                    ? `${summary.services[0].name} · ${formatDuration(summary.totalDurationMin)}`
                    : 'Оберіть послугу'}
                </p>
                <p className="font-[var(--font-display)] text-lg font-semibold text-[#0a0a0b] tabular whitespace-nowrap">
                  {formatPriceUah(summary.totalPriceUah)}
                </p>
              </div>

              <button
                type="submit"
                form="kant-booking-form"
                disabled={submitting}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-sm bg-[#09090b] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 cursor-pointer whitespace-nowrap sm:px-6 sm:text-xs sm:tracking-[0.08em]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Оформлюємо...</span>
                  </>
                ) : (
                  <span>Підтвердити запис</span>
                )}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
