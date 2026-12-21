'use client'

import { DashboardShell } from '@/components/layout'
import { ClipboardList, Contact, LayoutDashboard } from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard/sales', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Customers', href: '/dashboard/sales/customers', icon: Contact, group: 'Workspace' },
  { name: 'Orders', href: '/dashboard/sales/orders', icon: ClipboardList, group: 'Workspace' },
]

export default function SalesLayout({ children }) {
  return (
    <DashboardShell navigation={navigation} userRole="sales">
      {children}
    </DashboardShell>
  )
}
