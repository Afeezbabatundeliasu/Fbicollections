'use client'

import { ClipboardPaste, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { InputField, SelectField, TextareaField } from '@/components/ui/field'
import type { AreaInput, ShippingArea, ShippingZone, StoreSettings, ZoneInput } from '@/features/admin/api'
import { useSaveSettings, useZoneMutations, useZones } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { NIGERIAN_STATES } from '@/lib/constants'
import { cn, formatNaira } from '@/lib/utils'
import { Card, ConfirmDialog, Modal, PageHeader, Switch, Table, TableSkeleton } from '../_components/ui'

const EMPTY: ZoneInput = { name: '', states: [], standardFee: 0, expressFee: null, etaMinDays: 2, etaMaxDays: 4, areasOnly: false, deliveryType: 'doorstep', sort: 0 }
const eta = (z: Pick<ShippingZone, 'etaMinDays' | 'etaMaxDays'>) => (z.etaMinDays === z.etaMaxDays ? `${z.etaMinDays} day${z.etaMinDays === 1 ? '' : 's'}` : `${z.etaMinDays}–${z.etaMaxDays} days`)

/** A08 — Delivery: zones (states → default fee, ETA), areas inside each state with their own fees, pickup, courier. */
export default function DeliveryPage() {
  const { data, isLoading, isError, refetch } = useZones()
  const [editing, setEditing] = useState<ShippingZone | 'new' | null>(null)
  const [deleting, setDeleting] = useState<ShippingZone | null>(null)
  const { remove } = useZoneMutations()
  const covered = new Set((data?.zones ?? []).flatMap(z => z.states))
  const missing = NIGERIAN_STATES.filter(s => !covered.has(s))

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Delivery settings"
        subtitle="Customers pick their state, then their area. A listed area uses its own fee; otherwise the zone’s default fee applies."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Add zone
          </Button>
        }
      />

      {isError ? (
        <ErrorState message="Delivery settings didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={6} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-3">
            {missing.length > 0 && (
              <p className="rounded-sm bg-warning-50 px-4 py-3 text-sm text-warning-700">
                Customers in {missing.join(', ')} can’t check out until you add {missing.length === 1 ? 'it' : 'them'} to a zone.
              </p>
            )}
            <div className="hidden md:block">
              <Table head={['Zone', 'Default fee', 'Express', 'Delivery time', 'Areas', '']}>
                {data.zones.map(z => (
                  <tr key={z.id} className="hover:bg-ivory">
                    <td className="px-4 py-3">
                      <span className="font-medium">{z.name}</span>
                      <span className="ml-2 rounded-full bg-ivory px-2 py-0.5 text-xs">{z.deliveryType === 'park' ? 'Park delivery' : 'Doorstep'}</span>
                      <span className="block max-w-xs truncate text-xs text-muted-foreground" title={z.states.join(', ')}>
                        {z.states.length === 1 ? z.states[0] : `${z.states.length} states · ${z.states.slice(0, 3).join(', ')}${z.states.length > 3 ? '…' : ''}`}
                      </span>
                    </td>
                    <td className="px-4 py-3">{z.areasOnly ? <span className="text-muted-foreground">—</span> : formatNaira(z.standardFee)}</td>
                    <td className="px-4 py-3">{z.expressFee !== null ? formatNaira(z.expressFee) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3">{eta(z)}</td>
                    <td className="px-4 py-3">
                      {data.areas.filter(a => z.states.includes(a.state) && a.isActive).length}
                      {z.areasOnly && <span className="block text-xs text-muted-foreground">Listed areas only</span>}
                    </td>
                    <td className="px-2 py-3 text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" onClick={() => setEditing(z)} aria-label={`Edit ${z.name}`}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleting(z)} aria-label={`Delete ${z.name}`}>
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="space-y-2 md:hidden">
              {data.zones.map(z => (
                <li key={z.id}>
                  <button onClick={() => setEditing(z)} className="w-full rounded-md border border-border bg-surface p-4 text-left">
                    <span className="flex justify-between text-sm font-medium">
                      <span>
                        {z.name} · <span className="font-normal text-muted-foreground">{z.deliveryType === 'park' ? 'Park' : 'Doorstep'}</span>
                      </span>
                      <span>{formatNaira(z.standardFee)}</span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {eta(z)} · {z.expressFee !== null ? `Express ${formatNaira(z.expressFee)} · ` : ''}
                      {data.areas.filter(a => z.states.includes(a.state) && a.isActive).length} areas{z.areasOnly ? ' (listed only)' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <MethodsCard settings={data.settings} />
          <div className="lg:col-span-2">
            <AreasCard zones={data.zones} areas={data.areas} />
          </div>
        </div>
      )}

      {editing && <ZoneModal key={editing === 'new' ? 'new' : editing.id} zone={editing === 'new' ? null : editing} taken={new Map((data?.zones ?? []).filter(z => editing === 'new' || z.id !== editing.id).flatMap(z => z.states.map(s => [s, z.name] as const)))} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={o => !o && setDeleting(null)}
        title={`Remove ${deleting?.name}?`}
        body={`Customers in ${deleting?.states.join(', ')} won't be able to check out until those states are in another zone.`}
        confirmLabel="Remove zone"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  )
}

function MethodsCard({ settings }: { settings: StoreSettings }) {
  const save = useSaveSettings()
  const [v, setV] = useState(settings)
  useEffect(() => setV(settings), [settings])
  const dirty = (['pickupEnabled', 'pickupLocation', 'pickupReadyText', 'courierPartner', 'expressCutoff'] as const).some(k => v[k] !== settings[k])
  return (
    <Card title="Methods">
      <div className="space-y-4">
        <InputField label="Courier partner" value={v.courierPartner} onChange={e => setV({ ...v, courierPartner: e.target.value })} hint="Shown with tracking numbers" />
        <InputField label="Express cut-off (Lagos time)" type="time" value={v.expressCutoff} onChange={e => setV({ ...v, expressCutoff: e.target.value })} hint="Orders after this ship next day" />
        <Switch label="Store pickup" description="Free · customer collects" checked={v.pickupEnabled} onChange={x => setV({ ...v, pickupEnabled: x })} />
        {v.pickupEnabled && (
          <>
            <InputField label="Pickup location" value={v.pickupLocation} onChange={e => setV({ ...v, pickupLocation: e.target.value })} />
            <InputField label="Ready in" value={v.pickupReadyText} onChange={e => setV({ ...v, pickupReadyText: e.target.value })} />
          </>
        )}
        <Button block disabled={!dirty} loading={save.isPending} onClick={() => save.mutate({ courierPartner: v.courierPartner, expressCutoff: v.expressCutoff, pickupEnabled: v.pickupEnabled, pickupLocation: v.pickupLocation, pickupReadyText: v.pickupReadyText })}>
          Save methods
        </Button>
      </div>
    </Card>
  )
}

function ZoneModal({ zone, taken, onClose }: { zone: ShippingZone | null; taken: Map<string, string>; onClose: () => void }) {
  const { save } = useZoneMutations()
  const [v, setV] = useState<ZoneInput>(zone ? { ...zone } : EMPTY)
  const [express, setExpress] = useState(zone?.expressFee !== null && zone !== null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const num = (s: string) => Number(s.replace(/\D/g, '')) || 0

  const submit = () => {
    const e: Record<string, string> = {}
    if (v.name.trim().length < 2) e.name = 'Name the zone'
    if (!v.states.length) e.states = 'Pick at least one state'
    if (v.etaMaxDays < v.etaMinDays) e.etaMaxDays = 'Max must be ≥ min'
    setErrors(e)
    if (Object.keys(e).length) return
    save.mutate(
      { id: zone?.id, body: { ...v, expressFee: express ? v.expressFee ?? 0 : null } },
      { onSuccess: onClose, onError: err => err instanceof ApiError && setErrors(Object.fromEntries(err.fieldIssues.map(i => [i.path, i.message]))) }
    )
  }

  return (
    <Modal
      open
      wide
      onOpenChange={o => !o && onClose()}
      title={zone ? `Edit ${zone.name}` : 'Add zone'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            Save zone
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <InputField label="Zone name" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} error={errors.name} placeholder="South West" />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">States ({v.states.length})</legend>
          <div className="flex flex-wrap gap-2">
            {NIGERIAN_STATES.map(s => {
              const on = v.states.includes(s)
              const other = taken.get(s)
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  disabled={Boolean(other)}
                  title={other ? `In ${other}` : undefined}
                  onClick={() => setV({ ...v, states: on ? v.states.filter(x => x !== s) : [...v.states, s] })}
                  className={cn('min-h-9 rounded-full border px-3 text-xs', on ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 hover:border-ink-700', other && 'cursor-not-allowed border-dashed text-ink-300')}
                >
                  {on && <MapPin className="mr-1 inline size-3" aria-hidden />}
                  {s}
                </button>
              )
            })}
          </div>
          {errors.states && <p className="mt-2 text-sm text-error-700">{errors.states}</p>}
          <p className="mt-2 text-xs text-muted-foreground">Greyed-out states already belong to another zone.</p>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <InputField label="Default fee (₦)" inputMode="numeric" value={String(v.standardFee)} onChange={e => setV({ ...v, standardFee: num(e.target.value) })} hint="For areas not listed" disabled={v.areasOnly} />
          <InputField label="ETA from (days)" inputMode="numeric" value={String(v.etaMinDays)} onChange={e => setV({ ...v, etaMinDays: num(e.target.value) })} />
          <InputField label="ETA to (days)" inputMode="numeric" value={String(v.etaMaxDays)} onChange={e => setV({ ...v, etaMaxDays: num(e.target.value) })} error={errors.etaMaxDays} />
        </div>
        <Switch label="Offer express" checked={express} onChange={setExpress} />
        {express && <InputField label="Express fee (₦)" inputMode="numeric" value={String(v.expressFee ?? '')} onChange={e => setV({ ...v, expressFee: num(e.target.value) })} />}
        <fieldset>
          <legend className="mb-2 text-sm font-medium">How orders get there</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['doorstep', 'Doorstep', 'Rider brings it to the street address (address required)'],
                ['park', 'Park delivery', 'Sent to the motor park in their town; they collect with their phone number (address optional)'],
              ] as const
            ).map(([value, label, help]) => (
              <label key={value} className={cn('flex cursor-pointer gap-3 rounded-sm border p-3 text-sm', v.deliveryType === value ? 'border-ink-900 bg-gold-50' : 'border-ink-300')}>
                <input type="radio" name="delivery-type" checked={v.deliveryType === value} onChange={() => setV({ ...v, deliveryType: value })} className="mt-0.5 size-4 accent-ink-900" />
                <span>
                  <span className="block font-medium">{label}</span>
                  <span className="text-muted-foreground">{help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Switch
          label="Deliver to listed areas only"
          description="Customers must pick one of the areas you list (no “Other area” option)"
          checked={v.areasOnly}
          onChange={x => setV({ ...v, areasOnly: x })}
        />
      </div>
    </Modal>
  )
}

/* ───────────── Areas: per-state list of places with their own fee ───────────── */

type Draft = AreaInput & { key: string }
let keySeq = 0
const toDraft = (a: AreaInput): Draft => ({ ...a, key: `a${++keySeq}` })

/**
 * Turns pasted lines like "Lekki 3500", "Victoria Island, ₦3,500" or "Ajah - 4000"
 * into areas. Duplicate names keep the last fee. Lines without a fee are reported.
 */
function parseAreaList(text: string): { areas: AreaInput[]; skipped: string[] } {
  const found = new Map<string, AreaInput>()
  const skipped: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^(.*?)[\s,:\-–]*₦?\s*([\d,]{3,})\s*$/)
    const name = m?.[1].replace(/\s+/g, ' ').trim()
    if (!m || !name || name.length < 2) {
      skipped.push(line)
      continue
    }
    found.set(name.toLowerCase(), { name, fee: Number(m[2].replace(/,/g, '')), etaMinDays: null, etaMaxDays: null, isActive: true, aliases: [] })
  }
  return { areas: [...found.values()], skipped }
}

function AreasCard({ zones, areas }: { zones: ShippingZone[]; areas: ShippingArea[] }) {
  const { saveAreas } = useZoneMutations()
  const states = useMemo(() => zones.flatMap(z => z.states).sort(), [zones])
  const [state, setState] = useState(states.includes('Lagos') ? 'Lagos' : (states[0] ?? ''))
  const saved = useMemo(() => areas.filter(a => a.state === state).map(({ name, fee, etaMinDays, etaMaxDays, isActive, aliases }) => ({ name, fee, etaMinDays, etaMaxDays, isActive, aliases })), [areas, state])
  const [rows, setRows] = useState<Draft[]>(() => saved.map(toDraft))
  const [paste, setPaste] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [skipped, setSkipped] = useState<string[]>([])
  const strip = (list: Draft[]): AreaInput[] =>
    list.map(d => {
      const { key, ...a } = d
      void key // React list key only; not sent to the server
      return a
    })
  const dirty = JSON.stringify(strip(rows)) !== JSON.stringify(saved)
  // Reload the rows when the state changes or fresh data arrives, but never over unsaved edits
  // (a background refetch used to wipe what you'd typed)
  const savedKey = `${state}|${JSON.stringify(saved)}`
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  const lastState = useRef(state)
  useEffect(() => {
    if (lastState.current !== state || !dirtyRef.current) setRows(saved.map(toDraft))
    lastState.current = state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey])
  const [justSaved, setJustSaved] = useState(false)
  useEffect(() => {
    if (dirty) setJustSaved(false)
  }, [dirty])
  const save = () =>
    saveAreas.mutate(
      { state, areas: strip(rows).map(a => ({ ...a, name: a.name.trim() })) },
      { onSuccess: () => setJustSaved(true) }
    )
  const names = rows.map(r => r.name.trim().toLowerCase())
  const dupes = new Set(names.filter((n, i) => n && names.indexOf(n) !== i))
  const invalid = rows.some(r => r.name.trim().length < 2) || dupes.size > 0
  const zone = zones.find(z => z.states.includes(state))
  const setRow = (key: string, patch: Partial<AreaInput>) => setRows(list => list.map(r => (r.key === key ? { ...r, ...patch } : r)))
  const num = (s: string) => Number(s.replace(/\D/g, '')) || 0

  const applyPaste = (mode: 'merge' | 'replace') => {
    const { areas: parsed, skipped: bad } = parseAreaList(paste)
    setSkipped(bad)
    if (!parsed.length) return
    setRows(list => {
      const base = mode === 'replace' ? [] : list
      const byName = new Map(base.map(r => [r.name.trim().toLowerCase(), r] as const))
      for (const a of parsed) {
        const existing = byName.get(a.name.toLowerCase())
        byName.set(a.name.toLowerCase(), existing ? { ...existing, fee: a.fee, isActive: true } : toDraft(a))
      }
      return [...byName.values()]
    })
    setPaste('')
    if (!bad.length) setPasteOpen(false)
  }

  if (!states.length) return null
  return (
    <Card title="Delivery areas">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="State"
          containerClassName="w-56"
          options={states.map(s => ({ value: s, label: `${s} (${areas.filter(a => a.state === s && a.isActive).length})` }))}
          value={state}
          onChange={e => {
            if (dirty && !window.confirm('Discard unsaved changes to this state’s areas?')) return
            setState(e.target.value)
            setSkipped([])
          }}
        />
        <Button variant="outline" onClick={() => setPasteOpen(o => !o)} aria-expanded={pasteOpen}>
          <ClipboardPaste /> Paste a list
        </Button>
        <Button variant="outline" onClick={() => setRows(list => [...list, toDraft({ name: '', fee: zone?.standardFee ?? 0, etaMinDays: null, etaMaxDays: null, isActive: true, aliases: [] })])}>
          <Plus /> Add area
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {zone?.areasOnly
          ? `${state} delivers to the areas below only.`
          : `Areas not listed pay the ${zone?.name ?? ''} default fee of ${formatNaira(zone?.standardFee ?? 0)}.`}{' '}
        Customers type their address; it&apos;s matched to an area by name or by “also matches” (e.g. VI, Benin City). Switched-off areas are ignored.
      </p>

      {pasteOpen && (
        <div className="mt-4 rounded-sm border border-border bg-ivory p-4">
          <TextareaField
            label={`Paste areas for ${state}, one per line`}
            rows={6}
            value={paste}
            onChange={e => setPaste(e.target.value)}
            placeholder={'Lekki 3500\nVictoria Island, 3500\nAjah - ₦4,000'}
            hint="Name then fee. Repeated names keep the last fee."
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => applyPaste('merge')} disabled={!paste.trim()}>
              Add to list
            </Button>
            <Button size="sm" variant="outline" onClick={() => applyPaste('replace')} disabled={!paste.trim()}>
              Replace list
            </Button>
          </div>
          {skipped.length > 0 && (
            <p className="mt-3 text-sm text-warning-700">
              Couldn’t read {skipped.length} line{skipped.length === 1 ? '' : 's'} (no fee?): {skipped.slice(0, 5).join(' · ')}
              {skipped.length > 5 ? '…' : ''}
            </p>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <p className="mt-4 rounded-sm bg-surface p-4 text-sm text-muted-foreground">No areas for {state} yet. Every address in {state} pays the default fee.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-sm border border-border">
          {rows.map(r => {
            const dupe = dupes.has(r.name.trim().toLowerCase())
            return (
              <li key={r.key} className={cn('grid grid-cols-[1fr_110px_auto_auto] items-center gap-2 p-2 sm:gap-3 sm:p-3', !r.isActive && 'bg-ivory opacity-70')}>
                <label>
                  <span className="sr-only">Area name</span>
                  <input
                    value={r.name}
                    onChange={e => setRow(r.key, { name: e.target.value })}
                    placeholder="Area name"
                    aria-invalid={dupe || r.name.trim().length < 2 || undefined}
                    className={cn('h-11 w-full rounded-sm border bg-surface px-3 text-sm', dupe || (r.name && r.name.trim().length < 2) ? 'border-error-700' : 'border-ink-300')}
                  />
                  {dupe && <span className="text-xs text-error-700">Listed twice</span>}
                </label>
                <label>
                  <span className="sr-only">Fee for {r.name || 'this area'} in naira</span>
                  <span className="relative block">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₦</span>
                    <input inputMode="numeric" value={r.fee ? r.fee.toLocaleString('en-NG') : ''} onChange={e => setRow(r.key, { fee: num(e.target.value) })} className="h-11 w-full rounded-sm border border-ink-300 bg-surface pr-2 pl-7 text-sm tabular-nums" />
                  </span>
                </label>
                <Switch label={<span className="sr-only">Show {r.name} at checkout</span>} checked={r.isActive} onChange={x => setRow(r.key, { isActive: x })} />
                <Button variant="ghost" size="icon" onClick={() => setRows(list => list.filter(x => x.key !== r.key))} aria-label={`Remove ${r.name || 'area'}`}>
                  <Trash2 />
                </Button>
                <label className="col-span-4 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="shrink-0">Also matches</span>
                  <input
                    defaultValue={r.aliases.join(', ')}
                    onBlur={e => setRow(r.key, { aliases: [...new Set(e.target.value.split(',').map(x => x.trim()).filter(x => x.length >= 2))] })}
                    placeholder="Other spellings, comma separated: VI, V.I"
                    aria-label={`Other names for ${r.name || 'this area'}`}
                    className="h-9 w-full rounded-sm border border-ink-200 bg-surface px-2 text-xs text-ink-900"
                  />
                </label>
              </li>
            )
          })}
        </ul>
      )}

      {/* Sticks to the bottom of the screen while there are unsaved edits, so Save is always in reach on a long list */}
      <div className={cn('mt-4 flex flex-wrap items-center justify-between gap-3', dirty && 'sticky bottom-20 z-10 -mx-4 rounded-sm border border-ink-900 bg-surface px-4 py-3 shadow-lg sm:-mx-5 sm:px-5 lg:bottom-4')}>
        <div className="text-sm" aria-live="polite">
          {saveAreas.isError ? (
            <span className="text-error-700">{(saveAreas.error as Error).message}</span>
          ) : dirty ? (
            <span className="font-medium">
              Unsaved changes to {state}
              {invalid && <span className="block font-normal text-error-700">{dupes.size ? 'An area is listed twice.' : 'Every area needs a name (2+ letters).'}</span>}
            </span>
          ) : justSaved ? (
            <span className="text-success-700">Saved. Shoppers see it within a few minutes (or on refresh).</span>
          ) : (
            <span className="text-muted-foreground">
              {rows.filter(r => r.isActive).length} shown at checkout{rows.some(r => !r.isActive) ? ` · ${rows.filter(r => !r.isActive).length} off` : ''}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" disabled={!dirty} onClick={() => setRows(saved.map(toDraft))}>
            Discard
          </Button>
          <Button disabled={!dirty || invalid} loading={saveAreas.isPending} onClick={save}>
            Save {state} areas
          </Button>
        </div>
      </div>
    </Card>
  )
}
