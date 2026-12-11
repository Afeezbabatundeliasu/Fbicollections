'use client'

import { KeyRound, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import type { AdminIntegration, AdPlatform, IntegrationInput } from '@/features/admin/api'
import { useIntegrationMutations, useIntegrations } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { Card, DotPill, PageHeader, Switch, Table } from '../_components/ui'

/**
 * Admin → Integrations: ad pixels (browser) + Conversions API (server) for
 * Meta, TikTok, Snapchat and Google. IDs are public; API tokens are write-only,
 * stored encrypted and never sent back to the browser.
 */

interface PlatformInfo {
  name: string
  pixelLabel: string
  pixelHint: string
  pixelPlaceholder: string
  tokenLabel: string
  tokenHint: string
  testCode: boolean
  testHint?: string
}

const PLATFORMS: Record<AdPlatform, PlatformInfo> = {
  meta: {
    name: 'Meta (Facebook & Instagram)',
    pixelLabel: 'Pixel ID',
    pixelHint: 'Events Manager → Data sources → your pixel. A 15–16 digit number.',
    pixelPlaceholder: '123456789012345',
    tokenLabel: 'Conversions API access token',
    tokenHint: 'Events Manager → your pixel → Settings → Conversions API → Generate access token.',
    testCode: true,
    testHint: 'Events Manager → Test events (e.g. TEST12345). Remove it once you see events arriving.',
  },
  tiktok: {
    name: 'TikTok',
    pixelLabel: 'Pixel ID',
    pixelHint: 'TikTok Ads Manager → Tools → Events → Web events → your pixel code.',
    pixelPlaceholder: 'CABC123DEF456GHI',
    tokenLabel: 'Events API access token',
    tokenHint: 'Same pixel → Settings → Events API → Generate access token.',
    testCode: true,
    testHint: 'Pixel → Test events tab. Remove it once you see events arriving.',
  },
  snapchat: {
    name: 'Snapchat',
    pixelLabel: 'Pixel ID',
    pixelHint: 'Snapchat Ads Manager → Events Manager → your Snap Pixel ID.',
    pixelPlaceholder: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    tokenLabel: 'Conversions API token',
    tokenHint: 'Business Details → Conversions API Tokens → Generate token.',
    testCode: false,
  },
  google: {
    name: 'Google (Analytics 4 + Google Ads)',
    pixelLabel: 'GA4 Measurement ID',
    pixelHint: 'Analytics → Admin → Data streams → your website. Starts with G-.',
    pixelPlaceholder: 'G-ABC123XYZ9',
    tokenLabel: 'Measurement Protocol API secret',
    tokenHint: 'Same data stream → Measurement Protocol API secrets → Create.',
    testCode: false,
  },
}

const ORDER: AdPlatform[] = ['meta', 'tiktok', 'snapchat', 'google']

export default function IntegrationsPage() {
  const { data, isLoading, isError, refetch } = useIntegrations()

  if (isError) return <ErrorState message="Integrations didn't load." onRetry={() => refetch()} />
  if (isLoading || !data) return <Skeleton className="mx-auto h-[600px] max-w-[1000px] rounded-md" />

  return (
    <div className="mx-auto max-w-[1000px] pb-24">
      <PageHeader
        title="Ad integrations"
        subtitle="Connect your ad accounts so each platform knows which ads bring visits and sales. Shoppers are asked for cookie consent first; nothing is sent for those who say no."
      />
      <div className="grid gap-6">
        {ORDER.map(p => {
          const row = data.integrations.find(i => i.platform === p)
          return row ? <PlatformCard key={`${p}-${row.updatedAt}`} row={row} /> : null
        })}
        <EventLog rows={data.log} />
      </div>
    </div>
  )
}

type Form = Required<Omit<IntegrationInput, 'clearToken' | 'apiToken'>> & { apiToken: string }
const toForm = (r: AdminIntegration): Form => ({
  enabled: r.enabled,
  pixelId: r.pixelId,
  adsConversionId: r.adsConversionId,
  adsConversionLabel: r.adsConversionLabel,
  domainVerification: r.domainVerification,
  testEventCode: r.testEventCode,
  apiToken: '',
})

function PlatformCard({ row }: { row: AdminIntegration }) {
  const info = PLATFORMS[row.platform]
  const { save, test } = useIntegrationMutations()
  const [v, setV] = useState<Form>(() => toForm(row))
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => setV(toForm(row)), [row])

  const initial = toForm(row)
  const dirty = JSON.stringify(v) !== JSON.stringify(initial)
  const set = <K extends keyof Form>(k: K, val: Form[K]) => {
    setV(s => ({ ...s, [k]: val }))
    setErrors(e => ({ ...e, [k]: '' }))
  }

  const submit = (body: IntegrationInput) =>
    save.mutate(
      { platform: row.platform, body },
      { onError: err => err instanceof ApiError && setErrors(Object.fromEntries(err.fieldIssues.map(i => [i.path, i.message]))) }
    )

  const onSave = () => {
    const { apiToken, ...rest } = v
    // Only changed fields; the token only when something was typed
    const body = Object.fromEntries(Object.entries(rest).filter(([k, val]) => initial[k as keyof Form] !== val)) as IntegrationInput
    if (apiToken.trim()) body.apiToken = apiToken.trim()
    submit(body)
  }

  const status = statusOf(row)

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          {info.name} <DotPill tone={status.tone}>{status.label}</DotPill>
        </span>
      }
    >
      <div className="grid gap-5">
        <Switch
          checked={v.enabled}
          onChange={val => set('enabled', val)}
          label="Switched on"
          description="Loads the pixel for shoppers who accept cookies, and sends paid orders from the server once a token is saved."
        />

        <div className="grid gap-4 md:grid-cols-2">
          <InputField label={info.pixelLabel} value={v.pixelId} onChange={e => set('pixelId', e.target.value)} placeholder={info.pixelPlaceholder} hint={info.pixelHint} error={errors.pixelId} autoComplete="off" spellCheck={false} />

          <div>
            <InputField
              label={info.tokenLabel}
              type="password"
              value={v.apiToken}
              onChange={e => set('apiToken', e.target.value)}
              placeholder={row.hasToken ? `Saved ••••${row.tokenLast4 ?? ''}. Type to replace` : 'Paste the token'}
              hint={info.tokenHint}
              error={errors.apiToken || (!row.tokenReadable ? 'The saved token can no longer be read (the server key changed). Paste it again.' : undefined)}
              autoComplete="off"
              spellCheck={false}
              optional
            />
            {row.hasToken && (
              <button type="button" className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm text-error-700 underline-offset-2 hover:underline" onClick={() => submit({ clearToken: true })} disabled={save.isPending}>
                <KeyRound className="size-4" aria-hidden /> Remove saved token
              </button>
            )}
          </div>

          {row.platform === 'google' && (
            <>
              <InputField label="Google Ads conversion ID" value={v.adsConversionId} onChange={e => set('adsConversionId', e.target.value)} placeholder="AW-123456789" hint="Google Ads → Goals → Conversions → your Purchase action → Tag setup. Starts with AW-." error={errors.adsConversionId} optional autoComplete="off" />
              <InputField label="Google Ads conversion label" value={v.adsConversionLabel} onChange={e => set('adsConversionLabel', e.target.value)} placeholder="AbC-D_efG-h12_34" hint="Shown next to the conversion ID in the same tag." error={errors.adsConversionLabel} optional autoComplete="off" />
            </>
          )}

          {row.platform === 'meta' && (
            <InputField
              label="Domain verification code"
              value={v.domainVerification}
              onChange={e => set('domainVerification', e.target.value)}
              placeholder="abc123xyz456"
              hint={'Business settings → Brand safety → Domains → Add → Meta-tag. Paste only the content="…" value. Works even while switched off.'}
              error={errors.domainVerification}
              optional
              autoComplete="off"
            />
          )}

          {info.testCode && (
            <InputField label="Test event code" value={v.testEventCode} onChange={e => set('testEventCode', e.target.value)} placeholder="TEST12345" hint={info.testHint} error={errors.testEventCode} optional autoComplete="off" />
          )}
        </div>

        <StatusLine row={row} />

        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
          <Button variant="outline" onClick={() => test.mutate(row.platform)} loading={test.isPending} loadingText="Sending…" disabled={dirty || !row.hasToken || !row.pixelId}>
            <Send className="size-4" aria-hidden /> Send test event
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 sm:flex-none" disabled={!dirty || save.isPending} onClick={() => setV(initial)}>
              Discard
            </Button>
            <Button className="flex-1 sm:flex-none" disabled={!dirty} loading={save.isPending} onClick={onSave}>
              Save
            </Button>
          </div>
        </div>
        {dirty && <p className="-mt-3 text-xs text-muted-foreground">Save your changes before sending a test event.</p>}
      </div>
    </Card>
  )
}

function statusOf(r: AdminIntegration): { tone: 'success' | 'warning' | 'error' | 'neutral'; label: string } {
  if (!r.enabled) return { tone: 'neutral', label: 'Off' }
  if (r.lastError && (!r.lastEventAt || (r.lastErrorAt ?? '') > r.lastEventAt)) return { tone: 'error', label: 'Needs attention' }
  if (!r.hasToken || !r.tokenReadable) return { tone: 'warning', label: 'Pixel only' }
  return { tone: 'success', label: 'Live' }
}

function StatusLine({ row }: { row: AdminIntegration }) {
  const lines: string[] = []
  if (row.enabled && !row.hasToken) lines.push('Browser pixel only. Add the token so paid orders are also sent from the server (counts sales that ad blockers and iPhones hide).')
  if (row.lastEventAt) lines.push(`Last server event: ${row.lastEventName ?? 'event'} · ${formatDateTime(row.lastEventAt)}`)
  if (row.testEventCode && row.enabled) lines.push('A test event code is set: events show under Test events. Remove it when you go live.')
  const showError = row.lastError && (!row.lastEventAt || (row.lastErrorAt ?? '') > row.lastEventAt)
  if (!lines.length && !showError) return null
  return (
    <div className="grid gap-1 rounded-md bg-muted p-3 text-sm">
      {lines.map(l => (
        <p key={l} className="text-muted-foreground">
          {l}
        </p>
      ))}
      {showError && (
        <p className="text-error-700" role="alert">
          Last error{row.lastErrorAt ? ` (${formatDateTime(row.lastErrorAt)})` : ''}: {row.lastError}
        </p>
      )}
    </div>
  )
}

function EventLog({ rows }: { rows: { id: number; platform: AdPlatform; eventName: string; ok: boolean; httpStatus: number | null; error: string | null; createdAt: string }[] }) {
  return (
    <Card title="Recent server events" bodyClassName="p-0">
      {rows.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">No server events yet. They appear here after a test event or a paid order.</p>
      ) : (
        <Table head={['Time', 'Platform', 'Event', 'Result']} className="rounded-none border-0">
          {rows.map(r => (
            <tr key={r.id}>
              <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatDateTime(r.createdAt)}</td>
              <td className="px-4 py-3">{PLATFORMS[r.platform]?.name.split(' (')[0] ?? r.platform}</td>
              <td className="px-4 py-3">{r.eventName}</td>
              <td className="px-4 py-3">
                {r.ok ? (
                  <DotPill tone="success">Accepted</DotPill>
                ) : (
                  <span className="flex flex-col gap-1">
                    <DotPill tone="error">Failed{r.httpStatus ? ` · ${r.httpStatus}` : ''}</DotPill>
                    {r.error && <span className="max-w-md text-xs break-words text-error-700">{r.error}</span>}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  )
}
