'use client'

import { DashboardShell } from '@/components/layout'
import {
  LayoutDashboard,
  ClipboardList,
  Warehouse,
  Truck,
  Receipt,
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard/manager', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Inventory', href: '/dashboard/manager/inventory', icon: Warehouse, group: 'Operations' },
  { name: 'Deliveries', href: '/dashboard/manager/deliveries', icon: Truck, group: 'Operations' },
  { name: 'Invoices', href: '/dashboard/manager/invoices', icon: Receipt, group: 'Business' },
]

export default function ManagerLayout({ children }) {
  return (
    <DashboardShell 
      navigation={navigation} 
      userRole="manager"
      userName="Sarah Johnson"
    >
      {children}
    </DashboardShell>
  )
}
