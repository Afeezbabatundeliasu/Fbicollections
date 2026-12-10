import { env } from '../config/keys.js'
import { emailLogoUrl } from './emailLogo.js'
import { formatNaira } from './utils.js'

// Brand tokens (gold on ivory, ink text) — inline styles only, email clients ignore <style> unevenly.
const INK = '#16130F'
const INK_500 = '#6B6359'
const GOLD_700 = '#8A6B2E'
const GOLD_500 = '#BC9E62'
const IVORY = '#FBF8F3'
const BORDER = '#DDD6CB'

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Store contact line for every email footer — keep in step with client/src/lib/constants.ts. */
const STORE = {
  address: 'Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island',
  whatsapp: '+234 812 359 9686',
  whatsappLink: 'https://wa.me/2348123599686',
  cac: 'RC 9333731',
}

/** Logo image, or the name in Playfair-style text if no public logo URL is set. */
const brandMark = () => {
  const url = emailLogoUrl()
  return url
    ? `<img src="${url}" width="80" height="80" alt="FBI Collections" style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none;width:80px;height:80px">`
    : `<span style="font-family:'Playfair Display',Georgia,serif;font-size:24px;color:${GOLD_500};letter-spacing:1px">FBI Collections</span>`
}

const layout = (preheader: string, content: string) => `<!doctype html>
<html><body style="margin:0;background:${IVORY};font-family:'DM Sans',Arial,sans-serif;color:${INK}">
<span style="display:none;max-height:0;overflow:hidden">${escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY};padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid ${BORDER};border-radius:8px">
<tr><td style="padding:24px 32px;background:${INK};border-radius:8px 8px 0 0;text-align:center">
${brandMark()}
</td></tr>
<tr><td style="padding:32px">${content}</td></tr>
<tr><td style="padding:16px 32px 32px;font-size:12px;color:${INK_500};border-top:1px solid ${BORDER}">
Questions? Reply to this email or WhatsApp us on <a href="${STORE.whatsappLink}" style="color:${GOLD_700}">${STORE.whatsapp}</a>.<br>FBI Collections Ltd · ${STORE.cac} · ${STORE.address}
</td></tr>
</table></td></tr></table></body></html>`

const heading = (text: string) =>
  `<h1 style="margin:0 0 16px;font-family:'Playfair Display',Georgia,serif;font-size:26px;font-weight:600">${escape(text)}</h1>`
const para = (text: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6">${text}</p>`
const button = (label: string, href: string) =>
  `<a href="${href}" style="display:inline-block;background:${INK};color:#fff;text-decoration:none;padding:14px 24px;border-radius:4px;font-size:14px;letter-spacing:1px;text-transform:uppercase">${escape(label)}</a>`
const codeBox = (code: string) =>
  `<div style="margin:8px 0 24px;padding:16px;background:${IVORY};border:1px dashed ${GOLD_500};border-radius:8px;text-align:center;font-size:32px;letter-spacing:8px;font-weight:700;color:${GOLD_700}">${code}</div>`

export const otpTemplate = (name: string, code: string, purpose: 'verify_email' | 'reset_password' | 'guest_orders') => {
  const copy = {
    verify_email: { title: 'Confirm your email', body: 'Enter this code to finish creating your FBI Collections account.' },
    reset_password: { title: 'Reset your password', body: 'Use this code to set a new password. If you did not ask for this, you can ignore this email.' },
    guest_orders: { title: 'View your orders', body: 'Use this code to see orders placed with this email address.' },
  }[purpose]
  return layout(
    `${copy.title} — your code is ${code}`,
    heading(copy.title) +
      para(`Hi ${escape(name)},`) +
      para(copy.body) +
      codeBox(code) +
      para(`<span style="color:${INK_500};font-size:13px">This code expires in 10 minutes.</span>`)
  )
}

export interface OrderEmailItem {
  product_name: string
  size: string
  color: string
  quantity: number
  unit_price: number
}

export interface OrderEmailData {
  orderNumber: string
  fullname: string
  items: OrderEmailItem[]
  subtotal: number
  deliveryFee: number
  total: number
  address: { line1: string | null; line2?: string | null; city: string; area?: string | null; state: string; deliveryType?: 'doorstep' | 'park' | 'pickup' | null; park?: string | null }
  etaLabel: string
}

export const orderConfirmationTemplate = (o: OrderEmailData) => {
  const rows = o.items
    .map(
      i => `<tr>
<td style="padding:12px 0;border-bottom:1px solid ${BORDER};font-size:14px">${escape(i.product_name)}<br>
<span style="color:${INK_500};font-size:13px">${escape(i.color)} · ${escape(i.size)} · Qty ${i.quantity}</span></td>
<td align="right" style="padding:12px 0;border-bottom:1px solid ${BORDER};font-size:14px">${formatNaira(i.unit_price * i.quantity)}</td></tr>`
    )
    .join('')
  const line = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:6px 0;font-size:14px;${bold ? 'font-weight:700' : `color:${INK_500}`}">${label}</td><td align="right" style="padding:6px 0;font-size:14px;${bold ? 'font-weight:700' : ''}">${value}</td></tr>`

  return layout(
    `Order ${o.orderNumber} confirmed`,
    heading('Thank you, your order is confirmed') +
      para(`Hi ${escape(o.fullname)}, we've received your payment for order <strong>${o.orderNumber}</strong>. We'll email you again when it ships.`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px">${rows}
${line('Subtotal', formatNaira(o.subtotal))}
${line('Delivery', o.deliveryFee === 0 ? 'Free' : formatNaira(o.deliveryFee))}
${line('Total paid', formatNaira(o.total), true)}</table>` +
      para(
        (o.address.deliveryType === 'park'
          ? `<strong>Park delivery to ${escape(o.address.city)}, ${escape(o.address.state)}</strong><br>${o.address.park ? `Preferred park: ${escape(o.address.park)}<br>` : ''}We'll send you the waybill and the driver's number once it's on the way. Collect it at the park with your phone number.`
          : `<strong>Delivering to</strong><br>${o.address.line1 ? escape(o.address.line1) : ''}${o.address.line2 ? `, ${escape(o.address.line2)}` : ''}<br>${escape(o.address.city)}${o.address.area && o.address.area !== o.address.city ? ` (${escape(o.address.area)})` : ''}, ${escape(o.address.state)}`) +
        `<br><span style="color:${INK_500}">Estimated delivery: ${o.etaLabel}</span>`
      ) +
      button('Track your order', `${env.CLIENT_URL}/track-order?order=${o.orderNumber}`)
  )
}

export const orderStatusTemplate = (
  fullname: string,
  orderNumber: string,
  status: 'shipped' | 'delivered' | 'cancelled' | 'refunded',
  extra?: { courier?: string | null; trackingNumber?: string | null; note?: string | null }
) => {
  const copy = {
    shipped: { title: 'Your order is on its way', body: `Good news: order <strong>${orderNumber}</strong> has left our studio.` },
    delivered: { title: 'Your order has been delivered', body: `Order <strong>${orderNumber}</strong> was delivered. We hope you love it. Reviews help other shoppers find their fit.` },
    cancelled: { title: 'Your order was cancelled', body: `Order <strong>${orderNumber}</strong> has been cancelled. If you paid, your refund is being processed to your original payment method.` },
    refunded: { title: 'Your refund is on its way', body: `We've refunded order <strong>${orderNumber}</strong>. Banks usually take 3–10 working days to show it.` },
  }[status]
  const tracking =
    status === 'shipped' && extra?.trackingNumber
      ? para(`Courier: <strong>${escape(extra.courier ?? 'GIG Logistics')}</strong><br>Tracking number: <strong>${escape(extra.trackingNumber)}</strong>`)
      : ''
  return layout(
    copy.title,
    heading(copy.title) +
      para(`Hi ${escape(fullname)},`) +
      para(copy.body) +
      tracking +
      (extra?.note ? para(escape(extra.note)) : '') +
      button('View order', `${env.CLIENT_URL}/track-order?order=${orderNumber}`)
  )
}

export const adminNewOrderTemplate = (orderNumber: string, total: number, itemsCount: number) =>
  layout(
    `New order ${orderNumber}`,
    heading('New paid order') +
      para(`Order <strong>${orderNumber}</strong> · ${itemsCount} item(s) · <strong>${formatNaira(total)}</strong>`) +
      button('Open in admin', `${env.CLIENT_URL}/admin/orders`)
  )

export const staffInviteTemplate = (inviterName: string, roleLabel: string, link: string) =>
  layout(
    `${inviterName} invited you to FBI Collections admin`,
    heading("You're invited to the admin") +
      para(`${escape(inviterName)} added you to the FBI Collections team as <strong>${escape(roleLabel)}</strong>.`) +
      para('Accept within 7 days to set up your account.') +
      button('Accept invite', link)
  )

export interface DailySummaryData {
  date: string
  revenue: number
  orders: number
  toPack: number
  lowStock: { name: string; detail: string; stock: number }[]
  pendingReviews: number
}

export const dailySummaryTemplate = (d: DailySummaryData) =>
  layout(
    `${d.orders} orders · ${formatNaira(d.revenue)} today`,
    heading(`Today at FBI · ${escape(d.date)}`) +
      para(`<strong>${formatNaira(d.revenue)}</strong> from <strong>${d.orders}</strong> paid order(s).`) +
      para(`${d.toPack} order(s) waiting to be packed · ${d.pendingReviews} review(s) to moderate.`) +
      (d.lowStock.length
        ? para(
            '<strong>Running low</strong><br>' +
              d.lowStock.map(l => `${escape(l.name)} — ${escape(l.detail)}: ${l.stock === 0 ? 'sold out' : `${l.stock} left`}`).join('<br>')
          )
        : '') +
      button('Open dashboard', `${env.CLIENT_URL}/admin`)
  )
