'use client'

import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

/** 6 boxes, paste-to-fill, iOS/Android SMS/email autofill via autocomplete="one-time-code". */
export function OtpInput({ value, onChange, error, length = 6 }: { value: string; onChange: (v: string) => void; error?: string; length?: number }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  const setAt = (index: number, char: string) => {
    const next = digits.slice()
    next[index] = char
    onChange(next.join('').slice(0, length))
  }

  const handleChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '')
    if (clean.length > 1) {
      // Autofill or fast typing dropped several digits into one box
      onChange(clean.slice(0, length))
      refs.current[Math.min(clean.length, length) - 1]?.focus()
      return
    }
    setAt(index, clean)
    if (clean && index < length - 1) refs.current[index + 1]?.focus()
  }

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < length - 1) refs.current[index + 1]?.focus()
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    e.preventDefault()
    onChange(pasted)
    refs.current[Math.min(pasted.length, length) - 1]?.focus()
  }

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">6-digit code</legend>
      <div className="flex gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={el => {
              refs.current[i] = el
            }}
            value={d}
            onChange={e => handleChange(i, e.target.value)}
            onKeyDown={e => handleKeyDown(i, e)}
            onPaste={handlePaste}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={Boolean(error) || undefined}
            className={cn(
              'h-14 w-full min-w-0 rounded-sm border bg-surface text-center text-xl font-medium focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
              error ? 'border-error-700' : 'border-ink-300'
            )}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
