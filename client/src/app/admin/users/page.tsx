'use client'

import { Check, Mail, MoreHorizontal, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { PERMISSION_ROWS, ROLE_MATRIX, STAFF_ROLES, type StaffMember, type StaffRoleValue } from '@/features/admin/api'
import { useAdminMe, useStaff, useStaffMutations } from '@/features/admin/use-admin'
import { useClickOutside } from '@/hooks/use-click-outside'
import { ApiError } from '@/lib/api'
import { cn, formatDate } from '@/lib/utils'
import { Avatar, Card, ConfirmDialog, DotPill, Modal, PageHeader, TableSkeleton } from '../_components/ui'

const lastSeen = (iso: string | null) => {
  if (!iso) return 'Never signed in'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 10) return 'Active now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`
  return formatDate(iso, { day: 'numeric', month: 'short' })
}

/** A10 — Users & roles: team, pending invites, permissions matrix. */
export default function UsersPage() {
  const { data, isLoading, isError, refetch } = useStaff()
  const { data: me } = useAdminMe()
  const m = useStaffMutations()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<StaffMember | null>(null)

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        title="Users & roles"
        subtitle="Everyone who can sign in to this admin."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus /> Invite admin
          </Button>
        }
      />

      {isError ? (
        <ErrorState message="The team didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton rows={4} cols={4} />
      ) : (
        <div className="space-y-4">
          <Card title={`Team (${data.members.length})`} bodyClassName="p-0 sm:p-0">
            <ul className="divide-y divide-border">
              {data.members.map(u => (
                <li key={u.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={u.fullname} src={u.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {u.fullname}
                      {u.id === me?.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email} · {lastSeen(u.lastActiveAt)}
                    </p>
                  </div>
                  {u.status === 'disabled' && <DotPill tone="neutral">Paused</DotPill>}
                  {u.id === me?.id ? (
                    <span className="text-sm">{u.roleLabel}</span>
                  ) : (
                    <>
                      <label className="sr-only" htmlFor={`role-${u.id}`}>
                        Role for {u.fullname}
                      </label>
                      <select
                        id={`role-${u.id}`}
                        value={u.role}
                        disabled={m.update.isPending}
                        onChange={e => m.update.mutate({ id: u.id, role: e.target.value as StaffRoleValue })}
                        className="h-11 rounded-sm border border-ink-300 bg-surface px-2 text-sm"
                      >
                        {STAFF_ROLES.map(r => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                      <MemberMenu
                        member={u}
                        onToggle={() => m.update.mutate({ id: u.id, staffStatus: u.status === 'active' ? 'disabled' : 'active' })}
                        onRemove={() => setRemoving(u)}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {data.invites.length > 0 && (
            <Card title={`Pending invites (${data.invites.length})`} bodyClassName="p-0 sm:p-0">
              <ul className="divide-y divide-border">
                {data.invites.map(i => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="flex size-10 items-center justify-center rounded-full bg-ink-100">
                      <Mail className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{i.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {i.roleLabel} · {i.expired ? <span className="text-error-700">expired</span> : `expires ${formatDate(i.expiresAt, { day: 'numeric', month: 'short' })}`}
                        {i.invitedBy ? ` · by ${i.invitedBy}` : ''}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" loading={m.resend.isPending && m.resend.variables === i.id} onClick={() => m.resend.mutate(i.id)}>
                      Resend
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => m.cancel.mutate(i.id)}>
                      Cancel
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Role permissions">
            <div className="-mx-4 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-2 pr-4 pl-4 text-left text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase sm:pl-0">
                      Permission
                    </th>
                    {STAFF_ROLES.map(r => (
                      <th key={r.value} scope="col" className="px-2 py-2 text-center text-xs font-medium text-muted-foreground">
                        {r.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {PERMISSION_ROWS.map(p => (
                    <tr key={p.key}>
                      <th scope="row" className="py-2.5 pr-4 pl-4 text-left font-normal sm:pl-0">
                        {p.label}
                      </th>
                      {STAFF_ROLES.map(r => (
                        <td key={r.value} className="px-2 py-2.5 text-center">
                          {ROLE_MATRIX[r.value].includes(p.key) ? <Check className="mx-auto size-4 text-success-700" aria-label="Yes" /> : <span className="text-ink-300" aria-label="No">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {inviteOpen && <InviteModal onClose={() => setInviteOpen(false)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={o => !o && setRemoving(null)}
        title={`Remove ${removing?.fullname}?`}
        body="They lose admin access straight away and are signed out. Their shopper account stays."
        confirmLabel="Remove from team"
        destructive
        loading={m.remove.isPending}
        onConfirm={() => removing && m.remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      />
    </div>
  )
}

function MemberMenu({ member, onToggle, onRemove }: { member: StaffMember; onToggle: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} className="flex size-11 items-center justify-center rounded-sm hover:bg-ink-100" aria-label={`More for ${member.fullname}`} aria-expanded={open}>
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-border bg-surface py-1 shadow-lg">
          <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ink-100" onClick={() => { onToggle(); setOpen(false) }}>
            {member.status === 'active' ? 'Pause access' : 'Restore access'}
          </button>
          <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm text-error-700 hover:bg-error-50" onClick={() => { onRemove(); setOpen(false) }}>
            Remove from team
          </button>
        </div>
      )}
    </div>
  )
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { invite } = useStaffMutations()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRoleValue>('fulfilment')
  const [error, setError] = useState<string>()
  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email')
    invite.mutate({ email: email.trim().toLowerCase(), role }, { onSuccess: onClose, onError: err => err instanceof ApiError && setError(err.fieldIssues.find(i => i.path === 'email')?.message) })
  }
  return (
    <Modal
      open
      onOpenChange={o => !o && onClose()}
      title="Invite admin"
      description="They get an email link that's valid for 7 days."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={invite.isPending} onClick={submit}>
            Send invite
          </Button>
        </div>
      }
    >
      <InputField label="Email" type="email" autoComplete="off" value={email} onChange={e => { setEmail(e.target.value); setError(undefined) }} error={error} placeholder="ifeoma@fbicollections.ng" />
      <fieldset className="mt-4 space-y-2">
        <legend className="mb-2 text-sm font-medium">Role</legend>
        {STAFF_ROLES.map(r => (
          <label key={r.value} className={cn('flex min-h-14 cursor-pointer items-start gap-3 rounded-sm border px-3 py-3', role === r.value ? 'border-ink-900' : 'border-border')}>
            <input type="radio" name="role" checked={role === r.value} onChange={() => setRole(r.value)} className="mt-1 accent-ink-900" />
            <span>
              <span className="block text-sm font-medium">{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </Modal>
  )
}
