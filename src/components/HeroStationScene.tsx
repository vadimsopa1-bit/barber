'use client';

import { useState } from 'react';
import { STUDIO_INFO } from '@/src/lib/mock-data';

interface HeroStationSceneProps {
  heroImage: string;
}

interface StationScene {
  id: string;
  chairNumber: string;
  activeImage: string;
  alt: string;
  dotLeft: string;
  dotTop: string;
  zoneLeft: string;
  zoneWidth: string;
  maskGradient: string;
}

const STATION_SCENES: StationScene[] = [
  {
    id: 'chair-01',
    chairNumber: '01',
    activeImage: '/src/assets/images/kant_station_one_cut_1797790049376.jpg',
    alt: 'Майстер стриже клієнта на першому кріслі',
    dotLeft: '20.5%',
    dotTop: '57%',
    zoneLeft: '0%',
    zoneWidth: '35%',
    maskGradient:
      'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 29%, rgba(0,0,0,0) 38%)',
  },
  {
    id: 'chair-02',
    chairNumber: '02',
    activeImage: '/src/assets/images/kant_station_two_cut_1797790050901.jpg',
    alt: 'Майстер стриже клієнта на другому кріслі',
    dotLeft: '49.5%',
    dotTop: '57%',
    zoneLeft: '35%',
    zoneWidth: '30%',
    maskGradient:
      'linear-gradient(to right, rgba(0,0,0,0) 30%, rgba(0,0,0,1) 39%, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 69%)',
  },
  {
    id: 'chair-03',
    chairNumber: '03',
    activeImage: '/src/assets/images/kant_station_three_cut_1797790051266.jpg',
    alt: 'Майстер стриже клієнта на третьому кріслі',
    dotLeft: '75.5%',
    dotTop: '57%',
    zoneLeft: '65%',
    zoneWidth: '35%',
    maskGradient:
      'linear-gradient(to right, rgba(0,0,0,0) 61%, rgba(0,0,0,1) 70%, rgba(0,0,0,1) 100%)',
  },
];

export default function HeroStationScene({ heroImage }: HeroStationSceneProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <div
      data-hero-media
      onMouseLeave={() => setActiveId(null)}
      className="relative mt-8 overflow-hidden rounded-sm border border-[#18181b]/20 bg-[#18181b] aspect-[16/9] sm:mt-14"
    >
      {/* Спільний контейнер для синхронного паралаксу порожнього залу й сцен стрижки */}
      <div
        data-hero-photo
        className="relative h-full w-full will-change-transform"
      >
        {!heroImgFailed ? (
          <img
            src={heroImage}
            alt="Мінімалістичний зал барбершопу КАНТ: великі квадратні дзеркала, жива зелень та сталеве обладнання"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#e4e4e7] text-sm tracking-[0.14em] text-zinc-600">
            КАНТ · {STUDIO_INFO.address}
          </div>
        )}

        {/* Суто декоративна плавна поява та зникнення людей на 3 кріслах (лише для desktop із курсором) */}
        {STATION_SCENES.map((scene) => {
          const isActive = activeId === scene.id;

          return (
            <div
              key={scene.id}
              data-station-layer={scene.chairNumber}
              data-active={isActive ? 'true' : 'false'}
              style={{
                WebkitMaskImage: scene.maskGradient,
                maskImage: scene.maskGradient,
              }}
              className={`pointer-events-none absolute inset-0 hidden transition-opacity duration-500 ease-in-out will-change-[opacity] [@media(hover:hover)_and_(pointer:fine)]:block ${
                isActive ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <img
                src={scene.activeImage}
                alt={scene.alt}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
          );
        })}
      </div>

      {/* Невидимі декоративні зони наведення на 3 крісла (вимкнено на тач-пристроях) */}
      {STATION_SCENES.map((scene) => (
        <div
          key={`zone-${scene.id}`}
          aria-hidden="true"
          data-station-zone={scene.chairNumber}
          onMouseEnter={() => {
            if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
              setActiveId(scene.id);
            }
          }}
          style={{
            left: scene.zoneLeft,
            width: scene.zoneWidth,
          }}
          className="absolute inset-y-0 z-10 hidden [@media(hover:hover)_and_(pointer:fine)]:block"
        />
      ))}

      {/* Тонкі індикатори крісел — ховаються при появі людей */}
      {STATION_SCENES.map((scene) => {
        const isActive = activeId === scene.id;

        return (
          <div
            key={`dot-${scene.id}`}
            aria-hidden="true"
            style={{ left: scene.dotLeft, top: scene.dotTop }}
            className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 ${
              isActive ? 'opacity-0' : activeId ? 'opacity-40' : 'opacity-100'
            }`}
          >
            <span className="relative flex h-7 w-7 items-center justify-center sm:h-9 sm:w-9">
              <span className="kant-station-pulse absolute inset-0 rounded-sm border border-white/55 bg-white/15" />
              <span className="relative flex h-6 w-6 items-center justify-center rounded-sm border border-white/80 bg-[#09090b]/78 text-[9px] font-semibold tracking-[0.06em] text-white tabular backdrop-blur-md sm:h-8 sm:w-8 sm:text-[11px] sm:tracking-[0.08em]">
                {scene.chairNumber}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
