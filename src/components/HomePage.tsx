'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Menu,
  Plus,
  Star,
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
      if (mediaQuery.matches) {
        setActiveMasterIndex(0);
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
  }, []);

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
      className="min-h-[100dvh] bg-[#f5f4f0] text-[#111111]"
    >
      {/* Шапка */}
      <header className="sticky top-0 z-40 border-b border-[rgba(17,17,17,0.12)] bg-[#f5f4f0]/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-20 sm:gap-8 sm:px-8 lg:px-10">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              scrollTo(0, 0);
            }}
            className="inline-flex min-h-[44px] items-center font-[var(--font-display)] text-[15px] font-bold uppercase tracking-[0.14em] text-[#111111] whitespace-nowrap shrink-0 sm:text-xl sm:tracking-[0.22em]"
          >
            ФРЕЙМ ШОП
          </a>

          <nav
            aria-label="Головна навігація"
            className="hidden md:flex items-center md:gap-9 lg:gap-12 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#5a5854]"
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
                className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#5a5854] transition-colors duration-150 ease-out hover:text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Записи</span>
                <span className="font-bold text-[#111111] tabular">
                  ({savedBookings.length})
                </span>
              </button>
            )}
            <MagneticButton
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#111111] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f5f4f0] transition-colors duration-150 ease-out hover:bg-[#262626] cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[46px] sm:px-7 sm:text-[13px] sm:tracking-[0.12em]"
            >
              Записатися
            </MagneticButton>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[rgba(17,17,17,0.12)] bg-[#f5f4f0] text-[#111111] transition-colors duration-150 ease-out hover:border-[#111111] md:hidden cursor-pointer"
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
            className="max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-t border-[rgba(17,17,17,0.12)] bg-[#f5f4f0] px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:hidden"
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
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-semibold uppercase tracking-[0.12em] text-[#111111]"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#5a5854]" />
                </button>
              ))}
              {savedBookings.length > 0 && selectedServiceIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'history' })}
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-semibold uppercase tracking-[0.12em] text-[#111111]"
                >
                  <span>Мої записи ({savedBookings.length})</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'book' })}
                  className="inline-flex min-h-[50px] w-full items-center justify-center rounded-sm bg-[#111111] px-6 text-xs font-semibold uppercase tracking-[0.14em] text-[#f5f4f0] transition-colors duration-150 ease-out hover:bg-[#262626]"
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
        <section className="bg-[#f5f4f0]">
          <div className="mx-auto max-w-[1320px] px-4 pt-9 pb-10 sm:px-8 sm:pt-14 sm:pb-12 lg:px-10">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-8">
              <div className="lg:col-span-8">
                <h1 className="font-[var(--font-display)] text-[clamp(2.25rem,10vw,2.85rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-[#111111] sm:text-[clamp(3rem,6.2vw,5.25rem)] sm:leading-[0.99]">
                  <span className="block">Стрижка, що</span>
                  <span className="block text-[#5a5854]">тримається.</span>
                </h1>
              </div>

              <div className="flex flex-col items-start lg:col-span-4 lg:pb-1.5">
                <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                  <MagneticButton
                    onClick={() => openBookingDrawer({ mode: 'book' })}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-sm bg-[#111111] px-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f5f4f0] transition-colors duration-150 ease-out hover:bg-[#262626] cursor-pointer whitespace-nowrap shrink-0 sm:px-7"
                  >
                    Записатися
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => goTo('#services')}
                    className="group inline-flex min-h-[44px] items-center text-[12px] font-semibold uppercase tracking-[0.1em] text-[#111111] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="inline-flex items-center gap-2 border-b border-[rgba(17,17,17,0.3)] pb-0.5 transition-colors duration-150 ease-out group-hover:border-[#111111]">
                      <span>Послуги</span>
                      <ArrowDown className="h-3.5 w-3.5 transition-transform duration-150 ease-out group-hover:translate-y-0.5" />
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <HeroStationScene heroImage={HERO_IMAGE} />

            <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-5 border-b border-[rgba(17,17,17,0.12)] pb-8 text-sm sm:mt-10 sm:grid-cols-4 sm:gap-8 sm:pb-10">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                  Адреса
                </p>
                <p className="mt-1.5 font-medium text-[#111111]">
                  {STUDIO_INFO.address}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                  Графік
                </p>
                <p className="mt-1.5 font-medium text-[#111111] tabular">
                  10:00 – 21:00
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                  Телефон
                </p>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="mt-1.5 flex min-h-[44px] items-start pt-0 pb-2 font-medium text-[#111111] tabular transition-colors duration-150 ease-out hover:text-[#5a5854] cursor-pointer whitespace-nowrap sm:min-h-0 sm:pb-0 sm:block"
                >
                  {STUDIO_INFO.phone}
                </button>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                  Рейтинг
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-[#111111] tabular">
                  <span>4.9</span>
                  <Star className="h-3.5 w-3.5 fill-[#111111] text-[#111111]" />
                  <span className="text-xs font-normal text-[#5a5854]">
                    Google
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Послуги — 3 абсолютно однакові компактні картки */}
        <section id="services" className="bg-[#f5f4f0]">
          <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#66645f]">
                Ціни
              </p>
              <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8vw,2.4rem)] font-semibold leading-[1.06] tracking-[-0.032em] text-[#111111] sm:text-[clamp(2.1rem,3.8vw,3.1rem)]">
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
                      <span className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f] tabular">
                        {formatDuration(service.durationMin)}
                      </span>

                      <h3 className="mt-3 font-[var(--font-display)] text-xl font-semibold leading-tight tracking-[-0.025em] text-[#111111] sm:text-[23px]">
                        {service.name}
                      </h3>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[rgba(17,17,17,0.12)] pt-4">
                      <span className="font-[var(--font-display)] text-xl font-semibold text-[#111111] tabular whitespace-nowrap shrink-0 sm:text-2xl">
                        {formatPriceUah(service.priceUah)}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150 ease-out ${
                          isSelected
                            ? 'border-[#111111] bg-[#111111] text-[#f5f4f0]'
                            : 'border-[rgba(17,17,17,0.12)] bg-transparent text-[#111111] group-hover:border-[#111111] group-hover:bg-[#111111] group-hover:text-[#f5f4f0]'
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
        <section id="masters" className="bg-[#f5f4f0]">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-10">
            <div className="border-t border-[rgba(17,17,17,0.12)] py-12 sm:py-16 lg:py-20">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#66645f]">
                  Команда
                </p>
                <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8vw,2.4rem)] font-semibold leading-[1.06] tracking-[-0.032em] text-[#111111] sm:text-[clamp(2.1rem,3.8vw,3.1rem)]">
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
                      className={`group flex flex-col justify-between rounded-sm border bg-[#f5f4f0] p-4 transition-colors duration-150 ease-out hover:border-[#111111] sm:p-5 ${
                        isAutoActive
                          ? 'border-[#111111]'
                          : 'border-[rgba(17,17,17,0.12)]'
                      }`}
                    >
                      <div className="flex items-center gap-4 md:flex-col md:items-start lg:flex-row lg:items-center">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-[#eae8e3] lg:h-24 lg:w-24">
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
                          <h3 className="font-[var(--font-display)] text-lg font-semibold leading-snug tracking-[-0.02em] text-[#111111]">
                            {master.name}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openBookingDrawer({ masterId: master.id, mode: 'book' })
                        }
                        className={`group/btn mt-4 flex min-h-[44px] w-full items-center justify-between border-t pt-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#111111] transition-colors duration-150 ease-out hover:border-[#111111] group-hover:border-[#111111] cursor-pointer ${
                          isAutoActive
                            ? 'border-[#111111]'
                            : 'border-[rgba(17,17,17,0.12)]'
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

        {/* Контакти */}
        <section id="contacts" className="bg-[#f5f4f0] text-[#111111]">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-10">
            <div className="border-t border-[rgba(17,17,17,0.12)] py-12 sm:py-16 lg:py-20">
              <div className="grid grid-cols-1 gap-6 pb-10 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pb-12">
                <div className="lg:col-span-8">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#66645f]">
                    Контакти
                  </p>
                  <h2 className="mt-2 font-[var(--font-display)] text-[clamp(2rem,8.5vw,2.6rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#111111] sm:text-[clamp(2.3rem,4.4vw,3.6rem)]">
                    Записуйся на стрижку.
                  </h2>
                </div>

                <div className="lg:col-span-4 lg:pb-1">
                  <MagneticButton
                    onClick={() => openBookingDrawer({ mode: 'book' })}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-sm bg-[#111111] px-7 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#f5f4f0] transition-colors duration-150 ease-out hover:bg-[#262626] cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[50px] sm:px-8"
                  >
                    Записатися
                  </MagneticButton>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 border-t border-[rgba(17,17,17,0.12)] pt-8 sm:grid-cols-3 lg:gap-8 lg:pt-10">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                    Адреса
                  </p>
                  <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-[#111111]">
                    {STUDIO_INFO.address}
                  </p>
                  <p className="mt-1 text-sm text-[#5a5854]">
                    {STUDIO_INFO.city}, центр
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                    Графік щодня
                  </p>
                  <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-[#111111] tabular">
                    10:00 – 21:00
                  </p>
                  <p className="mt-1 text-sm text-[#5a5854]">
                    Без вихідних
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#66645f]">
                    Звʼязок
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="mt-1 flex min-h-[44px] items-center font-[var(--font-display)] text-lg font-medium text-[#111111] tabular whitespace-nowrap transition-colors duration-150 ease-out hover:text-[#5a5854] cursor-pointer sm:mt-2 sm:min-h-0 sm:block"
                  >
                    {STUDIO_INFO.phone}
                  </button>
                  <div className="mt-1 flex items-center gap-5 text-xs font-medium uppercase tracking-[0.1em] text-[#5a5854] sm:mt-2">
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
            </div>
          </div>
        </section>
      </main>

      {/* Спокійний редакційний футер на #EAE8E3 */}
      <footer
        className={`border-t border-[rgba(17,17,17,0.12)] bg-[#eae8e3] pt-6 transition-[padding] duration-150 ease-out ${
          selectedSummary.count > 0 && !drawerOpen
            ? 'pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] sm:pb-28'
            : 'pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] sm:pb-7'
        }`}
      >
        <div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-2 px-4 text-[11px] font-medium uppercase tracking-[0.12em] text-[#5a5854] sm:flex-row sm:items-center sm:px-8 lg:px-10">
          <p>© {STUDIO_INFO.brand} · 2026</p>
          <p>{STUDIO_INFO.city}, {STUDIO_INFO.address}</p>
        </div>
      </footer>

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
        <div className="flex w-full max-w-[680px] items-center justify-between gap-2 rounded-sm bg-[#111111] py-1.5 pr-1.5 pl-3.5 text-[#f5f4f0] shadow-[0_12px_28px_rgba(17,17,17,0.18)] sm:gap-6 sm:py-2.5 sm:pr-2.5 sm:pl-6">
          <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-3 text-xs sm:text-sm">
            <span className="truncate font-semibold sm:font-medium text-[#f5f4f0]">
              {selectedSummary.services[0]?.name}
            </span>
            <span aria-hidden="true" className="hidden text-[#f5f4f0]/40 sm:inline">
              /
            </span>
            <span className="hidden text-[#f5f4f0]/75 tabular whitespace-nowrap sm:inline">
              {formatDuration(selectedSummary.totalDurationMin)}
            </span>
            <span aria-hidden="true" className="hidden text-[#f5f4f0]/40 sm:inline">
              /
            </span>
            <span className="font-[var(--font-display)] text-[11px] sm:text-sm font-medium sm:font-semibold text-[#f5f4f0]/85 sm:text-[#f5f4f0] tabular whitespace-nowrap">
              {formatPriceUah(selectedSummary.totalPriceUah)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              aria-label="Очистити вибір"
              onClick={clearSelectedServices}
              className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-[#f5f4f0]/70 transition-colors duration-150 ease-out hover:bg-white/10 hover:text-[#f5f4f0] sm:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={clearSelectedServices}
              className="hidden min-h-[38px] px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f5f4f0]/70 transition-colors duration-150 ease-out hover:text-[#f5f4f0] sm:inline-flex sm:items-center cursor-pointer whitespace-nowrap"
            >
              Очистити
            </button>
            <button
              type="button"
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#f5f4f0] px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111111] transition-colors duration-150 ease-out hover:bg-[#eae8e3] sm:min-h-[42px] sm:px-6 sm:text-xs cursor-pointer whitespace-nowrap"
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
        onClose={() => setDrawerOpen(false)}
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
