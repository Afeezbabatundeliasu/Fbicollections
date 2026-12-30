'use client'

import { Check, Copy, ExternalLink, RefreshCw, Send } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { InputField } from '@/components/ui/field'
import { ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import type { EmailMarketingEvent } from '@/features/admin/api'
import { useEmailMarketing, useEmailMarketingMutations } from '@/features/admin/use-admin'
import { formatDateTime } from '@/lib/utils'
import { Card, ConfirmDialog, DotPill, PageHeader, Switch } from '../_components/ui'

/**
 * Admin → Email marketing (Brevo). Everything starts OFF. Only people who agreed to
 * marketing emails (newsletter, or "send me offers" at sign-up/checkout) are ever sent.
 */
type Key = 'syncContacts' | 'checkoutEvents' | 'orderEvents'

const PARTS: { key: Key; title: string; body: string; confirmOn: string }[] = [
  {
    key: 'syncContacts',
    title: 'Sync customers to Brevo',
    body: 'Sends everyone who agreed to offers to Brevo with their order details (orders, total spent, last order date, state, city, favourite category), so you can build lists like “Lagos customers” or “bought in the last 30 days”. Refreshed daily and after every order.',
    confirmOn: 'Everyone who agreed to offers will be sent to Brevo now, with their order details. Nobody gets an email from this; it only fills your Brevo contacts.',
  },
  {
    key: 'checkoutEvents',
    title: 'Abandoned checkout events',
    body: 'Tells Brevo “checkout_started” (with the items and a link back to the cart) when someone who agreed to offers starts checkout. Your Brevo automation waits, e.g. 1 hour, and emails them only if “order_paid” hasn’t happened.',
    confirmOn: 'Brevo will start receiving “checkout_started”. No email goes out until you create and activate an automation in Brevo.',
  },
  {
    key: 'orderEvents',
    title: 'Order events',
    body: 'Tells Brevo “order_paid” and “order_delivered”. Use them for thank-you emails, “How did it fit? Leave a review” a week after delivery, and win-back emails.',
    confirmOn: 'Brevo will start receiving “order_paid” and “order_delivered”. No email goes out until you create and activate an automation in Brevo.',
  },
]

const TESTS: { event: EmailMarketingEvent; label: string }[] = [
  { event: 'checkout_started', label: 'checkout_started' },
  { event: 'order_paid', label: 'order_paid' },
  { event: 'order_delivered', label: 'order_delivered' },
]

export default function EmailMarketingPage() {
  const { data, isLoading, isError, refetch } = useEmailMarketing()
  const { save, sync, test } = useEmailMarketingMutations()
  const [confirm, setConfirm] = useState<{ key: Key; on: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const [testEmail, setTestEmail] = useState('')
  const testEmailTrim = testEmail.trim()
  const testEmailBad = testEmailTrim !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmailTrim)

  if (isError) return <ErrorState message="Email marketing didn't load. If this is new, run migration 0013 in Supabase." onRetry={() => refetch()} />
  if (isLoading || !data) return <Skeleton className="mx-auto h-[640px] max-w-[900px] rounded-md" />

  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/v1/email/brevo-webhook?token=${data.webhookToken}` : ''
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked: the URL is selectable */
    }
  }
  const part = confirm ? PARTS.find(p => p.key === confirm.key) : null
  const errorIsNewer = data.lastError && (!data.lastSyncAt || (data.lastErrorAt ?? '') > data.lastSyncAt) && (!data.lastEventAt || (data.lastErrorAt ?? '') > data.lastEventAt)

  return (
    <div className="mx-auto max-w-[900px] pb-24">
      <PageHeader
        title="Email marketing"
        subtitle={`With Brevo. Everything is off until you switch it on, and only people who agreed to offers are included (${data.consentedContacts.toLocaleString('en-NG')} right now).`}
        actions={
          <a href="https://app.brevo.com" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-2 hover:underline">
            Open Brevo <ExternalLink className="size-4" aria-hidden />
          </a>
        }
      />

      <div className="grid gap-6">
        <Card title="What to send to Brevo">
          <div className="divide-y divide-border">
            {PARTS.map(p => (
              <div key={p.key} className="py-3 first:pt-0 last:pb-0">
                <Switch
                  checked={data[p.key]}
                  disabled={save.isPending}
                  onChange={v => setConfirm({ key: p.key, on: v })}
                  label={
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {p.title} <DotPill tone={data[p.key] ? 'success' : 'neutral'}>{data[p.key] ? 'On' : 'Off'}</DotPill>
                    </span>
                  }
                  description={p.body}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Status">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Last contact sync</dt>
              <dd className="font-medium">{data.lastSyncAt ? `${formatDateTime(data.lastSyncAt)} · ${data.lastSyncCount ?? 0} contacts` : 'Not yet'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last event sent</dt>
              <dd className="font-medium">{data.lastEventAt ? `${data.lastEventName} · ${formatDateTime(data.lastEventAt)}` : 'None yet'}</dd>
            </div>
          </dl>
          {errorIsNewer && (
            <p role="alert" className="mt-3 rounded-md bg-error-50 p-3 text-sm text-error-700">
              Last error{data.lastErrorAt ? ` (${formatDateTime(data.lastErrorAt)})` : ''}: {data.lastError}
            </p>
          )}
          <Button variant="outline" className="mt-4" onClick={() => sync.mutate()} loading={sync.isPending} loadingText="Sending…" disabled={!data.syncContacts}>
            <RefreshCw /> Sync contacts now
          </Button>
          {!data.syncContacts && <p className="mt-1 text-xs text-muted-foreground">Switch on “Sync customers to Brevo” first.</p>}
        </Card>

        <Card title="Test before you switch on">
          <p className="text-sm text-muted-foreground">
            Sends a sample event to the email below, so you can build and test the automation in Brevo first. Works even while the switches are off.
          </p>
          <InputField
            id="test-email"
            label="Send test to"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={testEmail}
            onChange={e => setTestEmail(e.target.value)}
            hint="Leave empty to use your own staff email. Use an inbox you can check."
            error={testEmailBad ? 'Enter a valid email address' : undefined}
            optional
            containerClassName="mt-3 max-w-sm"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {TESTS.map(t => (
              <Button key={t.event} variant="outline" size="sm" onClick={() => test.mutate({ event: t.event, email: testEmailTrim || undefined })} loading={test.isPending && test.variables?.event === t.event} disabled={test.isPending || testEmailBad}>
                <Send /> {t.label}
              </Button>
            ))}
          </div>
        </Card>

        <Card title="Unsubscribes (set up once in Brevo)">
          <p className="text-sm text-muted-foreground">
            So people who unsubscribe or mark you as spam in Brevo are never added back. In Brevo: Settings → Webhooks → Add a new webhook → Marketing → tick “Unsubscribed”, “Marked as spam” and “Hard bounce”, and paste this URL:
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 rounded-sm border border-border bg-ivory px-3 py-2.5 text-xs break-all select-all">{webhookUrl}</code>
            <Button variant="outline" size="sm" onClick={copy} className="shrink-0">
              {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Keep this link private: it has a secret code that lets Brevo in.</p>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={o => !o && setConfirm(null)}
        title={confirm?.on ? `Turn on “${part?.title}”?` : `Turn off “${part?.title}”?`}
        body={confirm?.on ? part?.confirmOn : 'Nothing more will be sent to Brevo for this. What’s already in Brevo stays there.'}
        confirmLabel={confirm?.on ? 'Turn on' : 'Turn off'}
        loading={save.isPending}
        onConfirm={() => confirm && save.mutate({ [confirm.key]: confirm.on }, { onSettled: () => setConfirm(null) })}
      />
    </div>
  )
}
