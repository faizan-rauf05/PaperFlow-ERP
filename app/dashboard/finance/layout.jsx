'use client'

import { DashboardShell } from '@/components/layout'
import { LayoutDashboard, Receipt, Truck } from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard/finance', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Invoices', href: '/dashboard/finance/invoices', icon: Receipt, group: 'Billing' },
  { name: 'Deliveries', href: '/dashboard/finance/deliveries', icon: Truck, group: 'Billing' },
]

export default function FinanceLayout({ children }) {
  return (
    <DashboardShell navigation={navigation} userRole="finance">
      {children}
    </DashboardShell>
  )
}
