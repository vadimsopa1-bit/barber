'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import {
  MASTERS,
  SERVICES,
  STUDIO_INFO,
  formatDuration,
  formatPriceUah,
  summarizeSelectedServices,
} from '@/src/lib/mock-data';
import {
  ANY_MASTER_ID,
  loadSavedBookings,
  persistSavedBookings,
  type SavedBooking,
} from '@/src/lib/bookings';
import { useSmoothScroll } from '@/src/components/SmoothScroll';
import HeroStationScene from '@/src/components/HeroStationScene';
import SpotlightCard from '@/src/components/SpotlightCard';
import BookingDrawer, { type DrawerMode } from '@/src/components/BookingDrawer';
import MagneticButton from '@/src/components/MagneticButton';
import Toast from '@/src/components/Toast';

const HERO_IMAGE = '/src/assets/images/barbershop_bw_editorial_1797846615255.jpg';

const MASTER_PORTRAITS: Record<string, string> = {
  'mst-kovalenko': '/src/assets/images/barber_dmytro_headshot_1797845641154.jpg',
  'mst-bondar': '/src/assets/images/barber_maksym_headshot_1797845642556.jpg',
  'mst-savchenko': '/src/assets/images/barber_andrii_headshot_1797845644592.jpg',
};

export default function HomePage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const { scrollTo } = useSmoothScroll();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [failedMasterImgs, setFailedMasterImgs] = useState<
    Record<string, boolean>
  >({});

  // Поточна обрана послуга (тільки: стрижка, борода або стрижка + борода)
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [bookingMasterId, setBookingMasterId] = useState<string>(ANY_MASTER_ID);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('book');
  const [savedBookings, setSavedBookings] = useState<SavedBooking[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeMasterIndex, setActiveMasterIndex] = useState<number | null>(null);

  const selectedSummary = summarizeSelectedServices(SERVICES, selectedServiceIds);

  useEffect(() => {
    setSavedBookings(loadSavedBookings());
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px), (hover: none)');
    let intervalId: number | null = null;

    const stopCycle = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const syncCycle = () => {
      stopCycle();
      if (drawerOpen) {
        return;
      }
      if (mediaQuery.matches) {
        setActiveMasterIndex((prev) => prev ?? 0);
        intervalId = window.setInterval(() => {
          setActiveMasterIndex((prev) => ((prev ?? -1) + 1) % MASTERS.length);
        }, 2000);
      } else {
        setActiveMasterIndex(null);
      }
    };

    syncCycle();
    mediaQuery.addEventListener('change', syncCycle);

    return () => {
      stopCycle();
      mediaQuery.removeEventListener('change', syncCycle);
    };
  }, [drawerOpen]);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const goTo = (selector: string) => {
    setMobileMenuOpen(false);
    const offset = window.innerWidth < 640 ? -76 : -98;
    scrollTo(selector, offset);
  };

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev[0] === serviceId ? [] : [serviceId]
    );
  };

  const clearSelectedServices = () => {
    setSelectedServiceIds([]);
  };

  const openBookingDrawer = (options?: {
    serviceId?: string;
    masterId?: string;
    mode?: DrawerMode;
  }) => {
    setMobileMenuOpen(false);
    if (options?.serviceId) {
      setSelectedServiceIds([options.serviceId]);
    } else if (
      (options?.mode ?? 'book') === 'book' &&
      selectedServiceIds.length === 0
    ) {
      setSelectedServiceIds([SERVICES[0].id]);
    }
    if (options?.masterId) {
      setBookingMasterId(options.masterId);
    }
    setDrawerMode(options?.mode ?? 'book');
    setDrawerOpen(true);
  };

  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const handleBookingCreated = (booking: SavedBooking) => {
    setSavedBookings((prev) => {
      const next = [booking, ...prev];
      persistSavedBookings(next);
      return next;
    });
    setSelectedServiceIds([]);
  };

  const handleCancelBooking = (code: string) => {
    setSavedBookings((prev) => {
      const next = prev.filter((item) => item.code !== code);
      persistSavedBookings(next);
      return next;
    });
  };

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(STUDIO_INFO.phone);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
    showToast(`Номер скопійовано: ${STUDIO_INFO.phone}`);
  };

  return (
    <div
      ref={rootRef}
      className="min-h-[100dvh] bg-[#f5f5f5] text-[#111111]"
    >
      {/* Шапка */}
      <header className="sticky top-0 z-40 bg-[#ebebeb] pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-20 sm:gap-8 sm:px-8 lg:px-10">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              scrollTo(0, 0);
            }}
            className="inline-flex min-h-[44px] items-center font-[var(--font-display)] text-[15px] font-semibold uppercase tracking-[0.08em] text-[#111111] whitespace-nowrap shrink-0 sm:text-lg"
          >
            ФРЕЙМ ШОП
          </a>

          <nav
            aria-label="Головна навігація"
            className="hidden md:flex items-center md:gap-9 lg:gap-12 text-[13px] font-medium uppercase tracking-[0.08em] text-[#575757]"
          >
            <button
              type="button"
              onClick={() => goTo('#services')}
              className="border-b border-transparent py-1 transition-colors duration-150 ease-out hover:border-[#111111] hover:text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
            >
              Послуги
            </button>
            <button
              type="button"
              onClick={() => goTo('#masters')}
              className="border-b border-transparent py-1 transition-colors duration-150 ease-out hover:border-[#111111] hover:text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
            >
              Майстри
            </button>
            <button
              type="button"
              onClick={() => goTo('#contacts')}
              className="border-b border-transparent py-1 transition-colors duration-150 ease-out hover:border-[#111111] hover:text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
            >
              Контакти
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-6 shrink-0">
            {savedBookings.length > 0 && selectedServiceIds.length > 0 && (
              <button
                type="button"
                onClick={() => openBookingDrawer({ mode: 'history' })}
                className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium uppercase tracking-[0.08em] text-[#575757] transition-colors duration-150 ease-out hover:text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Записи</span>
                <span className="font-semibold text-[#111111] tabular">
                  ({savedBookings.length})
                </span>
              </button>
            )}
            <MagneticButton
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#111111] px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#f5f5f5] transition-colors duration-150 ease-out hover:bg-[#262626] cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[46px] sm:px-7 sm:text-[13px]"
            >
              Записатися
            </MagneticButton>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[rgba(17,17,17,0.12)] bg-[#f5f5f5] text-[#111111] transition-colors duration-150 ease-out hover:border-[#111111] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Мобільна навігація"
            className="max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-t border-[rgba(17,17,17,0.12)] bg-[#ebebeb] px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:hidden"
          >
            <div className="flex flex-col divide-y divide-[rgba(17,17,17,0.12)]">
              {[
                { label: 'Послуги', target: '#services' },
                { label: 'Майстри', target: '#masters' },
                { label: 'Контакти', target: '#contacts' },
              ].map((link) => (
                <button
                  key={link.target}
                  type="button"
                  onClick={() => goTo(link.target)}
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-medium uppercase tracking-[0.08em] text-[#111111]"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#575757]" />
                </button>
              ))}
              {savedBookings.length > 0 && selectedServiceIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'history' })}
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-medium uppercase tracking-[0.08em] text-[#111111]"
                >
                  <span>Мої записи ({savedBookings.length})</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'book' })}
                  className="inline-flex min-h-[50px] w-full items-center justify-center rounded-sm bg-[#111111] px-6 text-xs font-medium uppercase tracking-[0.08em] text-[#f5f5f5] transition-colors duration-150 ease-out hover:bg-[#262626]"
                >
                  Записатися
                </button>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero */}
        <section className="w-full bg-[#f5f5f5]">
          <h1 className="sr-only">ФРЕЙМ ШОП — Чоловічий барбершоп</h1>

          <HeroStationScene heroImage={HERO_IMAGE} />
        </section>

        {/* Послуги — 3 абсолютно однакові компактні картки */}
        <section id="services" className="bg-[#f5f5f5]">
          <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#5e5e5e]">
                Ціни
              </p>
              <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8vw,2.4rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-[#111111] sm:text-[clamp(2.1rem,3.8vw,3.1rem)]">
                Послуги
              </h2>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:mt-9 md:grid-cols-3 md:gap-6 lg:gap-8">
              {SERVICES.map((service) => {
                const isSelected = selectedServiceIds.includes(service.id);

                return (
                  <SpotlightCard
                    key={service.id}
                    testId="service-card"
                    selected={isSelected}
                    ariaPressed={isSelected}
                    onClick={() => handleSelectService(service.id)}
                    className="min-h-[136px] sm:min-h-[152px]"
                  >
                    <div>
                      <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-[#5e5e5e] tabular">
                        {formatDuration(service.durationMin)}
                      </span>

                      <h3 className="mt-3 font-[var(--font-display)] text-xl font-medium leading-[1.2] tracking-[-0.015em] text-[#111111] sm:text-[22px]">
                        {service.name}
                      </h3>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[rgba(17,17,17,0.16)] pt-4">
                      <span className="font-[var(--font-display)] text-xl font-medium text-[#111111] tabular whitespace-nowrap shrink-0 sm:text-2xl">
                        {formatPriceUah(service.priceUah)}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150 ease-out ${
                          isSelected
                            ? 'border-[#111111] bg-[#111111] text-[#f5f5f5]'
                            : 'border-[rgba(17,17,17,0.16)] bg-transparent text-[#111111] group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-[#f5f5f5]'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="h-4 w-4 stroke-[2.2]" />
                        ) : (
                          <Plus className="h-4 w-4 stroke-[1.75]" />
                        )}
                      </span>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          </div>
        </section>

        {/* Майстри */}
        <section id="masters" className="bg-[#f5f5f5]">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-10">
            <div className="border-t border-[rgba(17,17,17,0.16)] py-12 sm:py-16 lg:py-20">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#5e5e5e]">
                  Команда
                </p>
                <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8vw,2.4rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-[#111111] sm:text-[clamp(2.1rem,3.8vw,3.1rem)]">
                  Майстри
                </h2>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-3.5 sm:mt-9 md:grid-cols-3 md:gap-5 lg:gap-8">
                {MASTERS.map((master, index) => {
                  const portraitUrl = MASTER_PORTRAITS[master.id];
                  const isFailed = failedMasterImgs[master.id] || !portraitUrl;
                  const isAutoActive = activeMasterIndex === index;

                  return (
                    <article
                      key={master.id}
                      data-master-card
                      data-active={isAutoActive ? 'true' : 'false'}
                      className={`group flex flex-col justify-between rounded-sm border bg-[#f8f8f8] p-4 transition-colors duration-150 ease-out hover:border-[#111111] sm:p-5 ${
                        isAutoActive
                          ? 'border-[#111111]'
                          : 'border-[rgba(17,17,17,0.16)]'
                      }`}
                    >
                      <div className="flex items-center gap-4 md:flex-col md:items-start lg:flex-row lg:items-center">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-[#ebebeb] lg:h-24 lg:w-24">
                          {!isFailed ? (
                            <img
                              src={portraitUrl}
                              alt={`${master.name} — барбершоп ФРЕЙМ ШОП`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedMasterImgs((prev) => ({
                                  ...prev,
                                  [master.id]: true,
                                }))
                              }
                              className="editorial-bw-portrait h-full w-full object-cover object-center"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <span className="font-[var(--font-display)] text-lg font-semibold text-[#111111]">
                                {master.initials}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <h3 className="font-[var(--font-display)] text-lg font-medium leading-snug tracking-[-0.015em] text-[#111111]">
                            {master.name}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openBookingDrawer({ masterId: master.id, mode: 'book' })
                        }
                        className={`group/btn mt-4 flex min-h-[44px] w-full items-center justify-between border-t pt-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#111111] transition-colors duration-150 ease-out hover:border-[#111111] group-hover:border-[#111111] cursor-pointer ${
                          isAutoActive
                            ? 'border-[#111111]'
                            : 'border-[rgba(17,17,17,0.16)]'
                        }`}
                      >
                        <span>Записатися</span>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ease-out group-hover/btn:translate-x-1 group-hover:translate-x-1 ${
                            isAutoActive ? 'translate-x-1' : ''
                          }`}
                        />
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Контакти та футер — суцільний full-bleed холодний сірий #DFE3E7 */}
        <section
          id="contacts"
          data-contacts-band
          className={`w-full bg-[#dfdfdf] pt-12 text-[#111111] transition-[padding] duration-150 ease-out sm:pt-16 lg:pt-20 ${
            selectedSummary.count > 0 && !drawerOpen
              ? 'pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] sm:pb-28'
              : 'pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:pb-10'
          }`}
        >
          <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-10">
            <div className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pb-12">
              <div className="lg:col-span-8">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#575757]">
                  Контакти
                </p>
                <h2 className="mt-2 font-[var(--font-display)] text-[clamp(2rem,8.5vw,2.6rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#111111] sm:text-[clamp(2.3rem,4.4vw,3.5rem)]">
                  Записуйся на стрижку.
                </h2>
              </div>

              <div className="lg:col-span-4 lg:pb-1">
                <MagneticButton
                  onClick={() => openBookingDrawer({ mode: 'book' })}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-sm bg-[#111111] px-7 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#f5f5f5] transition-colors duration-150 ease-out hover:bg-[#262626] cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[50px] sm:px-8"
                >
                  Записатися
                </MagneticButton>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 border-t border-[rgba(17,17,17,0.14)] py-8 sm:grid-cols-3 lg:gap-8 lg:py-10">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#575757]">
                  Адреса
                </p>
                <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-[#111111]">
                  {STUDIO_INFO.address}
                </p>
                <p className="mt-1 text-sm text-[#575757]">
                  {STUDIO_INFO.city}, центр
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#575757]">
                  Графік щодня
                </p>
                <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-[#111111] tabular">
                  10:00 – 21:00
                </p>
                <p className="mt-1 text-sm text-[#575757]">
                  Без вихідних
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#575757]">
                  Звʼязок
                </p>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="mt-1 flex min-h-[44px] items-center font-[var(--font-display)] text-lg font-medium text-[#111111] tabular whitespace-nowrap transition-colors duration-150 ease-out hover:text-[#575757] cursor-pointer sm:mt-2 sm:min-h-0 sm:block"
                >
                  {STUDIO_INFO.phone}
                </button>
                <div className="mt-1 flex items-center gap-5 text-xs font-medium uppercase tracking-[0.08em] text-[#575757] sm:mt-2">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center transition-colors duration-150 ease-out hover:text-[#111111] sm:min-h-0"
                  >
                    Instagram
                  </a>
                  <a
                    href="https://t.me"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center transition-colors duration-150 ease-out hover:text-[#111111] sm:min-h-0"
                  >
                    Telegram
                  </a>
                </div>
              </div>
            </div>

            <footer className="flex flex-col justify-between gap-2 border-t border-[rgba(17,17,17,0.14)] pt-6 text-[11px] font-medium uppercase tracking-[0.08em] text-[#575757] sm:flex-row sm:items-center">
              <p>© {STUDIO_INFO.brand} · 2026</p>
              <p>{STUDIO_INFO.city}, {STUDIO_INFO.address}</p>
            </footer>
          </div>
        </section>
      </main>

      {/* Плаваюча нижня панель */}
      <div
        aria-live="polite"
        data-testid="selected-services-bar"
        className={`fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-3 transition-all duration-150 ease-out sm:bottom-6 sm:px-6 ${
          selectedSummary.count > 0 && !drawerOpen
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-4 opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex w-full max-w-[680px] items-center justify-between gap-2 rounded-sm bg-[#111111] py-1.5 pr-1.5 pl-3.5 text-[#f5f5f5] shadow-[0_12px_28px_rgba(17,17,17,0.18)] sm:gap-6 sm:py-2.5 sm:pr-2.5 sm:pl-6">
          <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-3 text-xs sm:text-sm">
            <span className="truncate font-semibold sm:font-medium text-[#f5f5f5]">
              {selectedSummary.services[0]?.name}
            </span>
            <span aria-hidden="true" className="hidden text-[#f5f5f5]/40 sm:inline">
              /
            </span>
            <span className="hidden text-[#f5f5f5]/75 tabular whitespace-nowrap sm:inline">
              {formatDuration(selectedSummary.totalDurationMin)}
            </span>
            <span aria-hidden="true" className="hidden text-[#f5f5f5]/40 sm:inline">
              /
            </span>
            <span className="font-[var(--font-display)] text-[11px] sm:text-sm font-medium sm:font-semibold text-[#f5f5f5]/85 sm:text-[#f5f5f5] tabular whitespace-nowrap">
              {formatPriceUah(selectedSummary.totalPriceUah)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              aria-label="Очистити вибір"
              onClick={clearSelectedServices}
              className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-[#f5f5f5]/70 transition-colors duration-150 ease-out hover:bg-white/10 hover:text-[#f5f5f5] sm:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={clearSelectedServices}
              className="hidden min-h-[38px] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f5f5f5]/70 transition-colors duration-150 ease-out hover:text-[#f5f5f5] sm:inline-flex sm:items-center cursor-pointer whitespace-nowrap"
            >
              Очистити
            </button>
            <button
              type="button"
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#f5f5f5] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#111111] transition-colors duration-150 ease-out hover:bg-[#ebebeb] sm:min-h-[42px] sm:px-6 sm:text-xs cursor-pointer whitespace-nowrap"
            >
              Записатися
            </button>
          </div>
        </div>
      </div>

      {/* Виїжджаюча Drawer-панель запису */}
      <BookingDrawer
        open={drawerOpen}
        mode={drawerMode}
        onModeChange={setDrawerMode}
        onClose={handleCloseDrawer}
        selectedServiceIds={selectedServiceIds}
        onSelectService={handleSelectService}
        masterId={bookingMasterId}
        onMasterChange={setBookingMasterId}
        savedBookings={savedBookings}
        onBookingCreated={handleBookingCreated}
        onCancelBooking={handleCancelBooking}
        onToast={showToast}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
