'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
  REVIEWS,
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
import ScrollProgress from '@/src/components/ScrollProgress';
import HeroStationScene from '@/src/components/HeroStationScene';
import SpotlightCard from '@/src/components/SpotlightCard';
import BookingDrawer, { type DrawerMode } from '@/src/components/BookingDrawer';
import MagneticButton from '@/src/components/MagneticButton';
import Toast from '@/src/components/Toast';

gsap.registerPlugin(ScrollTrigger);

const HERO_IMAGE = '/src/assets/images/kant_hero_steel_green_1797789376935.jpg';

const MASTER_PORTRAITS: Record<string, string> = {
  'mst-kovalenko': '/src/assets/images/master_dmytro_portrait_1797787687186.jpg',
  'mst-bondar': '/src/assets/images/master_maksym_portrait_1797787686815.jpg',
  'mst-savchenko': '/src/assets/images/master_andrii_portrait_1797787686320.jpg',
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

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion || !rootRef.current) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-hero-mask]',
        { yPercent: 108, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );

      gsap.fromTo(
        '[data-hero-photo]',
        { yPercent: -3, scale: 1.09 },
        {
          yPercent: 4,
          scale: 1.03,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-hero-media]',
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );

      gsap.utils.toArray<HTMLElement>('[data-mask-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { yPercent: 108, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.78,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el.parentElement ?? el,
              start: 'top 95%',
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray<HTMLElement>('[data-fade-up]').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 20, opacity: 0.25 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 94%',
              once: true,
            },
          }
        );
      });
    }, rootRef);

    return () => ctx.revert();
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
      className="min-h-[100dvh] bg-[#f4f4f5] text-[#0a0a0b]"
    >
      <ScrollProgress />

      {/* Шапка */}
      <header className="sticky top-0 z-40 border-b border-[#d4d4d8] bg-[#f4f4f5]/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-2.5 px-4 sm:h-24 sm:gap-6 sm:px-10">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              scrollTo(0, 0);
            }}
            className="inline-flex min-h-[44px] items-center font-[var(--font-display)] text-[15px] font-bold uppercase tracking-[0.14em] text-[#0a0a0b] whitespace-nowrap shrink-0 sm:text-2xl sm:tracking-[0.26em]"
          >
            ФРЕЙМ ШОП
          </a>

          <nav
            aria-label="Головна навігація"
            className="hidden md:flex items-center md:gap-9 lg:gap-12 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#52525b]"
          >
            <button
              type="button"
              onClick={() => goTo('#services')}
              className="border-b border-transparent py-1 transition-colors duration-200 hover:border-[#0a0a0b] hover:text-[#0a0a0b] cursor-pointer whitespace-nowrap shrink-0"
            >
              Послуги
            </button>
            <button
              type="button"
              onClick={() => goTo('#masters')}
              className="border-b border-transparent py-1 transition-colors duration-200 hover:border-[#0a0a0b] hover:text-[#0a0a0b] cursor-pointer whitespace-nowrap shrink-0"
            >
              Майстри
            </button>
            <button
              type="button"
              onClick={() => goTo('#contacts')}
              className="border-b border-transparent py-1 transition-colors duration-200 hover:border-[#0a0a0b] hover:text-[#0a0a0b] cursor-pointer whitespace-nowrap shrink-0"
            >
              Контакти
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-6 shrink-0">
            {savedBookings.length > 0 && (
              <button
                type="button"
                onClick={() => openBookingDrawer({ mode: 'history' })}
                className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#52525b] transition-colors hover:text-[#0a0a0b] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Записи</span>
                <span className="font-bold text-[#0a0a0b] tabular">
                  ({savedBookings.length})
                </span>
              </button>
            )}
            <MagneticButton
              shimmerTone="light"
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#09090b] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white transition-colors duration-200 hover:bg-zinc-800 cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[46px] sm:px-7 sm:text-[13px] sm:tracking-[0.12em]"
            >
              Записатися
            </MagneticButton>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#18181b]/25 bg-white text-[#0a0a0b] md:hidden cursor-pointer"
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
            className="max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-t border-[#d4d4d8] bg-[#f4f4f5] px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:hidden"
          >
            <div className="flex flex-col divide-y divide-[#d4d4d8]">
              {[
                { label: 'Послуги', target: '#services' },
                { label: 'Майстри', target: '#masters' },
                { label: 'Контакти', target: '#contacts' },
              ].map((link) => (
                <button
                  key={link.target}
                  type="button"
                  onClick={() => goTo(link.target)}
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-semibold uppercase tracking-[0.12em] text-[#0a0a0b]"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-4 w-4 text-zinc-500" />
                </button>
              ))}
              {savedBookings.length > 0 && (
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'history' })}
                  className="flex min-h-[52px] items-center justify-between text-left text-sm font-semibold uppercase tracking-[0.12em] text-[#0a0a0b]"
                >
                  <span>Мої записи ({savedBookings.length})</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => openBookingDrawer({ mode: 'book' })}
                  className="inline-flex min-h-[50px] w-full items-center justify-center rounded-sm bg-[#09090b] px-6 text-xs font-semibold uppercase tracking-[0.14em] text-white"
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
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="kant-grid-light pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_55%_at_50%_20%,#000_40%,transparent_100%)]"
          />

          <div className="relative mx-auto max-w-[1360px] px-4 pt-9 pb-9 sm:px-10 sm:pt-16 sm:pb-14">
            <div className="grid grid-cols-1 items-end gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-8">
                <h1 className="font-[var(--font-display)] text-[clamp(2.25rem,10.2vw,2.85rem)] font-semibold leading-[0.98] tracking-[-0.042em] text-[#09090b] sm:text-[clamp(2.85rem,6.8vw,6rem)] sm:leading-[0.97] sm:tracking-[-0.045em]">
                  <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                    <span data-hero-mask className="block will-change-transform">
                      Стрижка, що
                    </span>
                  </span>
                  <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                    <span data-hero-mask className="block will-change-transform text-zinc-500">
                      тримається.
                    </span>
                  </span>
                </h1>
              </div>

              <div className="flex flex-col items-start lg:col-span-4 lg:pb-2">
                <p className="max-w-[34ch] text-[15px] leading-relaxed text-[#52525b] sm:text-base">
                  Стрижка, борода або все разом. Рівні лінії, хороші майстри й
                  спокійна обстановка в центрі Києва.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4 sm:mt-7 sm:gap-6">
                  <MagneticButton
                    shimmerTone="light"
                    onClick={() => openBookingDrawer({ mode: 'book' })}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-sm bg-[#09090b] px-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-white transition-colors duration-200 hover:bg-zinc-800 cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[50px] sm:px-8 sm:text-[13px]"
                  >
                    Записатися
                  </MagneticButton>
                  <button
                    type="button"
                    onClick={() => goTo('#services')}
                    className="group inline-flex min-h-[44px] items-center text-[12px] font-semibold uppercase tracking-[0.1em] text-[#0a0a0b] cursor-pointer whitespace-nowrap shrink-0 sm:text-[13px]"
                  >
                    <span className="inline-flex items-center gap-2 border-b border-[#0a0a0b]/35 pb-0.5 transition-colors duration-200 group-hover:border-[#0a0a0b]">
                      <span>Послуги</span>
                      <ArrowDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <HeroStationScene heroImage={HERO_IMAGE} />

            <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-5 border-y border-[#d4d4d8] py-5 text-sm sm:mt-8 sm:grid-cols-4 sm:gap-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  Адреса
                </p>
                <p className="mt-1.5 font-medium text-[#09090b]">
                  {STUDIO_INFO.address}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  Графік
                </p>
                <p className="mt-1.5 font-medium text-[#09090b] tabular">
                  10:00 – 21:00
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  Телефон
                </p>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="mt-1.5 flex min-h-[44px] items-start pt-0 pb-2 font-medium text-[#09090b] tabular transition-colors hover:text-zinc-500 cursor-pointer whitespace-nowrap sm:min-h-0 sm:pb-0 sm:block"
                >
                  {STUDIO_INFO.phone}
                </button>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  Рейтинг
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-[#09090b] tabular">
                  <span>4.9</span>
                  <Star className="h-3.5 w-3.5 fill-[#09090b] text-[#09090b]" />
                  <span className="kant-shiny-label text-xs font-medium">
                    Google
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3 основні послуги */}
        <section
          id="services"
          data-fade-up
          className="mx-auto max-w-[1360px] px-4 py-14 sm:px-10 sm:py-24"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Ціни
              </p>
              <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8.5vw,2.4rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#09090b] sm:text-[clamp(2.1rem,4.2vw,3.5rem)]">
                <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                  <span data-mask-reveal className="block will-change-transform">
                    Послуги
                  </span>
                </span>
              </h2>
            </div>
            <p className="max-w-[38ch] text-sm leading-relaxed text-[#52525b]">
              Три основні послуги без зайвої води. Обери потрібну та запишись на зручний час.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:mt-10 md:grid-cols-3 md:gap-5">
            {SERVICES.map((service, idx) => {
              const isSelected = selectedServiceIds.includes(service.id);
              const isCombo = Boolean(service.featured);
              const isDark = isSelected || isCombo;

              return (
                <SpotlightCard
                  key={service.id}
                  testId="service-card"
                  dark={isDark}
                  beam={isCombo || isSelected}
                  ariaPressed={isSelected}
                  onClick={() => handleSelectService(service.id)}
                  className="min-h-[240px] sm:min-h-[330px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-[0.14em] tabular ${
                          isDark ? 'text-zinc-400' : 'text-zinc-500'
                        }`}
                      >
                        0{idx + 1} / {formatDuration(service.durationMin)}
                      </span>
                      {isCombo && (
                        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400 whitespace-nowrap">
                          Комплекс
                        </span>
                      )}
                    </div>

                    <h3
                      className={`mt-6 font-[var(--font-display)] text-2xl font-semibold leading-tight tracking-[-0.025em] sm:mt-9 sm:text-[28px] ${
                        isDark ? 'text-white' : 'text-[#09090b]'
                      }`}
                    >
                      {service.name}
                    </h3>

                    <p
                      className={`mt-2.5 text-sm leading-relaxed sm:mt-3 ${
                        isDark ? 'text-zinc-400' : 'text-[#52525b]'
                      }`}
                    >
                      {service.description}
                    </p>
                  </div>

                  <div
                    className={`mt-7 flex items-center justify-between gap-3 border-t pt-4 sm:mt-10 sm:pt-5 ${
                      isDark ? 'border-white/14' : 'border-[#d4d4d8]'
                    }`}
                  >
                    <span
                      className={`font-[var(--font-display)] text-2xl font-semibold tabular whitespace-nowrap shrink-0 ${
                        isDark ? 'text-white' : 'text-[#09090b]'
                      }`}
                    >
                      {formatPriceUah(service.priceUah)}
                    </span>

                    <span
                      aria-hidden="true"
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border transition-colors duration-200 sm:h-10 sm:w-10 ${
                        isSelected
                          ? 'border-white bg-white text-[#09090b]'
                          : isDark
                            ? 'border-white/25 bg-transparent text-white group-hover:border-white group-hover:bg-white group-hover:text-[#09090b]'
                            : 'border-[#d4d4d8] bg-transparent text-[#09090b] group-hover:border-[#09090b] group-hover:bg-[#09090b] group-hover:text-white'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="h-4 w-4 stroke-[2.4]" />
                      ) : (
                        <Plus className="h-4 w-4 stroke-[1.75]" />
                      )}
                    </span>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </section>

        {/* Майстри */}
        <section
          id="masters"
          data-fade-up
          className="border-t border-[#d4d4d8] bg-[#f4f4f5]"
        >
          <div className="mx-auto max-w-[1360px] px-4 py-14 sm:px-10 sm:py-24">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Команда
                </p>
                <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.9rem,8.5vw,2.4rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#09090b] sm:text-[clamp(2.1rem,4.2vw,3.5rem)]">
                  <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                    <span data-mask-reveal className="block will-change-transform">
                      Майстри
                    </span>
                  </span>
                </h2>
              </div>
              <p className="max-w-[36ch] text-sm leading-relaxed text-[#52525b]">
                Троє майстрів, яким не треба довго пояснювати, що ти хочеш.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-9 sm:mt-10 md:grid-cols-3 md:gap-6 lg:gap-8">
              {MASTERS.map((master, index) => {
                const portraitUrl = MASTER_PORTRAITS[master.id];
                const isFailed = failedMasterImgs[master.id] || !portraitUrl;
                const isAutoActive = activeMasterIndex === index;

                return (
                  <article
                    key={master.id}
                    data-master-card
                    data-active={isAutoActive ? 'true' : 'false'}
                    className="group flex flex-col"
                  >
                    <div
                      className={`relative overflow-hidden rounded-sm border bg-[#e4e4e7] aspect-[3/4] transition-[border-color,box-shadow] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:border-[#09090b] ${
                        isAutoActive
                          ? 'border-[#09090b] shadow-[0_14px_34px_rgba(9,9,11,0.14)]'
                          : 'border-[#d4d4d8]'
                      }`}
                    >
                      {!isFailed ? (
                        <img
                          src={portraitUrl}
                          alt={`${master.name} — ${master.role.toLowerCase()} барбершопу ФРЕЙМ ШОП`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedMasterImgs((prev) => ({
                              ...prev,
                              [master.id]: true,
                            }))
                          }
                          className={`h-full w-full object-cover object-top transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                            isAutoActive ? 'scale-[1.03]' : ''
                          }`}
                        />
                      ) : (
                        <div className="flex h-full w-full items-end justify-between p-6">
                          <span className="font-[var(--font-display)] text-5xl font-medium tracking-[-0.04em] text-[#09090b]">
                            {master.initials}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-1 flex-col">
                      <h3 className="font-[var(--font-display)] text-xl font-semibold tracking-[-0.02em] text-[#09090b]">
                        {master.name}
                      </h3>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                        {master.specialty} · {master.experienceYears} років
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[#52525b]">
                        {master.bio}
                      </p>

                      <div className="mt-auto pt-5 sm:pt-6">
                        <button
                          type="button"
                          onClick={() =>
                            openBookingDrawer({ masterId: master.id, mode: 'book' })
                          }
                          className={`group/btn flex min-h-[48px] w-full items-center justify-between border-t pt-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#09090b] transition-colors duration-700 hover:border-[#09090b] group-hover:border-[#09090b] cursor-pointer sm:pt-4 ${
                            isAutoActive ? 'border-[#09090b]' : 'border-[#d4d4d8]'
                          }`}
                        >
                          <span>Записатися до майстра</span>
                          <ArrowRight
                            className={`h-4 w-4 shrink-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/btn:translate-x-1 group-hover:translate-x-1 ${
                              isAutoActive ? 'translate-x-1' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Відгуки — строга журнальна сітка з лініями */}
        <section
          id="reviews"
          data-fade-up
          className="border-t border-[#d4d4d8] bg-white"
        >
          <div className="mx-auto max-w-[1360px] px-4 py-14 sm:px-10 sm:py-24">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Оцінки
                </p>
                <h2 className="mt-2 font-[var(--font-display)] text-[clamp(1.85rem,8vw,2.2rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#09090b] sm:text-[clamp(2rem,3.6vw,3rem)]">
                  <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                    <span data-mask-reveal className="block will-change-transform">
                      Відгуки
                    </span>
                  </span>
                </h2>
              </div>
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#09090b] tabular">
                <span>4.9</span>
                <Star className="h-3.5 w-3.5 fill-[#09090b] text-[#09090b]" />
                <span className="text-xs font-medium uppercase tracking-[0.1em] text-zinc-500">
                  Google Maps
                </span>
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 border-y border-[#d4d4d8] divide-y divide-[#d4d4d8] sm:mt-10 md:grid-cols-3 md:divide-x md:divide-y-0">
              {REVIEWS.map((review) => (
                <figure
                  key={review.id}
                  className="flex flex-col justify-between py-6 md:px-8 md:py-8 md:first:pl-0 md:last:pr-0"
                >
                  <blockquote className="text-[15px] leading-relaxed text-[#09090b]">
                    «{review.text}»
                  </blockquote>
                  <figcaption className="mt-6 break-words text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 sm:mt-8">
                    <span className="text-[#09090b] whitespace-nowrap">{review.author}</span>
                    <span aria-hidden="true"> / </span>
                    <span>{review.service}</span>
                    <span aria-hidden="true"> / </span>
                    <span className="whitespace-nowrap">{review.date}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Темна секція контактів та запису */}
        <section
          id="contacts"
          data-fade-up
          className="relative overflow-hidden border-t border-[#26262a] bg-[#0b0b0c] py-14 text-white sm:py-28"
        >
          <div
            aria-hidden="true"
            className="kant-grid-dark pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_40%,#000_35%,transparent_100%)]"
          />

          <div className="relative mx-auto max-w-[1360px] px-4 sm:px-10">
            <div className="flex flex-col items-start justify-between gap-7 pb-12 sm:gap-8 sm:pb-20 lg:flex-row lg:items-end">
              <h2 className="font-[var(--font-display)] text-[clamp(2rem,9.2vw,2.6rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-white sm:text-[clamp(2.4rem,5.4vw,4.75rem)] sm:leading-[1.02]">
                <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                  <span data-mask-reveal className="block will-change-transform">
                    Записуйся
                  </span>
                </span>
                <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                  <span data-mask-reveal className="block will-change-transform text-zinc-400">
                    на стрижку.
                  </span>
                </span>
              </h2>

              <MagneticButton
                shimmerTone="dark"
                onClick={() => openBookingDrawer({ mode: 'book' })}
                className="inline-flex min-h-[50px] items-center justify-center rounded-sm bg-white px-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#09090b] transition-colors duration-200 hover:bg-zinc-200 cursor-pointer whitespace-nowrap shrink-0 sm:min-h-[54px] sm:px-9 sm:text-[13px]"
              >
                Записатися
              </MagneticButton>
            </div>

            <div className="grid grid-cols-1 gap-10 border-t border-[#27272a] pt-10 sm:grid-cols-3 sm:gap-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Адреса</p>
                <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-white">
                  {STUDIO_INFO.address}
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {STUDIO_INFO.city}, центр
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Графік щодня</p>
                <p className="mt-2 font-[var(--font-display)] text-lg font-medium text-white tabular">
                  10:00 – 21:00
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  Без вихідних
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Звʼязок</p>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="mt-1 flex min-h-[44px] items-center font-[var(--font-display)] text-lg font-medium text-white tabular whitespace-nowrap transition-colors hover:text-zinc-300 cursor-pointer sm:mt-2 sm:min-h-0 sm:block"
                >
                  {STUDIO_INFO.phone}
                </button>
                <div className="mt-1 flex items-center gap-5 text-xs font-semibold uppercase tracking-[0.1em] text-zinc-400 sm:mt-2">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center transition-colors hover:text-white sm:min-h-0"
                  >
                    Instagram
                  </a>
                  <a
                    href="https://t.me"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center transition-colors hover:text-white sm:min-h-0"
                  >
                    Telegram
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Мінімалістичний темний футер */}
      <footer
        className={`border-t border-[#1e1e22] bg-[#09090b] pt-8 transition-[padding] duration-300 ${
          selectedSummary.count > 0 && !drawerOpen
            ? 'pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] sm:pb-28'
            : 'pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:pb-8'
        }`}
      >
        <div className="mx-auto flex max-w-[1360px] flex-col justify-between gap-3 px-4 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500 sm:flex-row sm:items-center sm:px-10">
          <p>© {STUDIO_INFO.brand}</p>
          <p>{STUDIO_INFO.city}, {STUDIO_INFO.address}</p>
        </div>
      </footer>

      {/* Плаваюча нижня панель */}
      <div
        aria-live="polite"
        data-testid="selected-services-bar"
        className={`fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-3 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:bottom-6 sm:px-6 ${
          selectedSummary.count > 0 && !drawerOpen
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-8 opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex w-full max-w-[680px] items-center justify-between gap-2 rounded-sm border border-white/15 bg-[#09090b]/96 py-1.5 pr-1.5 pl-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.38)] backdrop-blur-md sm:gap-6 sm:py-2.5 sm:pr-2.5 sm:pl-6">
          <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-3 text-xs sm:text-sm">
            <span className="truncate font-semibold sm:font-medium text-white">
              {selectedSummary.services[0]?.name}
            </span>
            <span aria-hidden="true" className="hidden text-zinc-500 sm:inline">
              /
            </span>
            <span className="hidden text-zinc-400 tabular whitespace-nowrap sm:inline">
              {formatDuration(selectedSummary.totalDurationMin)}
            </span>
            <span aria-hidden="true" className="hidden text-zinc-500 sm:inline">
              /
            </span>
            <span className="font-[var(--font-display)] text-[11px] sm:text-sm font-medium sm:font-semibold text-zinc-300 sm:text-white tabular whitespace-nowrap">
              {formatPriceUah(selectedSummary.totalPriceUah)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <button
              type="button"
              aria-label="Очистити вибір"
              onClick={clearSelectedServices}
              className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-zinc-400 transition-colors hover:bg-white/10 hover:text-white sm:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={clearSelectedServices}
              className="hidden min-h-[38px] px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:text-white sm:inline-flex sm:items-center cursor-pointer whitespace-nowrap"
            >
              Очистити
            </button>
            <button
              type="button"
              onClick={() => openBookingDrawer({ mode: 'book' })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#09090b] transition-colors duration-200 hover:bg-zinc-200 sm:min-h-[42px] sm:px-6 sm:text-xs cursor-pointer whitespace-nowrap"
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
