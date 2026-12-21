'use client'

import { DashboardShell } from '@/components/layout'
import { Building2, Contact, FileText, LayoutDashboard, Package, Receipt, Truck, Warehouse } from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard/finance', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Invoices', href: '/dashboard/finance/invoices', icon: Receipt, group: 'Sales' },
  { name: 'Deliveries', href: '/dashboard/finance/deliveries', icon: Truck, group: 'Sales' },
  { name: 'Customers', href: '/dashboard/finance/customers', icon: Contact, group: 'Sales' },
  { name: 'Suppliers', href: '/dashboard/finance/suppliers', icon: Building2, group: 'Purchases' },
  { name: 'Supplier Bills', href: '/dashboard/finance/supplier-bills', icon: FileText, group: 'Purchases' },
  { name: 'Inventory', href: '/dashboard/finance/inventory', icon: Warehouse, group: 'Stock' },
  { name: 'Materials', href: '/dashboard/finance/materials', icon: Package, group: 'Stock' },
]

export default function FinanceLayout({ children }) {
  return (
    <DashboardShell navigation={navigation} userRole="finance">
      {children}
    </DashboardShell>
  )
}
