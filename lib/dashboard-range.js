import { BUSINESS_TIME_ZONE, businessDateString, businessDateToInstant, getBusinessPeriods } from "@/lib/business-time";

/**
 * The time window a dashboard shows. It lives in the URL (?range=week, or
 * ?range=custom&from=2026-12-01&to=2026-12-10), so a view can be shared or
 * bookmarked, and defaults to the current month. Every bound is a real
 * instant in Kuwait business time; `to` is exclusive (or "now" while the
 * window includes today).
 */
export const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom" },
];

export const DEFAULT_RANGE = "month";
const MAX_CUSTOM_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Weeks start on Sunday (Kuwait's working week runs Sunday to Thursday). */
function weekdayIndex(date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, weekday: "short" }).format(date);
  return WEEKDAYS.indexOf(name);
}

const isDateString = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Local midnight of a business date, even when that date is today. */
function startOfBusinessDay(dateString, p) {
  return dateString === businessDateString(p.now) ? p.todayStart : businessDateToInstant(dateString, p.now);
}

function nextDateString(dateString) {
  return new Date(Date.parse(`${dateString}T12:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
}

/** Display text for a date like "1 Dec 2026". */
function shortDate(date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TIME_ZONE, day: "numeric", month: "short", year: "numeric" }).format(date);
}

/**
 * Resolve `searchParams` (an object, possibly with array values) into a range:
 *   { key, from, to, prevFrom, prevTo, label, versus, days, chartDays, endDayStart, custom }
 * `prev*` is the comparison window, `versus` how to word it ("same period last month").
 */
export function resolveRange(searchParams = {}, now = new Date()) {
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  const p = getBusinessPeriods(now);
  let key = RANGE_OPTIONS.some((o) => o.key === first(searchParams.range)) ? first(searchParams.range) : DEFAULT_RANGE;

  let from = p.monthStart;
  let to = p.now;
  let prevFrom = p.prevMonthStart;
  let prevTo = p.prevMonthToDateEnd;
  let versus = "same period last month";
  let label = "This month";

  if (key === "today") {
    from = p.todayStart;
    prevFrom = p.yesterdayStart;
    prevTo = p.yesterdaySameTime;
    versus = "same time yesterday";
    label = "Today";
  } else if (key === "week") {
    from = new Date(p.todayStart.getTime() - weekdayIndex(now) * DAY_MS);
    prevFrom = new Date(from.getTime() - 7 * DAY_MS);
    prevTo = new Date(Math.min(prevFrom.getTime() + (now.getTime() - from.getTime()), from.getTime()));
    versus = "same point last week";
    label = "This week";
  } else if (key === "custom") {
    const f = first(searchParams.from);
    const t = first(searchParams.to);
    const today = businessDateString(now);
    if (isDateString(f) && isDateString(t) && f <= t && f <= today) {
      const lastDay = t > today ? today : t;
      from = startOfBusinessDay(f, p);
      to = lastDay === today ? now : startOfBusinessDay(nextDateString(lastDay), p);
      if ((to - from) / DAY_MS > MAX_CUSTOM_DAYS) {
        from = new Date(to.getTime() - MAX_CUSTOM_DAYS * DAY_MS);
      }
      const length = to.getTime() - from.getTime();
      prevFrom = new Date(from.getTime() - length);
      prevTo = from;
      versus = "the period before";
      label = f === lastDay ? shortDate(from) : `${shortDate(from)} – ${shortDate(new Date(to.getTime() - 1))}`;
    } else {
      key = DEFAULT_RANGE; // bad or missing dates: fall back to the month
    }
  }

  const days = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / DAY_MS));
  const endDayStart = startOfBusinessDay(businessDateString(new Date(to.getTime() - 1)), p);

  return {
    key,
    from,
    to,
    prevFrom,
    prevTo,
    label,
    versus,
    days,
    // Daily charts show at least a week of context and at most a month.
    chartDays: Math.min(31, Math.max(7, days)),
    endDayStart,
    fromDate: businessDateString(new Date(from.getTime() + 1)),
    toDate: businessDateString(new Date(to.getTime() - 1)),
    today: businessDateString(now),
  };
}

/** The same range with the key unchanged and dates flattened, safe to pass to client components. */
export function rangeForClient(range) {
  return { key: range.key, label: range.label, fromDate: range.fromDate, toDate: range.toDate, today: range.today };
}
