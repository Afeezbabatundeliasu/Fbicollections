'use client'

import { ChevronDown, Eye, GripVertical, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { InputField, TextareaField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Hero } from '@/app/(main)/_sections/hero'
import { adminApi, type HeroTile, type HomeSection, type HomepageContent } from '@/features/admin/api'
import { useContent, useContentMutations } from '@/features/admin/use-admin'
import { DEFAULT_ANNOUNCEMENTS, DEFAULT_HERO_TILES, DEFAULT_HIGHLIGHTS, DEFAULT_TRUST, resolveHeroTiles, STORE_LINKS } from '@/lib/home-defaults'
import { cloudinaryLoader } from '@/lib/image'
import { notify } from '@/lib/notify'
import { cn, formatDate } from '@/lib/utils'
import { Card, Modal, PageHeader, SaveBar, Switch } from '../_components/ui'
import { activeSeason, AUTO_DATES, newYearNumber, type SeasonalSettings, type SeasonMode } from '@/lib/season'

const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 3600_000).toISOString().slice(0, 16) : '')
const fromLocal = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null)


const SEASON_OPTIONS: { value: SeasonMode; label: string; hint: string }[] = [
  { value: 'auto', label: 'Automatic (recommended)', hint: `Christmas ${AUTO_DATES.christmasFrom}–${AUTO_DATES.christmasTo} Dec, New Year 27 Dec–${AUTO_DATES.newYearTo} Jan, then off by itself` },
  { value: 'christmas', label: 'Christmas now', hint: 'Show the Christmas look until you change it' },
  { value: 'newyear', label: 'New Year now', hint: 'Show the New Year look until you change it' },
  { value: 'off', label: 'Off', hint: 'No decorations' },
]
/** A07 — Homepage content: hero, announcement, promo, lookbook, testimonials, Instagram, newsletter + section order. Edit a draft, then publish. */
export default function ContentPage() {
  const { data, isLoading, isError, refetch } = useContent()
  const { save, publish } = useContentMutations()
  const [draft, setDraft] = useState<HomepageContent | null>(null)
  const [preview, setPreview] = useState(false)
  useEffect(() => {
    if (data) setDraft(withDefaults(data.draft))
  }, [data])

  // Warn before leaving with unsaved edits
  const unsaved = Boolean(data && draft && JSON.stringify(draft) !== JSON.stringify(withDefaults(data.draft)))
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  if (isError) return <ErrorState message="Homepage content didn't load." onRetry={() => refetch()} />
  if (isLoading || !data || !draft) return <Skeleton className="mx-auto h-[600px] max-w-[1280px] rounded-md" />

  const dirty = unsaved
  const patch = <K extends keyof HomepageContent>(key: K, value: Partial<HomepageContent[K]> | HomepageContent[K]) =>
    setDraft(d => (d ? { ...d, [key]: Array.isArray(value) ? value : { ...(d[key] as object), ...(value as object) } } : d))

  const hidden = (key: string) => draft.sections.find(x => x.key === key)?.visible === false
  const seasonal: SeasonalSettings = draft.seasonal ?? { mode: 'auto' }
  const nowShowing = activeSeason(seasonal)
  const tiles = draft.hero.tiles ?? []
  const setTile = (i: number, p: Partial<HeroTile>) => {
    const next = [0, 1, 2].map(j => ({ ...(tiles[j] ?? { imageUrl: null, label: '', link: '' }), ...(j === i ? p : {}) }))
    // Keep the legacy hero.imageUrl in step with the big photo
    patch('hero', { tiles: next, imageUrl: next[0].imageUrl })
  }
  const highlights = draft.hero.highlights ?? []
  const extraLines = draft.announcement.messages ?? []

  const publishNow = async () => {
    if (dirty) await save.mutateAsync(draft)
    publish.mutate()
  }

  return (
    <div className="mx-auto max-w-[1280px] pb-24 lg:pb-0">
      <datalist id="store-links">
        {STORE_LINKS.map(l => (
          <option key={l.href} value={l.href}>
            {l.label}
          </option>
        ))}
      </datalist>
      <SaveBar dirty={dirty} saving={save.isPending} onDiscard={() => setDraft(withDefaults(data.draft))} onSave={() => save.mutate(draft)} saveLabel="Save draft" />
      <PageHeader
        title="Homepage content"
        subtitle={`${data.hasUnpublished || dirty ? 'Draft changes · ' : ''}${data.publishedAt ? `last published ${formatDate(data.publishedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'not published yet'}${data.updatedBy ? ` · ${data.updatedBy}` : ''}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setPreview(true)}>
              <Eye /> Preview
            </Button>
            <Button loading={publish.isPending || save.isPending} disabled={!dirty && !data.hasUnpublished} onClick={publishNow}>
              Publish changes
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Card title="Hero banner">
            <h3 className="text-sm font-medium">Collage photos</h3>
            <p className="mt-1 text-xs text-muted-foreground">Portrait photos work best (4:5). The big photo shows first on phones. Leave a photo empty to use the built-in one.</p>
            <ul className="mt-3 grid gap-4 sm:grid-cols-3">
              {[0, 1, 2].map(i => {
                const shown = resolveHeroTiles(draft.hero)[i]
                const own = tiles[i]?.imageUrl
                return (
                  <li key={i} className="space-y-2 rounded-sm border border-border p-3">
                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{i === 0 ? 'Big photo' : i === 1 ? 'Top right' : 'Bottom right'}</p>
                    <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-ink-100">
                      <Image src={shown.imageUrl} alt="" fill sizes="200px" loader={cloudinaryLoader} className="object-cover" />
                      {!own && <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px]">Built-in</span>}
                      {own && (
                        <button type="button" onClick={() => setTile(i, { imageUrl: null })} className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-white/90" aria-label="Remove photo (use the built-in one)">
                          <X className="size-4" />
                        </button>
                      )}
                    </div>
                    <ImageButton label={own ? 'Replace photo' : 'Upload photo'} onUploaded={url => setTile(i, { imageUrl: url })} />
                    <InputField label="Label" value={tiles[i]?.label ?? ''} placeholder={DEFAULT_HERO_TILES[i].label} maxLength={24} onChange={e => setTile(i, { label: e.target.value })} />
                    <LinkField label="Opens" value={tiles[i]?.link ?? ''} placeholder={DEFAULT_HERO_TILES[i].link} onChange={v => setTile(i, { link: v })} />
                  </li>
                )
              })}
            </ul>

            <h3 className="mt-6 text-sm font-medium">Words and buttons</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <InputField label="Eyebrow" value={draft.hero.eyebrow} onChange={e => patch('hero', { eyebrow: e.target.value })} containerClassName="sm:col-span-2" placeholder="End of Year Sale" />
              <InputField label="Headline" value={draft.hero.headline} maxLength={60} onChange={e => patch('hero', { headline: e.target.value })} containerClassName="sm:col-span-2" hint={`${draft.hero.headline.length}/60`} />
              <TextareaField label="Subtext" rows={2} value={draft.hero.subtext} onChange={e => patch('hero', { subtext: e.target.value })} containerClassName="sm:col-span-2" />
              <InputField label="Button label" value={draft.hero.primaryLabel} onChange={e => patch('hero', { primaryLabel: e.target.value })} />
              <LinkField label="Button link" value={draft.hero.primaryLink} onChange={v => patch('hero', { primaryLink: v })} />
              <InputField label="Second button label" optional value={draft.hero.secondaryLabel} onChange={e => patch('hero', { secondaryLabel: e.target.value })} hint="Leave empty to hide it" />
              <LinkField label="Second button link" optional value={draft.hero.secondaryLink} onChange={v => patch('hero', { secondaryLink: v })} />
            </div>

            <h3 className="mt-6 text-sm font-medium">Tick lines under the buttons</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map(i => (
                <InputField
                  key={i}
                  label={`Line ${i + 1}`}
                  optional
                  maxLength={32}
                  value={highlights[i] ?? ''}
                  placeholder={DEFAULT_HIGHLIGHTS[i]}
                  onChange={e => patch('hero', { highlights: [0, 1, 2].map(j => (j === i ? e.target.value : (highlights[j] ?? ''))) })}
                />
              ))}
            </div>

            <h3 className="mt-6 text-sm font-medium">Schedule</h3>
            <p className="mt-1 text-xs text-muted-foreground">Optional. Outside these dates the hero shows the standard words; the photos stay.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <InputField label="Show from" optional type="datetime-local" value={toLocal(draft.hero.showFrom)} onChange={e => patch('hero', { showFrom: fromLocal(e.target.value) })} />
              <InputField label="Until" optional type="datetime-local" value={toLocal(draft.hero.until)} onChange={e => patch('hero', { until: fromLocal(e.target.value) })} />
            </div>
          </Card>

          <Card title="Announcement bar">
            <Switch label="Show on all pages" checked={draft.announcement.enabled} onChange={v => patch('announcement', { enabled: v })} />
            <InputField label="Main message" containerClassName="mt-2" value={draft.announcement.message} maxLength={90} onChange={e => patch('announcement', { message: e.target.value })} hint={`Keep under 70 characters for mobile · ${draft.announcement.message.length}`} />
            <p className="mt-4 text-sm font-medium">More messages (rotate every few seconds)</p>
            <ul className="mt-2 space-y-2">
              {extraLines.map((m, i) => (
                <li key={i} className="flex items-end gap-2">
                  <InputField label={`Message ${i + 2}`} containerClassName="flex-1" value={m} maxLength={90} onChange={e => patch('announcement', { messages: extraLines.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <Button variant="ghost" size="icon" onClick={() => patch('announcement', { messages: extraLines.filter((_, j) => j !== i) })} aria-label={`Remove message ${i + 2}`}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="outline" className="mt-3" disabled={extraLines.length >= 3} onClick={() => patch('announcement', { messages: [...extraLines, ''] })}>
              <Plus /> Add message
            </Button>
          </Card>

          <Card title="Seasonal decorations">
            <p className="text-sm text-muted-foreground">Santa hat on the logo, a tree and light snow in the hero (Christmas), or a gold {newYearNumber()} with sparkles (New Year). Your hero words and photos don&apos;t change.</p>
            <fieldset className="mt-4">
              <legend className="mb-2 text-sm font-medium">Show</legend>
              <div className="grid gap-2">
                {SEASON_OPTIONS.map(o => {
                  const on = seasonal.mode === o.value
                  return (
                    <label key={o.value} className={cn('flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border px-4 py-2', on ? 'border-ink-900 bg-gold-50' : 'border-border bg-surface')}>
                      <input type="radio" name="season-mode" value={o.value} checked={on} onChange={() => patch('seasonal', { ...seasonal, mode: o.value })} className="size-[18px] accent-ink-900" />
                      <span>
                        <span className="block text-sm font-medium">{o.label}</span>
                        <span className="block text-xs text-muted-foreground">{o.hint}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <p className="mt-3 text-sm">
              Showing now: <strong>{nowShowing === 'christmas' ? 'Christmas look' : nowShowing === 'newyear' ? 'New Year look' : 'no decorations'}</strong>
              <span className="text-muted-foreground"> (after you publish)</span>
            </p>
            <InputField
              label="Christmas message in the top bar"
              containerClassName="mt-4"
              optional
              value={seasonal.christmasMessage ?? ''}
              maxLength={90}
              placeholder="Merry Christmas from FBI Collections"
              onChange={e => patch('seasonal', { ...seasonal, christmasMessage: e.target.value })}
              hint="Shows first in the top bar while the Christmas look is on. Leave empty to keep only your normal messages."
            />
            <InputField
              label="New Year message in the top bar"
              containerClassName="mt-3"
              optional
              value={seasonal.newYearMessage ?? ''}
              maxLength={90}
              placeholder={`Happy New Year ${newYearNumber()} from FBI Collections`}
              onChange={e => patch('seasonal', { ...seasonal, newYearMessage: e.target.value })}
              hint="Shows first in the top bar while the New Year look is on. Leave empty to keep only your normal messages."
            />
          </Card>

          <Collapsible title="Why shop with us" hidden={hidden('trust')}>
            <p className="text-sm text-muted-foreground">The row of 4 under the hero. Icons stay the same: delivery, help, payment, store.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {DEFAULT_TRUST.map((d, i) => (
                <div key={i} className="space-y-2 rounded-sm border border-border p-3">
                  <InputField label={`Item ${i + 1} title`} value={draft.trust?.[i]?.title ?? ''} placeholder={d.title} maxLength={36} onChange={e => patch('trust', DEFAULT_TRUST.map((x, j) => (j === i ? { ...(draft.trust?.[j] ?? x), title: e.target.value } : (draft.trust?.[j] ?? x))))} />
                  <InputField label="Small text" value={draft.trust?.[i]?.body ?? ''} placeholder={d.body} maxLength={48} onChange={e => patch('trust', DEFAULT_TRUST.map((x, j) => (j === i ? { ...(draft.trust?.[j] ?? x), body: e.target.value } : (draft.trust?.[j] ?? x))))} />
                </div>
              ))}
            </div>
          </Collapsible>

          <Collapsible title="Promo banner" hidden={hidden('promo')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField label="Eyebrow" value={draft.promo.eyebrow} onChange={e => patch('promo', { eyebrow: e.target.value })} />
              <InputField label="Discount code shown" optional value={draft.promo.code} onChange={e => patch('promo', { code: e.target.value.toUpperCase() })} hint="Leave empty for a sale with no code. Must exist in Discounts" />
              <InputField label="Title" value={draft.promo.title} onChange={e => patch('promo', { title: e.target.value })} containerClassName="sm:col-span-2" />
              <TextareaField label="Body" rows={2} value={draft.promo.body} onChange={e => patch('promo', { body: e.target.value })} containerClassName="sm:col-span-2" />
              <InputField label="Button text" optional value={draft.promo.ctaLabel ?? ''} onChange={e => patch('promo', { ctaLabel: e.target.value })} placeholder="Shop the sale" hint="Used when there's no code" />
              <LinkField label="Button link" optional value={draft.promo.ctaLink ?? ''} onChange={v => patch('promo', { ctaLink: v })} placeholder="/shop?onSale=true" />
            </div>
          </Collapsible>

          <Collapsible title="Lookbook" hidden={hidden('lookbook')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField label="Eyebrow" value={draft.lookbook.eyebrow} onChange={e => patch('lookbook', { eyebrow: e.target.value })} />
              <InputField label="Collection" value={draft.lookbook.collection} onChange={e => patch('lookbook', { collection: e.target.value })} hint="Products tagged with this collection" />
              <InputField label="Title" value={draft.lookbook.title} onChange={e => patch('lookbook', { title: e.target.value })} containerClassName="sm:col-span-2" />
              <TextareaField label="Body" rows={2} value={draft.lookbook.body} onChange={e => patch('lookbook', { body: e.target.value })} containerClassName="sm:col-span-2" />
              <div className="flex items-center gap-3 sm:col-span-2">
                {draft.lookbook.imageUrl && (
                  <div className="relative aspect-[4/5] w-20 overflow-hidden rounded-sm">
                    <Image src={draft.lookbook.imageUrl} alt="" fill sizes="80px" loader={cloudinaryLoader} className="object-cover" />
                  </div>
                )}
                <ImageButton label={draft.lookbook.imageUrl ? 'Replace image' : 'Add image'} onUploaded={url => patch('lookbook', { imageUrl: url })} />
                {draft.lookbook.imageUrl && (
                  <button type="button" onClick={() => patch('lookbook', { imageUrl: null })} className="min-h-11 text-sm text-error-700 underline underline-offset-4">
                    Remove image
                  </button>
                )}
              </div>
            </div>
          </Collapsible>

          <Collapsible title={`Testimonials (${draft.testimonials.length})`} hidden={hidden('testimonials')}>
            <ul className="space-y-4">
              {draft.testimonials.map((t, i) => (
                <li key={i} className="grid gap-3 rounded-sm border border-border p-3 sm:grid-cols-2">
                  <TextareaField label="Quote" rows={2} value={t.quote} onChange={e => patch('testimonials', draft.testimonials.map((x, j) => (j === i ? { ...x, quote: e.target.value } : x)))} containerClassName="sm:col-span-2" />
                  <InputField label="Name" value={t.name} onChange={e => patch('testimonials', draft.testimonials.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <InputField label="City" value={t.city} onChange={e => patch('testimonials', draft.testimonials.map((x, j) => (j === i ? { ...x, city: e.target.value } : x)))} />
                  <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => patch('testimonials', draft.testimonials.filter((_, j) => j !== i))}>
                    <Trash2 /> Remove
                  </Button>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="outline" className="mt-3" disabled={draft.testimonials.length >= 6} onClick={() => patch('testimonials', [...draft.testimonials, { quote: '', name: '', city: '' }])}>
              <Plus /> Add testimonial
            </Button>
          </Collapsible>

          <Collapsible title={`Instagram feed (${draft.ugc.length})`} hidden={hidden('instagram')}>
            <p className="mb-3 text-sm text-muted-foreground">Up to 6 customer photos you have permission to share. Square works best. Add the post link so a tap opens it.</p>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {draft.ugc.map((u, i) => (
                <li key={u.imageUrl} className="space-y-1">
                  <div className="relative aspect-square overflow-hidden rounded-sm">
                    <Image src={u.imageUrl} alt={u.handle} fill sizes="120px" loader={cloudinaryLoader} className="object-cover" />
                    <button type="button" onClick={() => patch('ugc', draft.ugc.filter((_, j) => j !== i))} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-white/90" aria-label="Remove photo">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <input value={u.handle} onChange={e => patch('ugc', draft.ugc.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))} placeholder="@handle" aria-label="Instagram handle" className="h-9 w-full rounded-sm border border-ink-300 px-2 text-xs" />
                  <input value={u.link ?? ''} onChange={e => patch('ugc', draft.ugc.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))} placeholder="Post link (optional)" aria-label="Instagram post link" inputMode="url" className="h-9 w-full rounded-sm border border-ink-300 px-2 text-xs" />
                </li>
              ))}
              {draft.ugc.length < 6 && (
                <li>
                  <ImageButton tile label="Add" onUploaded={url => patch('ugc', [...draft.ugc, { imageUrl: url, handle: '' }])} />
                </li>
              )}
            </ul>
          </Collapsible>

          <Collapsible title="Newsletter" hidden={hidden('newsletter')}>
            <InputField label="Title" value={draft.newsletter.title} onChange={e => patch('newsletter', { title: e.target.value })} />
            <TextareaField label="Body" rows={2} value={draft.newsletter.body} onChange={e => patch('newsletter', { body: e.target.value })} />
          </Collapsible>
        </div>

        <div className="space-y-4 self-start lg:sticky lg:top-20">
        <Card title="Homepage sections">
          <p className="-mt-2 mb-3 text-xs text-muted-foreground">Drag to reorder. Hidden sections stay saved.</p>
          <Reorder.Group axis="y" values={draft.sections} onReorder={(s: HomeSection[]) => patch('sections', s)} className="divide-y divide-border">
            {draft.sections.map(s => (
              <SectionRow key={s.key} section={s} onToggle={v => patch('sections', draft.sections.map(x => (x.key === s.key ? { ...x, visible: v } : x)))} />
            ))}
          </Reorder.Group>
        </Card>
        <Card title="Set elsewhere">
          <ul className="space-y-2 text-sm">
            <li>
              <span className="font-medium">“Find your fit” photos:</span> each category&apos;s image in{' '}
              <Link href="/admin/categories" className="underline underline-offset-4">
                Categories
              </Link>
            </li>
            <li>
              <span className="font-medium">New arrivals / Best sellers:</span> filled automatically from{' '}
              <Link href="/admin/products" className="underline underline-offset-4">
                Products
              </Link>
            </li>
            <li>
              <span className="font-medium">Promo code box at checkout:</span>{' '}
              <Link href="/admin/settings" className="underline underline-offset-4">
                Settings
              </Link>
            </li>
          </ul>
        </Card>
        </div>
      </div>

      <Modal open={preview} onOpenChange={setPreview} title="Preview" description="How the top of the homepage will look" wide>
        {draft.announcement.enabled && <p className="bg-ink-900 px-4 py-2 text-center text-xs text-white">{draft.announcement.message}</p>}
        {/* The real storefront hero with the draft content */}
        <div className="pointer-events-none overflow-hidden rounded-sm">
          <Hero content={draft.hero} />
        </div>
        <p className="mt-3 text-sm font-medium">Sections, top to bottom</p>
        <ol className="mt-4 space-y-1 text-sm">
          {draft.sections.filter(s => s.visible).map((s, i) => (
            <li key={s.key} className="text-muted-foreground">
              {i + 1}. {s.label}
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  )
}

function SectionRow({ section, onToggle }: { section: HomeSection; onToggle: (v: boolean) => void }) {
  const controls = useDragControls()
  return (
    <Reorder.Item value={section} dragListener={false} dragControls={controls} className="flex items-center gap-2 bg-surface py-1">
      <button type="button" onPointerDown={e => controls.start(e)} className="flex size-11 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing" aria-label={`Drag ${section.label}`}>
        <GripVertical className="size-4" />
      </button>
      <div className={cn('flex-1', !section.visible && 'text-muted-foreground')}>
        <Switch label={section.label} checked={section.visible} onChange={onToggle} />
      </div>
    </Reorder.Item>
  )
}

function Collapsible({ title, hidden, children }: { title: string; hidden?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-md border border-border bg-surface">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex min-h-14 w-full items-center justify-between px-4 text-left sm:px-5">
        <span className="flex items-center gap-2 font-sans text-base font-semibold">
          {title}
          {hidden && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs font-normal text-muted-foreground">Hidden on homepage</span>}
        </span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="space-y-4 px-4 pb-5 sm:px-5">{children}</div>}
    </section>
  )
}

function ImageButton({ label, onUploaded, tile }: { label: string; onUploaded: (url: string) => void; tile?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const onFile = async (f?: File) => {
    if (!f) return
    if (f.size > 25 * 1024 * 1024) return notify.error('Image must be 25MB or smaller')
    setBusy(true)
    try {
      const { data } = await adminApi.uploadContentImage(f)
      onUploaded(data.url)
    } catch (err) {
      notify.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {tile ? (
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-ink-300 text-xs text-muted-foreground hover:border-ink-700">
          <ImagePlus className="size-5" aria-hidden />
          {busy ? 'Uploading…' : label}
        </button>
      ) : (
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="min-h-11 text-sm underline underline-offset-4 hover:text-brand-text">
          {busy ? 'Uploading…' : label}
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={label}
        onChange={e => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}

/** Older saved content predates some fields; fill them so everything is editable. Empty = use the built-in default. */
function withDefaults(c: HomepageContent): HomepageContent {
  return {
    ...c,
    announcement: { ...c.announcement, messages: c.announcement.messages ?? DEFAULT_ANNOUNCEMENTS.slice(1) },
    hero: {
      ...c.hero,
      tiles: [0, 1, 2].map(i => c.hero.tiles?.[i] ?? { imageUrl: i === 0 ? c.hero.imageUrl : null, label: '', link: '' }),
      highlights: c.hero.highlights ?? [...DEFAULT_HIGHLIGHTS],
    },
    trust: c.trust ?? DEFAULT_TRUST.map(t => ({ ...t })),
  }
}

/** Link input with common store pages to pick from (any /path or https:// link also works). */
function LinkField({ label, value, onChange, placeholder, optional }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; optional?: boolean }) {
  const bad = value.trim() !== '' && !/^(\/|https?:\/\/)/.test(value.trim())
  return (
    <>
      {/* Suggestions come from the single <datalist id="store-links"> on the page */}
      <InputField label={label} optional={optional} value={value} placeholder={placeholder ?? '/shop'} list="store-links" inputMode="url" onChange={e => onChange(e.target.value)} error={bad ? 'Start with / for a store page, or https:// for another site' : undefined} hint={bad ? undefined : 'Pick a page or paste a link'} />
    </>
  )
}
