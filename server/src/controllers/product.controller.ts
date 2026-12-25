import type { Request, Response } from 'express'
import { sendSuccess } from '../lib/responseHandler.js'
import type { ProductQuery } from '../lib/schemaValidation.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { CategoryModel, DeliveryModel, ReviewModel } from '../models/catalog.js'
import { ProductModel } from '../models/product.js'

export const listProducts = tryCatchWrapper(async (_req: Request, res: Response) => {
  const query = res.locals.query as ProductQuery
  const result = await ProductModel.list(query)
  sendSuccess(res, 200, 'Products', result)
})

export const getFacets = tryCatchWrapper(async (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined
  sendSuccess(res, 200, 'Facets', await ProductModel.facets(category))
})

export const getProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  const product = await ProductModel.findBySlug(String(req.params.slug))
  // Admin-only fields stay off the public page: cost price, and the saved promo/normal prices
  // (shoppers see price + compareAtPrice, which already follow the Promo prices switch)
  const { costPrice: _cost, regularPrice: _regular, promoPrice: _promo, ...publicProduct } = product
  void _cost
  void _regular
  void _promo
  sendSuccess(res, 200, 'Product', publicProduct)
})

export const getRelated = tryCatchWrapper(async (req: Request, res: Response) => {
  const product = await ProductModel.findBySlug(String(req.params.slug))
  sendSuccess(res, 200, 'Related products', await ProductModel.related(product.id, product.categorySlug))
})

export const getProductReviews = tryCatchWrapper(async (req: Request, res: Response) => {
  const product = await ProductModel.findBySlug(String(req.params.slug))
  const page = Math.max(1, Number(req.query.page) || 1)
  sendSuccess(res, 200, 'Reviews', await ReviewModel.listForProduct(product.id, page, 10))
})

export const listCategories = tryCatchWrapper(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Categories', await CategoryModel.list())
})

export const listDeliveryZones = tryCatchWrapper(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Delivery zones', await DeliveryModel.list())
})
