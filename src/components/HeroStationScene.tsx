'use client';

import { useState } from 'react';
import { STUDIO_INFO } from '@/src/lib/mock-data';

interface HeroStationSceneProps {
  heroImage: string;
}

export default function HeroStationScene({ heroImage }: HeroStationSceneProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div
      data-hero-media
      className="relative mt-8 overflow-hidden rounded-sm aspect-[16/9] sm:mt-12"
    >
      {!heroImgFailed ? (
        <img
          src={heroImage}
          alt="Майстри барбершопу ФРЕЙМ ШОП за роботою"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#eae8e3] text-sm tracking-[0.14em] text-[#5a5854]">
          ФРЕЙМ ШОП · {STUDIO_INFO.address}
        </div>
      )}
    </div>
  );
}
