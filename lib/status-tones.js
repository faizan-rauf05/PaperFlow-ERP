/**
 * The colours every status badge in the app uses. A colour means the same thing
 * in every module, so users can read a status at a glance:
 *
 *   neutral   slate   not started, or closed without a result (Draft, Cancelled, Void)
 *   attention amber   waiting on us / needs action (Pending approval, Unpaid)
 *   waiting   violet  waiting on someone outside, e.g. the customer (Quote sent)
 *   ready     sky     approved / cleared for the next step (Approved, Ready for work)
 *   progress  blue    being worked on (In progress, Out for delivery, Partly paid)
 *   success   green   finished well (Completed, Paid, Delivered, Active)
 *   danger    red     something is wrong (Rejected, Overdue, Down)
 *
 * Light mode: pale fill, dark text, soft border. Dark mode: translucent fill,
 * light text, so the badge reads on dark cards without glowing.
 */
export const TONE_CLASSES = {
  neutral:
    "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-300",
  attention:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300",
  waiting:
    "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-300",
  ready: "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300",
  progress:
    "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300",
  success:
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300",
  danger: "border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300",
};

export const toneClass = (tone) => TONE_CLASSES[tone] ?? TONE_CLASSES.neutral;

/** { KEY: { label, tone } } → { KEY: { label, tone, className } } */
export const withToneClasses = (meta) =>
  Object.fromEntries(Object.entries(meta).map(([key, m]) => [key, { ...m, className: toneClass(m.tone) }]));
