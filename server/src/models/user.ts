import { supabase } from '../config/database.js'
import { isStaffRole, type Role } from '../lib/permissions.js'
import { unwrap } from './helpers.js'

export interface UserRow {
  id: string
  fullname: string
  email: string
  phone: string | null
  password_hash: string | null
  google_id: string | null
  avatar_url: string | null
  role: Role
  staff_status: 'active' | 'pending' | 'disabled' | null
  email_verified: boolean
  marketing_opt_in: boolean
  marketing_sms: boolean
  marketing_whatsapp: boolean
  birthday: string | null
  admin_note: string | null
  last_active_at: string | null
  created_at: string
}

export interface SanitizedUser {
  id: string
  fullname: string
  email: string
  phone: string | null
  avatarUrl: string | null
  role: Role
  isStaff: boolean
  birthday: string | null
  emailVerified: boolean
  marketingOptIn: boolean
  hasPassword: boolean
  createdAt: string
}

export const sanitizeUser = (u: UserRow): SanitizedUser => ({
  id: u.id,
  fullname: u.fullname,
  email: u.email,
  phone: u.phone,
  avatarUrl: u.avatar_url,
  role: u.role,
  isStaff: isStaffRole(u.role) && u.staff_status === 'active',
  birthday: u.birthday,
  emailVerified: u.email_verified,
  marketingOptIn: u.marketing_opt_in,
  hasPassword: Boolean(u.password_hash),
  createdAt: u.created_at,
})

export const UserModel = {
  async findById(id: string): Promise<UserRow | null> {
    return unwrap(await supabase.from('users').select('*').eq('id', id).maybeSingle())
  },

  async findByEmail(email: string): Promise<UserRow | null> {
    return unwrap(await supabase.from('users').select('*').eq('email', email.toLowerCase()).maybeSingle())
  },

  async findByGoogleId(googleId: string): Promise<UserRow | null> {
    return unwrap(await supabase.from('users').select('*').eq('google_id', googleId).maybeSingle())
  },

  async create(input: Partial<UserRow> & { fullname: string; email: string }): Promise<UserRow> {
    return unwrap(await supabase.from('users').insert(input).select('*').single())
  },

  async update(id: string, patch: Partial<UserRow>): Promise<UserRow> {
    return unwrap(
      await supabase
        .from('users')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single(),
      'Account not found'
    )
  },

  /** Signs a user out everywhere — used after a password change/reset. */
  async destroySessions(userId: string, exceptSid?: string): Promise<void> {
    let query = supabase.from('session').delete().filter('sess->>userId', 'eq', userId)
    if (exceptSid) query = query.neq('sid', exceptSid)
    await query
  },
}
