import { supabase } from '../config/database.js'
import logger from '../config/logger.js'
import { bumpNamespace } from '../lib/cache.js'
import { AppError } from '../lib/responseHandler.js'
import type { CheckoutInput } from '../lib/schemaValidation.js'
import { generateOrderNumber, generatePaymentReference, toKobo } from '../lib/utils.js'
import { AddressModel } from '../models/address.js'
import { DeliveryModel, quoteDelivery } from '../models/catalog.js'
import { SettingsModel } from '../models/settings.js'
import { OrderModel, toApiOrder } from '../models/order.js'
import { ProductModel } from '../models/product.js'
import { evaluateDiscount, recordRedemption } from './discount.service.js'
import { BrevoMarketing, orderItemsForEmail } from './brevo-marketing.service.js'
import { MarketingService } from './marketing.service.js'
import { storefrontUrl } from '../config/origins.js'
import { EmailService } from './email.service.js'
import { PaystackService } from './paystack.service.js'

export type CartIssue = 'unavailable' | 'out_of_stock' | 'quantity_reduced'

export interface QuoteLine {
  variantId: string
  productId: string
  name: string
  slug: string
  size: string
  color: string
  imageUrl: string | null
  unitPrice: number
  compareAtPrice: number | null
  quantity: number
  requestedQuantity: number
  stock: number
  lineTotal: number
  issue: CartIssue | null
}

/**
 * Prices a cart from the database — the client's prices are display-only.
 * Lines that can't be fulfilled come back flagged (not silently dropped) so
 * the cart/checkout can tell the shopper exactly what changed.
 */
export type DeliveryMethod = 'standard' | 'express' | 'pickup'
export interface QuoteOptions {
  state?: string
  /** Town / area the customer typed or picked ("Lekki", "Benin City"); matched to a listed area */
  area?: string
  /** Street address, matched too when the town doesn't name a listed area */
  street?: string
  method?: DeliveryMethod
  discountCode?: string
  email?: string
}

export const quoteCart = async (items: { variantId: string; quantity: number }[], opts: QuoteOptions = {}) => {
  const { state, area, street, method = 'standard', discountCode, email } = opts
  const merged = new Map<string, number>()
  for (const i of items) merged.set(i.variantId, Math.min(10, (merged.get(i.variantId) ?? 0) + i.quantity))

  const variants = await ProductModel.findVariantsForCart([...merged.keys()])
  const byId = new Map(variants.map(v => [v.variantId, v] as const))

  const lines: QuoteLine[] = []
  for (const [variantId, requested] of merged) {
    const v = byId.get(variantId)
    if (!v || !v.isActive) {
      lines.push({
        variantId,
        productId: v?.productId ?? '',
        name: v?.name ?? 'Item no longer available',
        slug: v?.slug ?? '',
        size: v?.size ?? '',
        color: v?.color ?? '',
        imageUrl: v?.imageUrl ?? null,
        unitPrice: v?.price ?? 0,
        compareAtPrice: null,
        quantity: 0,
        requestedQuantity: requested,
        stock: 0,
        lineTotal: 0,
        issue: 'unavailable',
      })
      continue
    }
    const quantity = Math.min(requested, v.stock)
    const issue: CartIssue | null = v.stock === 0 ? 'out_of_stock' : quantity < requested ? 'quantity_reduced' : null
    lines.push({
      variantId,
      productId: v.productId,
      name: v.name,
      slug: v.slug,
      size: v.size,
      color: v.color,
      imageUrl: v.imageUrl,
      unitPrice: v.price,
      compareAtPrice: v.compareAtPrice,
      quantity,
      requestedQuantity: requested,
      stock: v.stock,
      lineTotal: v.price * quantity,
      issue,
    })
  }

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0)
  const zone = state ? await DeliveryModel.find(state, area, street) : null
  const settings = await SettingsModel.get().catch(() => null)
  const standard = quoteDelivery(zone)

  // Methods for this state/area: standard (needs an area where the state is areas-only),
  // express where the zone has a fee, pickup if switched on.
  const expressOpen = Boolean(settings && lagosMinutes() < toMinutes(settings.expressCutoff))
  const methods = zone
    ? [
        ...(standard
          ? [{ value: 'standard' as const, label: standard.type === 'park' ? 'Park delivery' : 'Standard', fee: standard.fee, eta: standard.etaLabel, available: true, type: standard.type }]
          : []),
        ...(standard && zone.expressFee !== null ? [{ value: 'express' as const, label: 'Express', fee: zone.expressFee, eta: expressOpen ? 'Today if ordered before ' + settings!.expressCutoff : 'Next working day', available: true }] : []),
        ...(settings?.pickupEnabled ? [{ value: 'pickup' as const, label: 'Pick up in store', fee: 0, eta: settings.pickupReadyText, available: true, location: settings.pickupLocation }] : []),
      ]
    : []
  const chosen = methods.find(m => m.value === method) ?? methods[0]
  let deliveryFee = chosen?.fee ?? 0

  // Discount code
  let discount: { code: string; description: string; amount: number; freeDelivery: boolean; id: string } | null = null
  let discountError: string | null = null
  if (discountCode && settings?.showPromoBox !== false) {
    const r = await evaluateDiscount(discountCode, { lines: lines.filter(l => !l.issue || l.issue === 'quantity_reduced'), email, zoneId: zone?.zoneId })
    if (r.ok) {
      const freeDelivery = r.discount.freeDelivery && chosen?.value !== 'pickup'
      if (freeDelivery) deliveryFee = 0
      // `amount` = naira off the items; free delivery shows as a ₦0 delivery fee instead
      discount = { id: r.discount.id, code: r.discount.code, description: r.discount.description, amount: r.discount.itemsAmount, freeDelivery }
    } else discountError = r.error
  }

  const delivery =
    zone && chosen
      ? {
          state: zone.state,
          area: chosen.value === 'pickup' ? null : zone.area,
          method: chosen.value,
          /** park = collected at the motor park in their town; doorstep otherwise (pickup = in store) */
          type: chosen.value === 'pickup' ? ('pickup' as const) : zone.deliveryType,
          fee: deliveryFee,
          isFree: deliveryFee === 0,
          etaLabel: chosen.eta,
        }
      : null
  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal,
    delivery,
    methods,
    /** The state only delivers to listed areas and none is chosen yet */
    needsArea: Boolean(zone?.needsArea),
    discount: discount && { code: discount.code, description: discount.description, amount: discount.amount, freeDelivery: discount.freeDelivery },
    discountId: discount?.id ?? null,
    discountError,
    total: subtotal - (discount?.amount ?? 0) + (delivery?.fee ?? 0),
    paymentMethods: { card: settings?.payCard ?? true, bankTransfer: settings?.payTransfer ?? true },
    /** Promo code box shown in the cart and at checkout */
    promoCodes: settings?.showPromoBox ?? false,
    hasIssues: lines.some(l => l.issue !== null),
  }
}

const lagosMinutes = () => {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  return d.getUTCHours() * 60 + d.getUTCMinutes()
}
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

export class OrderService {
  /** Creates a pending order and a Paystack transaction. Stock is only taken when payment is confirmed. */
  /** ctx: request IP and user agent, stored with the ad click IDs for the Purchase event later */
  static async startCheckout(input: CheckoutInput, userId: string | undefined, ctx: { ip?: string; userAgent?: string; origin?: string } = {}) {
    const quote = await quoteCart(input.items, { state: input.address.state, area: input.address.area || input.address.city, street: [input.address.line1, input.address.line2].filter(Boolean).join(', '), method: input.deliveryMethod, discountCode: input.discountCode, email: input.email })

    if (input.discountCode && quote.discountError) throw new AppError(quote.discountError, 400, [{ path: 'discountCode', message: quote.discountError }])
    if (quote.hasIssues) {
      throw new AppError('Some items in your cart changed. Please review before paying.', 409, { quote })
    }
    if (quote.delivery?.type === 'doorstep' && (input.address.line1 ?? '').trim().length < 5)
      throw new AppError('Enter the street address', 400, [{ path: 'address.line1', message: 'Enter the street address' }])
    if (quote.needsArea && quote.delivery?.method !== 'pickup')
      throw new AppError('Choose your delivery area', 400, [{ path: 'address.area', message: 'Choose your delivery area' }])
    if (!quote.delivery) throw new AppError('We do not deliver to that state yet', 400)
    if (quote.itemCount === 0) throw new AppError('Your cart is empty', 400)

    const reference = generatePaymentReference()
    const order = await OrderModel.createPending(
      {
        order_number: generateOrderNumber(),
        user_id: userId ?? null,
        email: input.email,
        fullname: input.fullname,
        phone: input.phone,
        shipping_address: {
          line1: input.address.line1?.trim() || null,
          line2: input.address.line2 ?? null,
          city: input.address.city,
          area: quote.delivery?.area ?? null,
          state: input.address.state,
          deliveryType: quote.delivery?.type ?? null,
          park: quote.delivery?.type === 'park' ? input.address.park?.trim() || null : null,
        },
        subtotal: quote.subtotal,
        delivery_fee: quote.delivery.fee,
        discount: quote.discount?.amount ?? 0,
        total: quote.total,
        delivery_method: quote.delivery.method,
        discount_code: quote.discount?.code ?? null,
        discount_id: quote.discountId,
        paystack_reference: reference,
        paystack_access_code: null,
        // Consent, ad click IDs and pixel cookies from the browser, plus IP/user agent.
        // Used once, for the Purchase event after payment (MarketingService.purchase).
        tracking: input.tracking ? { ...input.tracking, ip: ctx.ip, userAgent: ctx.userAgent?.slice(0, 400) } : null,
      },
      quote.lines.map(l => ({
        product_id: l.productId,
        variant_id: l.variantId,
        product_name: l.name,
        product_slug: l.slug,
        size: l.size,
        color: l.color,
        image_url: l.imageUrl,
        unit_price: l.unitPrice,
        quantity: l.quantity,
      }))
    )

    if (input.marketingOptIn) {
      await supabase.from('newsletter_subscribers').upsert({ email: input.email, source: 'checkout' }, { onConflict: 'email', ignoreDuplicates: true })
    }

    // Saved addresses need a street; park-delivery orders without one aren't saved
    if (userId && input.saveAddress && input.address.line1 && input.address.line1.trim().length >= 5) {
      const { park: _park, area: _area, ...addr } = input.address
      await AddressModel.create(userId, { label: 'Home', fullname: input.fullname, phone: input.phone, ...addr, line1: addr.line1!, isDefault: false }).catch(err =>
        logger.warn({ err }, 'Could not save address at checkout')
      )
    }

    const payment = await PaystackService.initializeTransaction({
      email: input.email,
      amountKobo: toKobo(quote.total),
      reference,
      // Back to the same address they paid from (www / no-www / vercel.app), so their session and cart are there
      callbackUrl: `${storefrontUrl(ctx.origin)}/checkout/callback`,
      channels: [input.paymentMethod],
      metadata: { orderNumber: order.order_number, orderId: order.id },
    })
    await OrderModel.patch(order.id, { paystack_access_code: payment.accessCode })

    // Email marketing: "checkout started" to Brevo, for abandoned-checkout emails. Only when switched on
    // in Admin → Email marketing and the shopper agreed to offers; Brevo waits and stops if they pay.
    await BrevoMarketing.event('checkout', 'checkout_started', input.email, {
      order_number: order.order_number,
      total: quote.total,
      currency: 'NGN',
      item_count: quote.lines.reduce((s, l) => s + l.quantity, 0),
      items: orderItemsForEmail(
        quote.lines
          .filter(l => !l.issue || l.issue === 'quantity_reduced')
          .map(l => ({ product_name: l.name, product_slug: l.slug, size: l.size, color: l.color, unit_price: l.unitPrice, quantity: l.quantity, image_url: l.imageUrl }))
      ),
      checkout_url: `${storefrontUrl(ctx.origin)}/cart`,
    }, { contact: { FIRSTNAME: input.fullname.trim().split(/\s+/)[0] } })

    return {
      orderNumber: order.order_number,
      reference,
      accessCode: payment.accessCode,
      authorizationUrl: payment.authorizationUrl,
      total: quote.total,
    }
  }

  /**
   * Idempotent "was this order paid?" — called by the Paystack webhook AND by
   * the callback page's polling (self-heals when the webhook can't reach us,
   * e.g. local dev or a stale webhook URL).
   */
  static async confirmPayment(reference: string) {
    const order = await OrderModel.findByReference(reference)
    if (!order) throw new AppError('Order not found', 404)
    if (order.status !== 'pending') return order

    const verification = await PaystackService.verifyTransaction(reference)
    if (verification.status !== 'success') return order // abandoned/ongoing: shopper can retry

    if (verification.amountKobo !== toKobo(order.total) || verification.currency !== 'NGN') {
      logger.error({ reference, expected: toKobo(order.total), got: verification.amountKobo }, 'Payment amount mismatch')
      await OrderModel.setStatus(order.id, 'failed', 'Amount paid did not match order total — refund required')
      return OrderModel.findById(order.id)
    }

    const result = await OrderModel.confirmPayment(order.id, verification.channel)

    if (result === 'out_of_stock') {
      // Someone else bought the last unit between checkout and payment — refund automatically.
      let refunded = false
      try {
        await PaystackService.refundTransaction(reference)
        refunded = true
      } catch (err) {
        logger.error({ err, reference }, 'Auto-refund failed — needs manual refund')
      }
      await OrderModel.setStatus(
        order.id,
        refunded ? 'refunded' : 'refund_pending',
        'An item sold out before your payment cleared. Full refund issued.'
      )
      void EmailService.sendOrderStatus(order.email, order.fullname, order.order_number, refunded ? 'refunded' : 'cancelled', {
        note: 'Sorry — one of your items sold out moments before your payment cleared. You have not been charged for anything you will not receive.',
      })
      return OrderModel.findById(order.id)
    }

    const paid = await OrderModel.findById(order.id)
    await bumpNamespace('products') // stock changed
    const discountId = paid.discount_id
    if (discountId) await recordRedemption(discountId, paid.id, paid.email, paid.discount).catch(err => logger.warn({ err }, 'Could not record discount redemption'))

    const zone = await DeliveryModel.find(paid.shipping_address.state, paid.shipping_address.area, paid.shipping_address.city)
    void EmailService.sendOrderConfirmation(paid.email, {
      orderNumber: paid.order_number,
      fullname: paid.fullname,
      items: paid.items ?? [],
      subtotal: paid.subtotal,
      deliveryFee: paid.delivery_fee,
      total: paid.total,
      address: paid.shipping_address,
      etaLabel: zone ? `${zone.etaMinDays}–${zone.etaMaxDays} working days` : '3–7 working days',
    })
    void EmailService.notifyAdminNewOrder(paid.order_number, paid.total, (paid.items ?? []).reduce((s, i) => s + i.quantity, 0))
    // Ad platforms (Meta, TikTok, Snapchat, Google): awaited so it completes on serverless; capped at ~3s, never throws
    await MarketingService.purchase(paid)
    // Email marketing (only if switched on and they agreed to offers): fresh order details, then "order paid"
    await BrevoMarketing.syncOne(paid.email)
    await BrevoMarketing.event('order', 'order_paid', paid.email, {
      order_number: paid.order_number,
      total: paid.total,
      currency: 'NGN',
      state: paid.shipping_address?.state,
      items: orderItemsForEmail(paid.items ?? []),
    })
    return paid
  }

  static toApi = toApiOrder
}
