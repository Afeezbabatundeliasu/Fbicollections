import type { NextFunction, Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { can, isStaffRole, type Permission, type StaffRole } from '../lib/permissions.js'
import { sendError } from '../lib/responseHandler.js'

export const verifySession = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session?.userId) {
    sendError(res, 401, 'Please sign in to continue')
    return
  }
  next()
}

export interface StaffContext {
  id: string
  fullname: string
  email: string
  role: StaffRole
}

const ACTIVE_PING_MS = 5 * 60 * 1000

/**
 * Admin gate. Reads the role from the database on every admin request (not
 * from the session), so a role change or removal takes effect immediately.
 * Puts the staff member on res.locals.staff and refreshes "last active".
 */
export const requireStaff = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const userId = req.session?.userId
  if (!userId) return sendError(res, 401, 'Please sign in to continue')

  const { data: user } = await supabase.from('users').select('id, fullname, email, role, staff_status, last_active_at').eq('id', userId).maybeSingle()
  if (!user || !isStaffRole(user.role) || user.staff_status !== 'active') {
    return sendError(res, 403, 'You do not have access to the store admin')
  }

  res.locals.staff = { id: user.id, fullname: user.fullname, email: user.email, role: user.role } satisfies StaffContext
  req.session.role = user.role

  const last = user.last_active_at ? new Date(user.last_active_at).getTime() : 0
  if (Date.now() - last > ACTIVE_PING_MS) {
    void supabase.from('users').update({ last_active_at: new Date().toISOString() }).eq('id', user.id)
  }
  next()
}

/** Use after requireStaff: router.get('/x', requirePermission('view_orders'), handler). Any one of the listed permissions passes. */
export const requirePermission = (...permissions: Permission[]) => {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const staff = res.locals.staff as StaffContext | undefined
    if (!staff || !permissions.some(p => can(staff.role, p))) {
      sendError(res, 403, 'Your role does not have access to this. Ask the store owner.')
      return
    }
    next()
  }
}
