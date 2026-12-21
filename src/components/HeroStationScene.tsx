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
      className="relative h-[clamp(260px,32vw,380px)] w-full overflow-hidden"
    >
      {!heroImgFailed ? (
        <img
          src={heroImage}
          alt="Майстри барбершопу ФРЕЙМ ШОП за роботою"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgFailed(true)}
          className="h-full w-full object-cover object-[center_42%]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#ebebeb] text-sm tracking-[0.08em] text-[#575757]">
          ФРЕЙМ ШОП · {STUDIO_INFO.address}
        </div>
      )}
    </div>
  );
}
