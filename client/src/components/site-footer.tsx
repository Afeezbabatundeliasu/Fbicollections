import { Instagram, Lock, MapPin, MessageCircle, Music2, Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CookieSettingsLink } from '@/components/cookie-consent'
import { NewsletterForm } from '@/components/newsletter-form'
import { SITE, SOCIAL } from '@/lib/constants'

const COLUMNS = [
  { title: 'Shop', links: [['New in', '/shop?category=new-in'], ['Dresses', '/shop?category=dresses'], ['Tops', '/shop?category=tops'], ['Bottoms', '/shop?category=bottoms'], ['Sets', '/shop?category=sets'], ['Sale', '/shop?onSale=true']] },
  { title: 'Help', links: [['Contact us', `mailto:${SITE.supportEmail}`], ['FAQs', '/help/faq'], ['Delivery', '/help/delivery'], ['Size guide', '/help/size-guide'], ['Track your order', '/track-order'], ['Privacy & cookies', '/help/privacy']] },
  { title: 'Company', links: [['About FBI Collections', '/help/about'], ['Lookbook', '/lookbook'], ['My account', '/account'], ['Saved items', '/wishlist']] },
] as const

const whatsappHref = `https://wa.me/${SITE.whatsapp.replace(/\D/g, '')}`
const SOCIALS = [
  { href: SOCIAL.instagram, label: 'Instagram', icon: Instagram },
  { href: SOCIAL.tiktok, label: 'TikTok', icon: Music2 },
  { href: whatsappHref, label: 'WhatsApp', icon: MessageCircle },
]

/** Figma 01 footer: brand + socials, 3 link columns, newsletter, payment row. */
export function SiteFooter() {
  return (
    <footer className="mt-24 bg-ink-900 pb-24 text-ink-200 md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.6fr] lg:px-8">
        <div className="order-1 md:order-none">
          <Image src="/logo.png" alt="FBI Collections" width={80} height={80} className="rounded-full" />
          <p className="mt-4 max-w-xs text-sm text-ink-300">{SITE.tagline}. Designed in Lagos, delivered nationwide.</p>
          <p className="mt-3 flex max-w-xs items-start gap-2 text-sm text-ink-300">
            <MapPin className="mt-0.5 size-4 shrink-0 text-gold-500" aria-hidden /> {SITE.address}
          </p>
          <ul className="mt-5 flex gap-2">
            {SOCIALS.map(({ href, label, icon: Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noreferrer" aria-label={label} className="flex size-11 items-center justify-center rounded-full border border-ink-700 hover:border-gold-500 hover:text-gold-500">
                  <Icon className="size-4" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
        {/* Mobile: columns collapse into accordions (Figma) */}
        <div className="order-3 border-t border-ink-700 md:hidden">
          {COLUMNS.map(col => (
            <details key={col.title} className="group border-b border-ink-700">
              <summary className="flex h-12 cursor-pointer list-none items-center justify-between text-sm font-medium text-white">
                {col.title}
                <Plus className="size-4 transition-transform group-open:rotate-45" aria-hidden />
              </summary>
              <ul className="pb-3">
                {(col.links as readonly (readonly [string, string])[]).map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="flex min-h-11 items-center text-sm hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
                {col.title === 'Help' && (
                  <li>
                    <CookieSettingsLink />
                  </li>
                )}
              </ul>
            </details>
          ))}
        </div>
        {COLUMNS.map(col => (
          <div key={col.title} className="hidden md:block">
            <h2 className="font-sans text-overline text-gold-500">{col.title}</h2>
            <ul className="mt-3 flex flex-col">
              {(col.links as readonly (readonly [string, string])[]).map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="flex min-h-11 items-center text-sm hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
              {col.title === 'Help' && (
                <li>
                  <CookieSettingsLink />
                </li>
              )}
            </ul>
          </div>
        ))}
        <div className="order-2 md:order-none">
          <h2 className="font-sans text-sm font-semibold text-white">Join the FBI list</h2>
          <p className="mt-2 text-sm text-ink-300">New drops, restocks and members-only sales. No spam.</p>
          <NewsletterForm source="footer" dark className="mt-4" />
        </div>
      </div>
      <div className="border-t border-ink-700">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-ink-300 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p>
            © {new Date().getFullYear()} {SITE.legalName} · {SITE.cac} · Lagos, Nigeria
          </p>
          <ul className="flex flex-wrap items-center gap-2" aria-label="Payment methods">
            {['Visa', 'Mastercard', 'Verve', 'Bank transfer'].map(p => (
              <li key={p} className="rounded-sm bg-white px-2 py-1 text-[11px] font-medium text-ink-900">
                {p}
              </li>
            ))}
            <li className="flex items-center gap-1 pl-1">
              <Lock className="size-3" aria-hidden /> Secured by Paystack
            </li>
          </ul>
        </div>
        {/* Developer credit, last line of the site */}
        <p className="mx-auto max-w-7xl border-t border-ink-800 px-4 py-4 text-center text-xs text-ink-300 lg:px-8">
        Built by Babsdigitals
      </p>
      </div>
    </footer>
  )
}
