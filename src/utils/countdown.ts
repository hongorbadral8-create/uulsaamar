export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isStarted: boolean;
  isInvalid: boolean;
}

export function calculateCountdown(targetDateIso: string, nowMs: number = Date.now()): CountdownBreakdown {
  const targetMs = new Date(targetDateIso).getTime();
  if (Number.isNaN(targetMs)) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isStarted: false,
      isInvalid: true,
    };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isStarted: true,
      isInvalid: false,
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isStarted: false,
    isInvalid: false,
  };
}

export function padTwo(num: number): string {
  return String(Math.max(0, Math.floor(num))).padStart(2, '0');
}

const MONGOLIAN_MONTHS = [
  '1-р сарын',
  '2-р сарын',
  '3-р сарын',
  '4-р сарын',
  '5-р сарын',
  '6-р сарын',
  '7-р сарын',
  '8-р сарын',
  '9-р сарын',
  '10-р сарын',
  '11-р сарын',
  '12-р сарын',
];

export function formatMongolianEventDate(targetDateIso: string): string {
  const date = new Date(targetDateIso);
  if (Number.isNaN(date.getTime())) {
    return targetDateIso;
  }
  const year = date.getFullYear();
  const month = MONGOLIAN_MONTHS[date.getMonth()];
  const day = date.getDate();
  const hours = padTwo(date.getHours());
  const minutes = padTwo(date.getMinutes());
  return `${year} оны ${month} ${day}-ны ${hours}:${minutes}`;
}
