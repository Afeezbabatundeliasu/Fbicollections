import { Router } from 'express'
import * as admin from '../controllers/admin.controller.js'
import * as catalog from '../controllers/admin-catalog.controller.js'
import { getDashboard } from '../controllers/admin-dashboard.controller.js'
import * as orders from '../controllers/admin-orders.controller.js'
import * as shell from '../controllers/admin-shell.controller.js'
import * as store from '../controllers/admin-store.controller.js'
import * as emailMarketing from '../controllers/email-marketing.controller.js'
import * as marketing from '../controllers/marketing.controller.js'
import * as s from '../lib/adminSchemas.js'
import { orderStatusUpdateSchema, productInputSchema } from '../lib/schemaValidation.js'
import { requirePermission as need, requireStaff } from '../middlewares/auth.middleware.js'
import { validate } from '../middlewares/schema.middleware.js'
import { uploadImages } from '../middlewares/upload.middleware.js'

/**
 * Every admin route: signed-in staff (role read fresh from DB) + the
 * permission from the Figma A10 matrix. The client hides what a role can't
 * use, but this is the real gate.
 */
const router = Router()
router.use(requireStaff)

// Shell + dashboard (any staff member)
router.get('/me', shell.getAdminMe)
router.get('/search', shell.adminSearch)
router.get('/notifications', shell.adminNotifications)
router.get('/dashboard', getDashboard)
router.get('/dashboard/export', need('view_orders'), orders.exportOrders)

// Products (A02)
const products = need('manage_products')
router.get('/products', products, catalog.listProducts)
router.post('/products', products, validate(productInputSchema), catalog.createProduct)
router.post('/products/sale', products, validate(s.bulkSaleSchema), catalog.bulkSale)
// Store-wide "Promo prices" switch (top of Admin → Products)
router.get('/promo', products, catalog.getPromo)
router.put('/promo', products, validate(s.promoSwitchSchema), catalog.setPromo)
router.post('/products/bulk', products, validate(s.bulkProductsSchema), catalog.bulkProducts)
router.get('/products/:id', products, admin.adminGetProduct)
router.put('/products/:id', products, validate(productInputSchema), catalog.updateProduct)
router.delete('/products/:id', products, admin.archiveProduct)
router.post('/products/:id/duplicate', products, catalog.duplicateProduct)
router.post('/products/:id/images', products, uploadImages.array('images', 8), admin.uploadProductImages)
router.put('/products/:id/images/order', products, admin.reorderProductImages)
router.delete('/products/:id/images/:imageId', products, admin.deleteProductImage)

// Categories
router.get('/categories', products, catalog.listCategories)
router.post('/categories', products, validate(s.categoryInputSchema), catalog.createCategory)
router.put('/categories/:id', products, validate(s.categoryInputSchema), catalog.updateCategory)
router.delete('/categories/:id', products, catalog.deleteCategory)
router.post('/categories/:id/image', products, uploadImages.single('image'), admin.uploadCategoryImage)

// Inventory (A05)
router.get('/inventory', products, catalog.listInventory)
router.get('/inventory/export', products, catalog.exportInventory)
router.post('/inventory/:variantId/adjust', products, validate(s.stockAdjustSchema), catalog.adjustStock)
router.put('/inventory/:variantId/incoming', products, validate(s.incomingSchema), catalog.setIncoming)
router.get('/inventory/:variantId/history', products, catalog.stockHistory)

// Orders (A03) — refund/cancel permission is also checked inside updateOrderStatus
const viewOrders = need('view_orders')
router.get('/orders', viewOrders, orders.listOrders)
router.get('/orders/export', viewOrders, orders.exportOrders)
router.get('/orders/:id', viewOrders, orders.getOrderDetail)
router.get('/orders/:id/invoice', viewOrders, orders.getInvoice)
router.patch('/orders/:id/note', viewOrders, validate(s.orderNoteSchema), orders.updateOrderNote)
router.patch('/orders/:id/status', need('update_fulfilment', 'refund_orders'), validate(orderStatusUpdateSchema), admin.updateOrderStatus)
router.post('/orders/:id/refund', need('refund_orders'), validate(s.refundSchema), orders.refundOrder)
router.patch('/returns/:id', need('refund_orders', 'update_fulfilment'), validate(s.returnUpdateSchema), orders.updateReturn)

// Customers (A04)
const customers = need('view_customers')
router.get('/customers', customers, store.listCustomers)
router.get('/customers/export', customers, store.exportCustomers)
router.get('/customers/:id', customers, store.getCustomer)
router.patch('/customers/:id', customers, validate(s.customerUpdateSchema), store.updateCustomer)

// Discounts (A06)
const discounts = need('manage_discounts')
router.get('/discounts', discounts, store.listDiscounts)
router.post('/discounts', discounts, validate(s.discountInputSchema), store.createDiscount)
router.put('/discounts/:id', discounts, validate(s.discountInputSchema), store.updateDiscount)
router.delete('/discounts/:id', discounts, store.deleteDiscount)

// Content & banners (A07)
const content = need('edit_content')
router.get('/content/:key', content, store.getContent)
router.put('/content/:key', content, validate(s.contentDraftSchema), store.saveContentDraft)
router.post('/content/:key/publish', content, store.publishContent)
router.post('/content-images', content, uploadImages.single('image'), store.uploadContentImage)

// Delivery (A08) + settings (A10)
const settings = need('manage_settings')
router.get('/delivery-zones', settings, store.listZones)
router.post('/delivery-zones', settings, validate(s.zoneInputSchema), store.createZone)
router.put('/delivery-zones/:id', settings, validate(s.zoneInputSchema), store.updateZone)
router.delete('/delivery-zones/:id', settings, store.deleteZone)
router.put('/delivery-areas/:state', settings, validate(s.areaListSchema), store.replaceAreas)

// Ad integrations (Meta, TikTok, Snapchat, Google)
router.get('/integrations', settings, marketing.listIntegrations)
router.put('/integrations/:platform', settings, validate(s.integrationSchema), marketing.updateIntegration)
router.post('/integrations/:platform/test', settings, marketing.testIntegration)

// Email marketing with Brevo (everything off until switched on)
router.get('/email-marketing', settings, emailMarketing.getEmailMarketing)
router.put('/email-marketing', settings, validate(s.emailMarketingSchema), emailMarketing.updateEmailMarketing)
router.post('/email-marketing/sync', settings, emailMarketing.syncNow)
router.post('/email-marketing/test', settings, validate(s.emailMarketingTestSchema), emailMarketing.sendTest)
router.get('/settings', settings, store.getSettings)
router.put('/settings', settings, validate(s.settingsSchema), store.updateSettings)

// Reviews (A09)
router.get('/reviews', need('moderate_reviews'), store.listReviews)
router.patch('/reviews/:id', need('moderate_reviews'), validate(s.reviewAdminSchema), store.updateReview)

// Users & roles (A10)
const staff = need('manage_staff')
router.get('/staff', staff, store.listStaff)
router.post('/staff/invites', staff, validate(s.inviteSchema), store.inviteStaff)
router.post('/staff/invites/:id/resend', staff, store.resendInvite)
router.delete('/staff/invites/:id', staff, store.cancelInvite)
router.patch('/staff/:id', staff, validate(s.staffUpdateSchema), store.updateStaff)
router.delete('/staff/:id', staff, store.removeStaff)

export default router
