'use client'

import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * Figma "Input" (6 states: default, hover, focus, filled, error, success, disabled).
 * Every input has a visible <label>; errors are announced via aria-describedby.
 */
const controlBase =
  'w-full rounded-sm border bg-surface px-4 text-base text-foreground placeholder:text-ink-300 transition-colors hover:border-ink-500 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500'

interface FieldShellProps {
  id: string
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  children: ReactNode
  className?: string
}

export function FieldShell({ id, label, error, hint, optional, children, className }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-error-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const describedBy = (id: string, error?: string, hint?: ReactNode) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined)

export interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  success?: boolean
  containerClassName?: string
}

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(function InputField(
  { label, error, hint, optional, success, containerClassName, className, id: idProp, type = 'text', ...props },
  ref
) {
  const autoId = useId()
  const id = idProp ?? autoId
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'

  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional} className={containerClassName}>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={isPassword && reveal ? 'text' : type}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(
            controlBase,
            'h-12',
            error ? 'border-error-700' : success ? 'border-success-700' : 'border-ink-300',
            (isPassword || success) && 'pr-12',
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal(r => !r)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label={reveal ? 'Hide password' : 'Show password'}
          >
            {reveal ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
        {success && !isPassword && (
          <CheckCircle2 className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-success-700" aria-hidden />
        )}
      </div>
    </FieldShell>
  )
})

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  placeholder?: string
  options: readonly (string | { value: string; label: string })[]
  containerClassName?: string
}

/** Native <select> on purpose: best autofill + the OS picker on iOS/Android. */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, error, hint, optional, placeholder, options, containerClassName, className, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional} className={containerClassName}>
      <select
        ref={ref}
        id={id}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(
          controlBase,
          'h-12 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27none%27%20stroke%3D%27%236B6359%27%20stroke-width%3D%272%27%3E%3Cpath%20d%3D%27m4%206%204%204%204-4%27/%3E%3C/svg%3E")] bg-[length:16px] bg-[right_16px_center] bg-no-repeat pr-10',
          error ? 'border-error-700' : 'border-ink-300',
          className
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        })}
      </select>
    </FieldShell>
  )
})

export interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
  containerClassName?: string
}

export const TextareaField = forwardRef<HTMLTextAreaElement, TextareaFieldProps>(function TextareaField(
  { label, error, hint, optional, className, containerClassName, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional} className={containerClassName}>
      <textarea
        ref={ref}
        id={id}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(controlBase, 'min-h-28 py-3', error ? 'border-error-700' : 'border-ink-300', className)}
        {...props}
      />
    </FieldShell>
  )
})

export const Checkbox = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }>(function Checkbox(
  { label, className, id: idProp, ...props },
  ref
) {
  const autoId = useId()
  const id = idProp ?? autoId
  return (
    <label htmlFor={id} className={cn('flex min-h-11 cursor-pointer items-center gap-3 text-sm', className)}>
      <input ref={ref} id={id} type="checkbox" className="size-5 shrink-0 cursor-pointer rounded-sm border-ink-300 accent-ink-900" {...props} />
      <span>{label}</span>
    </label>
  )
})
