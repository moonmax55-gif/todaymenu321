import { useState } from 'react';
import { Utensils } from 'lucide-react';

export type IllustrationKind = 'mascot' | 'tray' | 'rest';

const ILLUSTRATION_MAP: Record<
  IllustrationKind,
  { src: string; alt: string; fallbackTitle: string }
> = {
  mascot: {
    src: '/src/assets/images/cute_mint_chef_mascot_1795759549698.jpg',
    alt: '민트색 앞치마를 두른 귀여운 곰돌이 급식 셰프 일러스트',
    fallbackTitle: '맛있는 학교 급식',
  },
  tray: {
    src: '/src/assets/images/cute_school_lunch_tray_1795759549463.jpg',
    alt: '따뜻한 밥과 국, 반찬이 담긴 귀여운 학교 급식 식판 일러스트',
    fallbackTitle: '오늘의 식판',
  },
  rest: {
    src: '/src/assets/images/cute_rest_day_bear_1795759550174.jpg',
    alt: '따뜻한 차를 마시며 쉬고 있는 귀여운 곰돌이 일러스트',
    fallbackTitle: '급식 쉬는 날',
  },
};

interface CuteIllustrationProps {
  kind: IllustrationKind;
  className?: string;
}

export function CuteIllustration({ kind, className = '' }: CuteIllustrationProps) {
  const [hasError, setHasError] = useState(false);
  const asset = ILLUSTRATION_MAP[kind];

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#D8F5EA] to-[#BCECD9] text-[#0D4A3A] p-6 text-center ${className}`}
        role="img"
        aria-label={asset.alt}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#0D9488]">
          <Utensils className="h-6 w-6" aria-hidden="true" />
        </div>
        <span className="text-sm font-semibold">{asset.fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={asset.src}
      alt={asset.alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`block object-cover select-none ${className}`}
    />
  );
}
