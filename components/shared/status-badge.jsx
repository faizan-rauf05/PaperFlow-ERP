import { Badge } from '@/components/ui/badge'
import { toneClass } from '@/lib/status-tones'
import { ORDER_PRIORITY_META, STAGE_STATUS_META, orderStatusMeta, orderStatusMetaFor } from '@/lib/order-status'
import { cn } from '@/lib/utils'

/** A status pill in one of the shared tones (lib/status-tones.js). */
export function StatusBadge({ tone = 'neutral', className, children }) {
  return (
    <Badge variant="outline" className={cn(toneClass(tone), className)}>
      {children}
    </Badge>
  )
}

/**
 * A production order's status, with its proper label and colour. Pass the
 * `order` (with its approvals and quotes) so a rejection by the customer reads
 * "Customer Rejected"; `status` alone is for when there is no order.
 */
export function OrderStatusBadge({ order, status, className }) {
  const meta = order ? orderStatusMetaFor(order) : orderStatusMeta(status)
  return (
    <StatusBadge tone={meta.tone} className={className}>
      {meta.label}
    </StatusBadge>
  )
}

/** An order's priority, shown only when it matters (High, Urgent). */
export function PriorityBadge({ priority, className }) {
  const meta = ORDER_PRIORITY_META[priority]
  if (!meta || meta.tone === 'neutral') return null
  return (
    <StatusBadge tone={meta.tone} className={className}>
      {meta.label}
    </StatusBadge>
  )
}

/** A production stage's status (Pending, Ready, In Progress, Completed). */
export function StageStatusBadge({ status, className }) {
  const meta = STAGE_STATUS_META[status] ?? STAGE_STATUS_META.PENDING
  return (
    <StatusBadge tone={meta.tone} className={className}>
      {meta.label}
    </StatusBadge>
  )
}
