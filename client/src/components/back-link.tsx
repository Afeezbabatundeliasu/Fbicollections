import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Every screen has a back/exit path (design rule). */
export function BackLink({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <Link href={href} className={cn('-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted-foreground hover:text-foreground', className)}>
      <ChevronLeft className="size-4" aria-hidden />
      {label}
    </Link>
  )
}
