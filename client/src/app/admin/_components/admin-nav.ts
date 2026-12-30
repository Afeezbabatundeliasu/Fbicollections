import {
  ChartLine,
  Grid2x2,
  Image as ImageIcon,
  Package,
  Mail,
  Megaphone,
  Percent,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Tag,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/features/admin/api'

/** Sidebar order + labels match Figma A01. `permission` hides items a role can't use. */
export interface AdminNavItem {
  href: string
  label: string
  title: string // mobile header title
  icon: LucideIcon
  permission?: Permission
  badge?: 'orders' | 'reviews'
  tab?: boolean // in the mobile bottom tab bar
}

export const ADMIN_NAV: AdminNavItem[] = [
  { href: '/admin', label: 'Dashboard', title: 'Dashboard', icon: ChartLine, tab: true },
  { href: '/admin/orders', label: 'Orders', title: 'Orders', icon: Package, permission: 'view_orders', badge: 'orders', tab: true },
  { href: '/admin/products', label: 'Products', title: 'Products', icon: Tag, permission: 'manage_products', tab: true },
  { href: '/admin/categories', label: 'Categories', title: 'Categories', icon: Grid2x2, permission: 'manage_products' },
  // Walk-in customer bought something: take it off the website in two taps. A phone tab, for speed.
  { href: '/admin/sold-in-store', label: 'Sold in store', title: 'Sold in store', icon: Store, permission: 'manage_products', tab: true },
  { href: '/admin/inventory', label: 'Inventory', title: 'Inventory', icon: Warehouse, permission: 'manage_products' },
  { href: '/admin/customers', label: 'Customers', title: 'Customers', icon: Users, permission: 'view_customers' },
  { href: '/admin/discounts', label: 'Discounts', title: 'Discounts', icon: Percent, permission: 'manage_discounts' },
  { href: '/admin/content', label: 'Content & banners', title: 'Homepage', icon: ImageIcon, permission: 'edit_content' },
  { href: '/admin/reviews', label: 'Reviews', title: 'Reviews', icon: Star, permission: 'moderate_reviews', badge: 'reviews' },
  { href: '/admin/delivery', label: 'Delivery', title: 'Delivery', icon: Truck, permission: 'manage_settings' },
  { href: '/admin/integrations', label: 'Integrations', title: 'Ad integrations', icon: Megaphone, permission: 'manage_settings' },
  { href: '/admin/email-marketing', label: 'Email marketing', title: 'Email marketing', icon: Mail, permission: 'manage_settings' },
  { href: '/admin/settings', label: 'Settings', title: 'Settings', icon: Settings, permission: 'manage_settings' },
  { href: '/admin/users', label: 'Admin users', title: 'Team', icon: ShieldCheck, permission: 'manage_staff' },
]

export const isActivePath = (pathname: string, href: string) => (href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`))

export const findNavItem = (pathname: string) => [...ADMIN_NAV].reverse().find(item => isActivePath(pathname, item.href))

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('')
