import { useState } from 'react';

export const UULS_LOGO_SRC = '/assets/aistudio/___________25637ad9.png';
export const SHARNARST_LOGO_SRC = '/assets/aistudio/sharnarst_6d42f0e1.webp';

interface LogoMedallionProps {
  company: 'uuls' | 'sharnarst';
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-12 w-12 p-1.5',
  md: 'h-20 w-20 sm:h-24 sm:w-24 p-2.5',
  lg: 'h-24 w-24 sm:h-32 sm:w-32 p-3',
};

export function CompanyLogoMedallion({ company, size = 'md' }: LogoMedallionProps) {
  const [imgError, setImgError] = useState(false);
  const isUuls = company === 'uuls';
  const src = isUuls ? UULS_LOGO_SRC : SHARNARST_LOGO_SRC;
  const label = isUuls ? 'Уулс Заамар' : 'Шар Нарст ХХК';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full border ${
        isUuls
          ? 'border-[#F47900]/50 bg-[#060A08]/95 shadow-[0_0_28px_-8px_rgba(244,121,0,0.45)]'
          : 'border-[#FFD700]/45 bg-[#000000] shadow-[0_0_28px_-8px_rgba(255,215,0,0.35)]'
      } ${SIZE_CLASSES[size]}`}
    >
      {!imgError ? (
        <img
          src={src}
          alt={label}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full rounded-full object-contain"
        />
      ) : (
        <span className="font-display text-center text-xs font-semibold text-[#FFD700]">
          {label}
        </span>
      )}
    </div>
  );
}

export function MountainHorizonBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-0 overflow-hidden opacity-45"
    >
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="h-44 w-full sm:h-64"
      >
        <defs>
          <linearGradient id="mountainPineBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F3824" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#060A08" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="mountainGoldRim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F47900" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#FFD700" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0F3824" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M0,250 L140,145 L260,210 L420,96 L590,198 L740,78 L910,190 L1080,104 L1240,188 L1360,130 L1440,180 L1440,320 L0,320 Z"
          fill="url(#mountainPineBack)"
        />
        <path
          d="M0,250 L140,145 L260,210 L420,96 L590,198 L740,78 L910,190 L1080,104 L1240,188 L1360,130 L1440,180"
          fill="none"
          stroke="url(#mountainGoldRim)"
          strokeWidth="1.5"
        />
        <path
          d="M0,290 L95,215 L210,270 L340,185 L490,265 L660,175 L820,255 L980,192 L1140,262 L1300,198 L1440,268 L1440,320 L0,320 Z"
          fill="#060A08"
          fillOpacity="0.92"
        />
      </svg>
    </div>
  );
}
