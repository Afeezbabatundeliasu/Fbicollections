import { supabase } from '../config/database.js'
import { orderAlertEmail } from '../config/keys.js'
import { SettingsModel } from '../models/settings.js'
import { EmailService } from '../services/email.service.js'

export const sendDailySummary = async () => {
  const settings = await SettingsModel.get()
  const to = orderAlertEmail()
  if (!settings.notifyDailySummary || !to) return { sent: false, reason: 'off' }

  // Lagos is UTC+1 all year: "today" starts at 23:00 UTC the day before.
  const lagosNow = new Date(Date.now() + 60 * 60 * 1000)
  const day = lagosNow.toISOString().slice(0, 10)
  const start = new Date(`${day}T00:00:00+01:00`).toISOString()

  const [{ data: orders }, { count: toPack }, { count: pendingReviews }, { data: low }] = await Promise.all([
    supabase.from('orders').select('total').gte('paid_at', start).in('status', ['paid', 'processing', 'shipped', 'delivered']),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'paid'),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending').eq('is_spam', false),
    settings.notifyLowStock
      ? supabase.from('inventory_rows').select('product_name, size, color, stock').neq('stock_state', 'ok').eq('is_active', true).order('stock').limit(10)
      : Promise.resolve({ data: [] as any[] }),
  ])

  await EmailService.sendDailySummary(to, {
    date: lagosNow.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
    revenue: (orders ?? []).reduce((s, o) => s + o.total, 0),
    orders: orders?.length ?? 0,
    toPack: toPack ?? 0,
    pendingReviews: pendingReviews ?? 0,
    lowStock: (low ?? []).map((l: any) => ({ name: l.product_name, detail: `${l.color} / ${l.size}`, stock: l.stock })),
  })
  return { sent: true }
}
