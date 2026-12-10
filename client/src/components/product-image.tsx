import Image from 'next/image'
import { cloudinaryLoader } from '@/lib/image'
import { cn } from '@/lib/utils'

/**
 * 4:5 product photo with the branded placeholder from the design (gold-200
 * fill + product name) when no photo has been uploaded yet.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority,
  className,
  ratio = 'aspect-[4/5]',
}: {
  src: string | null | undefined
  alt: string
  sizes: string
  priority?: boolean
  className?: string
  ratio?: string
}) {
  return (
    <div className={cn('relative overflow-hidden bg-image', ratio, className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} loader={cloudinaryLoader} className="object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-end p-4">
          <span className="font-display text-sm text-gold-800">{alt}</span>
        </div>
      )}
    </div>
  )
}
