import type { Request, Response } from 'express'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { AddressModel } from '../models/address.js'
import { ReviewModel, WishlistModel } from '../models/catalog.js'
import { OrderModel } from '../models/order.js'
import { ProductModel } from '../models/product.js'
import { sanitizeUser, UserModel } from '../models/user.js'
import { CloudinaryService } from '../services/cloudinary.service.js'

// ───── Wishlist ─────
export const getWishlist = tryCatchWrapper(async (req: Request, res: Response) => {
  const ids = await WishlistModel.productIds(req.session.userId!)
  const cards = await ProductModel.findCardsByIds(ids)
  const byId = new Map(cards.map(c => [c.id, c] as const))
  sendSuccess(res, 200, 'Wishlist', { productIds: ids, products: ids.map(id => byId.get(id)).filter(Boolean) })
})

export const addToWishlist = tryCatchWrapper(async (req: Request, res: Response) => {
  await WishlistModel.add(req.session.userId!, String(req.params.productId))
  sendSuccess(res, 200, 'Saved to your wishlist')
})

export const removeFromWishlist = tryCatchWrapper(async (req: Request, res: Response) => {
  await WishlistModel.remove(req.session.userId!, String(req.params.productId))
  sendSuccess(res, 200, 'Removed from your wishlist')
})

// ───── Addresses ─────
export const listAddresses = tryCatchWrapper(async (req: Request, res: Response) => {
  sendSuccess(res, 200, 'Addresses', await AddressModel.list(req.session.userId!))
})
export const createAddress = tryCatchWrapper(async (req: Request, res: Response) => {
  sendSuccess(res, 201, 'Address saved', await AddressModel.create(req.session.userId!, req.body))
})
export const updateAddress = tryCatchWrapper(async (req: Request, res: Response) => {
  sendSuccess(res, 200, 'Address updated', await AddressModel.update(req.session.userId!, String(req.params.id), req.body))
})
export const deleteAddress = tryCatchWrapper(async (req: Request, res: Response) => {
  await AddressModel.remove(req.session.userId!, String(req.params.id))
  sendSuccess(res, 200, 'Address removed')
})

// ───── Reviews ─────
export const createReview = tryCatchWrapper(async (req: Request, res: Response) => {
  const product = await ProductModel.findBySlug(String(req.params.slug))
  const userId = req.session.userId!
  const verifiedPurchase = await OrderModel.hasPurchased(userId, product.id)
  try {
    await ReviewModel.create({ ...req.body, productId: product.id, userId, verifiedPurchase })
  } catch (err) {
    if ((err as AppError).statusCode === 409) throw new AppError('You have already reviewed this item', 409)
    throw err
  }
  sendSuccess(res, 201, 'Thanks! Your review will appear once it has been checked.')
})

// ───── Avatar ─────
export const uploadAvatar = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('Choose an image to upload', 400)
  const image = await CloudinaryService.uploadAvatar(req.file.buffer)
  const user = await UserModel.update(req.session.userId!, { avatar_url: image.url })
  sendSuccess(res, 200, 'Photo updated', sanitizeUser(user))
})
