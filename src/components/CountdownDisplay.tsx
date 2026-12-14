import { useEffect, useState } from 'react';
import { calculateCountdown, padTwo } from '../utils/countdown';

interface CountdownDisplayProps {
  targetDate: string;
}

export function CountdownDisplay({ targetDate }: CountdownDisplayProps) {
  const [countdown, setCountdown] = useState(() => calculateCountdown(targetDate));

  useEffect(() => {
    setCountdown(calculateCountdown(targetDate));
    const timer = window.setInterval(() => {
      setCountdown(calculateCountdown(targetDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate]);

  if (countdown.isInvalid) {
    return null;
  }

  if (countdown.isStarted) {
    return (
      <div className="luxury-glass inline-flex items-center gap-3 rounded-xl px-6 py-4 text-sm font-medium text-[#FFD700]">
        <span>Баярын цэнгүүн эхэллээ — Танд шинэ жилийн мэнд хүргэе</span>
      </div>
    );
  }

  const units = [
    { label: 'Өдөр', value: padTwo(countdown.days) },
    { label: 'Цаг', value: padTwo(countdown.hours) },
    { label: 'Минут', value: padTwo(countdown.minutes) },
    { label: 'Секунд', value: padTwo(countdown.seconds) },
  ];

  return (
    <div
      data-testid="countdown-timer"
      className="grid grid-cols-4 gap-2.5 sm:gap-4"
      aria-label="Арга хэмжээ эхлэх хүртэлх хугацаа"
    >
      {units.map((unit) => (
        <div
          key={unit.label}
          className="luxury-glass uiverse-shimmer-surface flex flex-col items-center justify-center rounded-xl px-3 py-3.5 sm:px-6 sm:py-4"
        >
          <span className="font-mono-tabular text-2xl font-semibold tracking-tight text-[#FFD700] sm:text-4xl">
            {unit.value}
          </span>
          <span className="mt-1 text-[11px] font-medium text-white/70 sm:text-xs">
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  );
}
