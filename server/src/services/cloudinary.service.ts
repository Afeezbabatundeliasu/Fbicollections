import { v2 as cloudinary } from 'cloudinary'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'
import { AppError } from '../lib/responseHandler.js'

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
})

export interface UploadedImage {
  url: string
  publicId: string
}

const upload = (buffer: Buffer, options: Record<string, unknown>): Promise<UploadedImage> =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ resource_type: 'image', ...options }, (error, result) => {
      if (error || !result) {
        logger.error({ err: error }, 'Cloudinary upload failed')
        return reject(new AppError('Image upload failed. Please try again.', 502))
      }
      resolve({ url: result.secure_url, publicId: result.public_id })
    })
    stream.end(buffer)
  })

/** The only place that talks to Cloudinary. */
export class CloudinaryService {
  /**
   * Product photos are stored at 4:5 (design rule: ≥1200×1500). `fill` +
   * `g_auto` crops to the subject instead of the centre; `q_auto,f_auto`
   * is applied at delivery time by next/image's Cloudinary URLs.
   */
  static uploadProductImage(buffer: Buffer): Promise<UploadedImage> {
    return upload(buffer, {
      folder: 'fbi-collections/products',
      transformation: [{ width: 1200, height: 1500, crop: 'fill', gravity: 'auto' }],
    })
  }

  /** Category tiles are 3:4. */
  static uploadCategoryImage(buffer: Buffer): Promise<UploadedImage> {
    return upload(buffer, {
      folder: 'fbi-collections/categories',
      transformation: [{ width: 900, height: 1200, crop: 'fill', gravity: 'auto' }],
    })
  }

  /** Homepage banners / lookbook / UGC: keep the original ratio, cap the width. */
  static uploadContentImage(buffer: Buffer): Promise<UploadedImage> {
    return upload(buffer, {
      folder: 'fbi-collections/content',
      transformation: [{ width: 2000, crop: 'limit' }],
    })
  }

  static uploadAvatar(buffer: Buffer): Promise<UploadedImage> {
    return upload(buffer, {
      folder: 'fbi-collections/avatars',
      transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
    })
  }

  static async deleteImage(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId)
    } catch (error) {
      // Never block the caller on cleanup.
      logger.error({ err: error }, `Cloudinary delete failed for ${publicId}`)
    }
  }
}
