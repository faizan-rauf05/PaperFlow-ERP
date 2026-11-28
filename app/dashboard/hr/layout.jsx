'use client'

import { DashboardShell } from '@/components/layout'
import { LayoutDashboard, Users, Wallet } from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard/hr', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Employees', href: '/dashboard/hr/employees', icon: Users, group: 'People' },
  { name: 'Payroll', href: '/dashboard/hr/payroll', icon: Wallet, group: 'People' },
]

export default function HrLayout({ children }) {
  return (
    <DashboardShell navigation={navigation} userRole="hr" userName="HR User">
      {children}
    </DashboardShell>
  )
}
