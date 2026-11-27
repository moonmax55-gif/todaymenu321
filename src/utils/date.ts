const KOREAN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function getKstTodayYmd(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()).replace(/-/g, '');
}

export function ymdToDate(ymd: string): Date {
  const year = Number.parseInt(ymd.slice(0, 4), 10);
  const month = Number.parseInt(ymd.slice(4, 6), 10) - 1;
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  return new Date(Date.UTC(year, month, day));
}

export function dateToYmd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function addDaysYmd(ymd: string, delta: number): string {
  const d = ymdToDate(ymd);
  d.setUTCDate(d.getUTCDate() + delta);
  return dateToYmd(d);
}

export function getTomorrowYmd(): string {
  return addDaysYmd(getKstTodayYmd(), 1);
}

export function getWeekdayIndex(ymd: string): number {
  return ymdToDate(ymd).getUTCDay();
}

export function getKoreanWeekday(ymd: string): string {
  return KOREAN_WEEKDAYS[getWeekdayIndex(ymd)];
}

export function formatKoreanDate(ymd: string): string {
  const year = Number.parseInt(ymd.slice(0, 4), 10);
  const month = Number.parseInt(ymd.slice(4, 6), 10);
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  const weekday = getKoreanWeekday(ymd);
  return `${year}년 ${month}월 ${day}일 (${weekday})`;
}

export function formatShortDate(ymd: string): string {
  const month = Number.parseInt(ymd.slice(4, 6), 10);
  const day = Number.parseInt(ymd.slice(6, 8), 10);
  const weekday = getKoreanWeekday(ymd);
  return `${month}/${day} (${weekday})`;
}

export function getRelativeBadgeText(ymd: string, todayYmd: string, tomorrowYmd: string): string {
  if (ymd === tomorrowYmd) return '내일의 급식';
  if (ymd === todayYmd) return '오늘의 급식';
  const afterTomorrow = addDaysYmd(tomorrowYmd, 1);
  if (ymd === afterTomorrow) return '모레의 급식';
  return `${formatShortDate(ymd)} 급식`;
}

export function getSchoolWeekDays(anchorYmd: string): string[] {
  const dayIdx = getWeekdayIndex(anchorYmd); // 0=Sun .. 6=Sat
  // If Saturday (6) or Sunday (0), show the upcoming Monday-Friday school week
  let mondayOffset: number;
  if (dayIdx === 6) {
    mondayOffset = 2;
  } else if (dayIdx === 0) {
    mondayOffset = 1;
  } else {
    mondayOffset = 1 - dayIdx;
  }
  const monday = addDaysYmd(anchorYmd, mondayOffset);
  return [0, 1, 2, 3, 4].map((offset) => addDaysYmd(monday, offset));
}
