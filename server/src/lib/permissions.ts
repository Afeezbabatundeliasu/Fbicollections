/**
 * Staff roles + permissions — mirrors the "Role permissions" matrix in Figma A10.
 * Two rows aren't in the matrix (customers, reviews); assumed as noted below.
 */
export const STAFF_ROLES = ['owner', 'store_manager', 'fulfilment', 'content_editor', 'customer_care'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]
export type Role = 'customer' | StaffRole

export const ROLE_LABEL: Record<StaffRole, string> = {
  owner: 'Owner',
  store_manager: 'Store manager',
  fulfilment: 'Fulfilment',
  content_editor: 'Content editor',
  customer_care: 'Customer care',
}

export const PERMISSIONS = [
  'view_orders', //            View orders
  'refund_orders', //          Refund & cancel orders
  'update_fulfilment', //      Update fulfilment status
  'manage_products', //        Manage products & stock (incl. categories, inventory)
  'edit_content', //           Edit homepage & banners
  'manage_discounts', //       Create discounts
  'manage_settings', //        Payments & store settings (incl. delivery)
  'manage_staff', //           Invite & remove admins
  'view_customers', //         (assumed) owner, store manager, customer care
  'moderate_reviews', //       (assumed) owner, store manager, content editor, customer care
] as const
export type Permission = (typeof PERMISSIONS)[number]

const MATRIX: Record<StaffRole, Permission[]> = {
  owner: [...PERMISSIONS],
  store_manager: ['view_orders', 'refund_orders', 'update_fulfilment', 'manage_products', 'edit_content', 'manage_discounts', 'view_customers', 'moderate_reviews'],
  fulfilment: ['view_orders', 'update_fulfilment', 'manage_products'],
  content_editor: ['edit_content', 'moderate_reviews'],
  customer_care: ['view_orders', 'view_customers', 'moderate_reviews'],
}

export const isStaffRole = (role: string | undefined | null): role is StaffRole => STAFF_ROLES.includes(role as StaffRole)

export const permissionsFor = (role: string | undefined | null): Permission[] => (isStaffRole(role) ? MATRIX[role] : [])

export const can = (role: string | undefined | null, permission: Permission) => permissionsFor(role).includes(permission)
