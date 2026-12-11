'use client'

import { useSyncExternalStore } from 'react'

/**
 * Cookie consent for marketing pixels (Nigeria Data Protection Act 2023).
 * Nothing from Meta, TikTok, Snapchat or Google loads until the shopper taps Accept.
 * Stored in localStorage on this device; "Cookie settings" in the footer reopens the choice.
 */
export type Consent = 'granted' | 'denied' | null

const KEY = 'fbi-consent-v1'
const EVENT = 'fbi-consent'
const OPEN_EVENT = 'fbi-open-consent'

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'granted' || v === 'denied' ? v : null
  } catch {
    return null
  }
}

export function setConsent(v: 'granted' | 'denied') {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
  window.dispatchEvent(new Event(EVENT))
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** undefined while rendering on the server, then the stored choice */
export function useConsent(): Consent | undefined {
  return useSyncExternalStore(subscribe, getConsent, () => undefined)
}

export const openConsentSettings = () => window.dispatchEvent(new Event(OPEN_EVENT))
export const onOpenConsentSettings = (cb: () => void) => {
  window.addEventListener(OPEN_EVENT, cb)
  return () => window.removeEventListener(OPEN_EVENT, cb)
}
