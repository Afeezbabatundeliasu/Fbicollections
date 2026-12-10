import type { ShippingAddress } from './types'

/**
 * Display lines for an order's delivery address. Park-delivery orders often have
 * no street (the customer collects at the motor park), so they read
 * "Park delivery · Ibadan, Oyo" plus the preferred park when given.
 */
export function addressLines(a: ShippingAddress): string[] {
  const place = `${a.city}${a.area && a.area.toLowerCase() !== a.city.toLowerCase() ? ` (${a.area})` : ''}, ${a.state}`
  if (a.deliveryType === 'park') {
    return [`Park delivery · ${place}`, ...(a.park ? [`Preferred park: ${a.park}`] : []), ...(a.line1 ? [[a.line1, a.line2].filter(Boolean).join(', ')] : [])]
  }
  return [...(a.line1 ? [a.line1] : []), ...(a.line2 ? [a.line2] : []), place]
}

/** One-line version, e.g. for the confirmation page. */
export const addressOneLine = (a: ShippingAddress) => addressLines(a).join(', ')
