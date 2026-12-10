import multer from 'multer'
import { AppError } from '../lib/responseHandler.js'

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

/** Memory storage — the buffer is streamed straight to Cloudinary, nothing touches disk (Vercel's FS is read-only). */
export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true)
    cb(new AppError('Only JPEG, PNG or WEBP images are allowed', 400))
  },
})
