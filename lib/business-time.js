/**
 * The factory's business calendar. "Today", "this month" and greetings
 * follow Kuwait time, whatever time zone the server or browser runs in
 * (quote PDFs already date documents in Kuwait time).
 */
export const BUSINESS_TIME_ZONE = "Asia/Kuwait";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar parts of `date` as seen in the business time zone. */
function zonedParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  // "GMT+03:00" (or "GMT" at UTC) → minutes east of UTC.
  const offset = /GMT([+-])(\d{2}):(\d{2})/.exec(get("timeZoneName") || "");
  const offsetMin = offset ? (offset[1] === "-" ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0;
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    offsetMin,
  };
}

/** The instant of local midnight on the given business-calendar date. */
function zonedMidnight(year, month, day, offsetMin) {
  return new Date(Date.UTC(year, month - 1, day) - offsetMin * 60 * 1000);
}

/**
 * Period boundaries for dashboards, all as Date instants:
 * today, the same time yesterday, this month and the same span of last month.
 */
export function getBusinessPeriods(now = new Date()) {
  const { year, month, day, hour, offsetMin } = zonedParts(now);
  const todayStart = zonedMidnight(year, month, day, offsetMin);
  const elapsedToday = now.getTime() - todayStart.getTime();
  const yesterdayStart = new Date(todayStart.getTime() - DAY_MS);

  const monthStart = zonedMidnight(year, month, 1, offsetMin);
  const prevMonthStart = zonedMidnight(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1, 1, offsetMin);
  // Month-to-date vs the same number of days into last month, capped at
  // last month's end (e.g. 31 Mar compares with all of February).
  const prevMonthToDateEnd = new Date(
    Math.min(prevMonthStart.getTime() + (now.getTime() - monthStart.getTime()), monthStart.getTime()),
  );

  return {
    now,
    hour,
    todayStart,
    yesterdayStart,
    yesterdaySameTime: new Date(yesterdayStart.getTime() + elapsedToday),
    monthStart,
    prevMonthStart,
    prevMonthToDateEnd,
    addDays: (date, days) => new Date(date.getTime() + days * DAY_MS),
  };
}

/** Today's business date as "YYYY-MM-DD" (for date inputs and limits). */
export function businessDateString(date = new Date()) {
  const { year, month, day } = zonedParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * The instant a "YYYY-MM-DD" business date refers to: `now` when it's today
 * (keeps the real time), otherwise that day's local midnight.
 */
export function businessDateToInstant(dateString, now = new Date()) {
  if (dateString === businessDateString(now)) return now;
  const [year, month, day] = dateString.split("-").map(Number);
  const { offsetMin } = zonedParts(new Date(Date.UTC(year, month - 1, day, 12)));
  return zonedMidnight(year, month, day, offsetMin);
}

/** "Good morning" / "Good afternoon" / "Good evening" for an hour 0–23. */
export function greetingForHour(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** e.g. "Friday, 13 November" in business time. */
export function formatBusinessDate(date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

/** e.g. "14:05" in business time. */
export function formatBusinessTime(date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** e.g. "2 Oct" (current year) or "2 Oct 2025", in business time. */
export function formatBusinessShortDate(date, now = new Date()) {
  const sameYear = zonedParts(date).year === zonedParts(now).year;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}
