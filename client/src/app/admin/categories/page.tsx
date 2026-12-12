'use client'

import { FolderTree, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { InputField, SelectField, TextareaField } from '@/components/ui/field'
import type { AdminCategory, CategoryInput } from '@/features/admin/api'
import { useAdminCategories, useCategoryMutations } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { cloudinaryLoader } from '@/lib/image'
import { notify } from '@/lib/notify'
import { cn } from '@/lib/utils'
import { ConfirmDialog, DotPill, Modal, PageHeader, Switch, TableSkeleton } from '../_components/ui'

const EMPTY: CategoryInput = { name: '', description: '', parentId: null, isActive: true, showInNav: true, sort: 0 }

/** Categories — 2-level tree (group › type). Products sit on a type, e.g. Dresses › Party dresses. */
export default function CategoriesPage() {
  const { data, isLoading, isError, refetch } = useAdminCategories()
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AdminCategory | null>(null)
  const { remove } = useCategoryMutations()

  const parents = (data ?? []).filter(c => !c.parentId).sort((a, b) => a.sort - b.sort)
  const childrenOf = (id: string) => (data ?? []).filter(c => c.parentId === id).sort((a, b) => a.sort - b.sort)

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        title="Categories"
        subtitle="Groups show in the store menu; products sit on a type inside a group."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Add category
          </Button>
        }
      />

      {isError ? (
        <ErrorState message="Categories didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={3} />
      ) : parents.length === 0 ? (
        <EmptyState icon={FolderTree} title="No categories yet" description="Add a group like Dresses, then types like Party dresses inside it." action={<Button onClick={() => setEditing('new')}>Add category</Button>} />
      ) : (
        <ul className="overflow-hidden rounded-md border border-border bg-surface">
          {parents.flatMap(p => [p, ...childrenOf(p.id)]).map(c => (
            <li key={c.id} className={cn('flex items-center gap-3 border-b border-border px-4 py-3 last:border-0', c.parentId && 'bg-ivory/50')}>
              <div className={cn('relative aspect-[3/4] w-9 shrink-0 overflow-hidden rounded-sm bg-image', c.parentId && 'ml-6')}>
                {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="36px" loader={cloudinaryLoader} className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm', !c.parentId && 'font-semibold')}>
                  {c.parentId && '— '}
                  {c.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.productCount} product{c.productCount === 1 ? '' : 's'} · /{c.slug}
                  {!c.showInNav && ' · hidden from menu'}
                </p>
              </div>
              {c.isActive ? <DotPill tone="success">Active</DotPill> : <DotPill tone="neutral">Draft</DotPill>}
              <Button variant="ghost" size="icon" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {editing && <CategoryModal key={editing === 'new' ? 'new' : editing.id} category={editing === 'new' ? null : editing} parents={parents} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={o => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        body={deleting && deleting.productCount > 0 ? `It still has ${deleting.productCount} product(s). Move them to another category first.` : 'This removes it from the store menu. It can’t be undone.'}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  )
}

function CategoryModal({ category, parents, onClose }: { category: AdminCategory | null; parents: AdminCategory[]; onClose: () => void }) {
  const { save, image } = useCategoryMutations()
  const [v, setV] = useState<CategoryInput>(category ? { name: category.name, description: category.description ?? '', parentId: category.parentId, isActive: category.isActive, showInNav: category.showInNav, sort: category.sort } : EMPTY)
  const [error, setError] = useState<string>()
  const [preview, setPreview] = useState(category?.imageUrl ?? null)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = () => {
    if (v.name.trim().length < 2) return setError('Enter a name')
    save.mutate(
      { id: category?.id, body: v },
      {
        onSuccess: () => onClose(),
        onError: err => setError(err instanceof ApiError ? err.fieldIssues.find(i => i.path === 'name')?.message : undefined),
      }
    )
  }

  return (
    <Modal
      open
      onOpenChange={o => !o && onClose()}
      title={category ? `Edit ${category.name}` : 'Add category'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={submit}>
            Save category
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <InputField label="Name" value={v.name} onChange={e => { setV({ ...v, name: e.target.value }); setError(undefined) }} error={error} placeholder="Co-ords & sets" />
        <SelectField
          label="Parent category"
          value={v.parentId ?? ''}
          onChange={e => setV({ ...v, parentId: e.target.value || null })}
          options={[{ value: '', label: 'None — top-level group' }, ...parents.filter(p => p.id !== category?.id).map(p => ({ value: p.id, label: p.name }))]}
          hint="Products can only be added to a type (a category with a parent)."
        />
        <TextareaField label="Description" optional rows={2} value={v.description} onChange={e => setV({ ...v, description: e.target.value })} />
        <InputField label="Menu order" inputMode="numeric" value={String(v.sort)} onChange={e => setV({ ...v, sort: Number(e.target.value.replace(/\D/g, '')) || 0 })} hint="Lower shows first" />
        {category ? (
          <div>
            <p className="text-sm font-medium">Category photo</p>
            <p className="mb-2 text-xs text-muted-foreground">Shown on the homepage “Find your fit” tiles and the shop menu. Portrait (3:4), JPG/PNG/WebP. Large phone photos are resized automatically. Uploads save straight away.</p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={image.isPending}
              className="group relative flex aspect-[3/4] w-32 items-center justify-center overflow-hidden rounded-sm border border-dashed border-ink-300 bg-ivory text-xs text-muted-foreground hover:border-ink-700 focus-visible:ring-2 focus-visible:ring-ink-900 focus-visible:outline-none"
            >
              {preview ? (
                <>
                  <Image src={preview} alt="" fill sizes="128px" loader={cloudinaryLoader} className="object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-ink-900/75 py-1.5 text-center text-xs font-medium text-white">{image.isPending ? 'Uploading…' : 'Change photo'}</span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-1">
                  <ImagePlus className="size-5" aria-hidden />
                  {image.isPending ? 'Uploading…' : 'Upload photo'}
                </span>
              )}
            </button>
            {!preview && <p className="mt-1 text-xs text-muted-foreground">Using the built-in photo until you upload one.</p>}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Upload tile image"
              onChange={e => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                if (f.size > 25 * 1024 * 1024) return notify.error('Image must be 25MB or smaller')
                image.mutate({ id: category.id, file: f }, { onSuccess: ({ data }) => setPreview(data.imageUrl) })
              }}
            />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Save first, then add a category photo.</p>
        )}
        <Switch label="Show in navigation" checked={v.showInNav} onChange={x => setV({ ...v, showInNav: x })} />
        <Switch label="Active" description="Inactive categories are hidden from the store" checked={v.isActive} onChange={x => setV({ ...v, isActive: x })} />
      </div>
    </Modal>
  )
}
