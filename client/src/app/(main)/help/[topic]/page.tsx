import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CookieSettingsButton } from '@/components/cookie-consent'
import { BackLink } from '@/components/back-link'

const TOPICS = {
  delivery: {
    title: 'Delivery',
    body: [
      ['Delivery times', 'Lagos: 1–2 working days. Other cities we deliver to: 2–5 working days. You will see the estimate for your area at checkout.'],
      ['Delivery fees', 'Fees depend on your area. In Lagos they start from ₦3,500. Pick your state and area at checkout to see the exact fee before you pay.'],
      ['Pick up in store', 'Prefer to collect? Choose store pickup at checkout and collect from Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island. No delivery fee.'],
      ['Problem with an order?', 'Message us on WhatsApp with your order number and we will sort it out.'],
    ],
  },
  about: {
    title: 'Wear confidence at an affordable price',
    body: [
      ['Who we are', 'FBI Collections is a Lagos women’s clothing brand: dresses, tops, bottoms and sets for work, owambe, weekends and travel — designed to look premium without the premium price.'],
      ['Quality you can feel', 'Every piece is checked before dispatch. We choose fabrics that breathe in Lagos heat and hold their shape after washing.'],
      ['Prices that make sense', 'Most pieces sit between ₦15,000 and ₦80,000. Sign up to the newsletter for early access to drops and members-only sales.'],
      ['Visit our store', 'Shop in person or pick up your online order from our store at Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island.'],
    ],
  },
  privacy: {
    title: 'Privacy & cookies',
    body: [
      ['What we collect', 'The details you give us to deliver your order: name, email, phone and address. Payments are handled by Paystack; we never see or store your card details.'],
      ['Essential cookies', 'Keep you signed in, remember your cart and protect the site. These are always on because the shop cannot work without them.'],
      ['Marketing cookies', 'Only if you tap Accept: Meta (Facebook and Instagram), TikTok, Snapchat and Google measure which of our ads lead to visits and orders. Your email and phone are scrambled (hashed) before they are shared with them.'],
      ['Changing your mind', 'Tap “Cookie settings” below (also in the Help section at the bottom of every page) to accept or reject marketing cookies at any time.'],
      ['Your rights', `Under the Nigeria Data Protection Act 2023 you can ask to see, correct or delete your data. Email fbicollectionsltd@gmail.com.`],
    ],
  },
  faq: {
    title: 'Frequently asked questions',
    body: [
      ['How long does delivery take?', 'Lagos: 1–2 working days, or same day with Express if you order before 12 noon. Other states: 2–8 working days. You see the exact estimate at checkout.'],
      ['Do you deliver outside Lagos?', 'Yes — to all 36 states and the FCT. Fees depend on your state and are shown before you pay.'],
      ['Can I change my delivery address after ordering?', 'Message us on WhatsApp with your order number as soon as possible. We can change it until the order ships.'],
      ['How do I track my order?', 'Sign in and open My account → Orders, or use Track an order with your email and order number. Shipped orders show the courier tracking number.'],
      ['Can I pay on delivery?', 'Not at the moment. Pay securely by card or bank transfer through Paystack.'],
      ['What if my order arrives damaged?', 'Message us on WhatsApp with your order number and a photo as soon as it arrives, and we’ll sort it out.'],
    ],
  },
  'size-guide': {
    title: 'Size guide',
    body: [
      ['UK sizes (bust / waist / hip, cm)', 'UK 6: 78/60/86 · UK 8: 82/64/90 · UK 10: 86/68/94 · UK 12: 91/73/99 · UK 14: 96/78/104 · UK 16: 101/83/109 · UK 18: 106/88/114 · UK 20: 111/93/119 · UK 22: 116/98/124. Most FBI pieces are sized in UK numbers.'],
      ['UK numbers and letters', 'Roughly: UK 6 = XS, 8 = S, 10 = M, 12 = L, 14 = XL, 16 = XXL, 18 = 3XL. On any product page you can switch between UK and S/M/L. It only changes how sizes are shown; you always get the size the product lists.'],
      ['Between sizes?', 'Linen and lounge pieces are cut relaxed, so size down. Bandage dresses and tailoring are cut close, so size up. Each review shows whether the piece runs small or large.'],
    ],
  },
} as const

type Topic = keyof typeof TOPICS

export function generateStaticParams() {
  return Object.keys(TOPICS).map(topic => ({ topic }))
}

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> {
  const { topic } = await params
  return { title: TOPICS[topic as Topic]?.title ?? 'Help' }
}

export default async function HelpPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params
  const page = TOPICS[topic as Topic]
  if (!page) notFound()

  return (
    <article className="mx-auto max-w-2xl px-4 py-8">
      <BackLink href="/" label="Home" />
      <h1 className="mt-2 text-4xl">{page.title}</h1>
      {(page.body as readonly (readonly [string, string])[]).map(([heading, text]) => (
        <section key={heading} className="mt-8">
          <h2 className="text-xl">{heading}</h2>
          <p className="mt-2 leading-relaxed text-ink-700">{text}</p>
          {topic === 'privacy' && heading === 'Changing your mind' && (
            <div className="mt-3">
              <CookieSettingsButton />
            </div>
          )}
        </section>
      ))}
    </article>
  )
}
