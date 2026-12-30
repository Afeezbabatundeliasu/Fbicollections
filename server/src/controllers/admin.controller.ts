import type { Request, Response } from 'express'
import { bumpNamespace } from '../lib/cache.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import { can } from '../lib/permissions.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { CategoryModel } from '../models/catalog.js'
import { OrderModel, toApiOrder, type OrderStatus } from '../models/order.js'
import { ProductModel } from '../models/product.js'
import { CloudinaryService } from '../services/cloudinary.service.js'
import { EmailService } from '../services/email.service.js'
import { PaystackService } from '../services/paystack.service.js'
import { BrevoMarketing } from '../services/brevo-marketing.service.js'


// ───── Products ─────

export const adminGetProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  sendSuccess(res, 200, 'Product', await ProductModel.findById(String(req.params.id)))
})



export const archiveProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  await ProductModel.archive(String(req.params.id))
  await bumpNamespace('products')
  sendSuccess(res, 200, 'Product archived. Find it in the Archived tab')
})

export const uploadProductImages = tryCatchWrapper(async (req: Request, res: Response) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? []
  if (!files.length) throw new AppError('Choose at least one image', 400)
  const product = await ProductModel.findById(String(req.params.id))
  const uploaded = await Promise.all(files.map(f => CloudinaryService.uploadProductImage(f.buffer)))
  await ProductModel.addImages(product.id, uploaded, product.name)
  await bumpNamespace('products')
  sendSuccess(res, 201, `${uploaded.length} photo(s) added`, await ProductModel.findById(product.id))
})

export const deleteProductImage = tryCatchWrapper(async (req: Request, res: Response) => {
  const publicId = await ProductModel.removeImage(String(req.params.id), String(req.params.imageId))
  if (publicId) void CloudinaryService.deleteImage(publicId)
  await bumpNamespace('products')
  sendSuccess(res, 200, 'Photo removed', await ProductModel.findById(String(req.params.id)))
})

export const reorderProductImages = tryCatchWrapper(async (req: Request, res: Response) => {
  const ids = Array.isArray(req.body.imageIds) ? (req.body.imageIds as string[]) : []
  await ProductModel.reorderImages(String(req.params.id), ids)
  await bumpNamespace('products')
  sendSuccess(res, 200, 'Photo order saved', await ProductModel.findById(String(req.params.id)))
})

export const uploadCategoryImage = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('Choose an image', 400)
  const image = await CloudinaryService.uploadCategoryImage(req.file.buffer)
  await CategoryModel.setImage(String(req.params.id), image.url)
  await bumpNamespace('categories')
  sendSuccess(res, 200, 'Category image updated', { imageUrl: image.url })
})

// ───── Orders ─────

/** Allowed forward moves; cancel only before shipping. */
const TRANSITIONS: Record<string, OrderStatus[]> = {
  paid: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  refund_pending: ['refunded'],
  failed: ['refunded'],
}

export const updateOrderStatus = tryCatchWrapper(async (req: Request, res: Response) => {
  const order = await OrderModel.findById(String(req.params.id))
  const { status, note, trackingNumber, courier, notifyCustomer } = req.body as {
    status: OrderStatus
    notifyCustomer: boolean
    note?: string
    trackingNumber?: string
    courier?: string
  }

  const staff = res.locals.staff as StaffContext
  const moneyMove = status === 'cancelled' || status === 'refunded'
  if (moneyMove ? !can(staff.role, 'refund_orders') : !can(staff.role, 'update_fulfilment')) {
    throw new AppError('Your role does not have access to this. Ask the store owner.', 403)
  }

  if (!TRANSITIONS[order.status]?.includes(status)) {
    throw new AppError(`An order that is "${order.status}" cannot be moved to "${status}"`, 400)
  }
  if (status === 'shipped' && !trackingNumber) {
    throw new AppError('Add a tracking number before marking as shipped', 400, [{ path: 'trackingNumber', message: 'Required' }])
  }

  if (status === 'cancelled') {
    await OrderModel.restock(order.id)
    await bumpNamespace('products')
    try {
      await PaystackService.refundTransaction(order.paystack_reference)
    } catch {
      await OrderModel.setStatus(order.id, 'refund_pending', 'Cancelled — refund could not start automatically, retry from Paystack', {}, staff.fullname)
      if (notifyCustomer) void EmailService.sendOrderStatus(order.email, order.fullname, order.order_number, 'cancelled', { note })
      return sendSuccess(res, 200, 'Order cancelled. Refund needs to be issued manually in Paystack.', toApiOrder(await OrderModel.findById(order.id)))
    }
  }

  await OrderModel.setStatus(
    order.id,
    status,
    note ?? null,
    {
      ...(trackingNumber && { tracking_number: trackingNumber }),
      ...(courier && { courier }),
    },
    staff.fullname
  )

  if (notifyCustomer && (status === 'shipped' || status === 'delivered' || status === 'cancelled' || status === 'refunded')) {
    void EmailService.sendOrderStatus(order.email, order.fullname, order.order_number, status, {
      courier: courier ?? order.courier,
      trackingNumber: trackingNumber ?? order.tracking_number,
      note,
    })
  }
  if (status === 'delivered') {
    // Email marketing (only if switched on and they agreed to offers): "How did it fit?" review emails
    await BrevoMarketing.event('order', 'order_delivered', order.email, { order_number: order.order_number, total: order.total, currency: 'NGN' })
  }
  sendSuccess(res, 200, 'Order updated', toApiOrder(await OrderModel.findById(order.id)))
})


