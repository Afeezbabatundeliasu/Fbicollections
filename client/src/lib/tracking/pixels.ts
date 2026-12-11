/* eslint-disable @typescript-eslint/no-explicit-any, prefer-rest-params */
/**
 * Loaders for the four ad pixels. Each one is the platform's official bootstrap,
 * rewritten as plain TypeScript (no inline <script> strings), so an ID typed in the
 * admin can never become code. IDs are also stripped to letters, digits, _ and -.
 */

export interface MarketingConfig {
  meta: { pixelId: string } | null
  tiktok: { pixelId: string } | null
  snapchat: { pixelId: string } | null
  google: { measurementId: string; adsId: string | null; adsLabel: string | null } | null
  metaDomainVerification: string | null
}

const clean = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '')
const w = () => window as any

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

export function loadMeta(pixelId: string) {
  const win = w()
  if (!win.fbq) {
    const n: any = (...args: unknown[]) => {
      if (n.callMethod) n.callMethod.call(n, ...args)
      else n.queue.push(args)
    }
    win.fbq = n
    if (!win._fbq) win._fbq = n
    n.push = n
    n.loaded = true
    n.version = '2.0'
    n.queue = []
    addScript('https://connect.facebook.net/en_US/fbevents.js')
  }
  win.fbq('init', clean(pixelId))
}

export function loadTikTok(pixelId: string) {
  const win = w()
  if (!win.ttq) {
    win.TiktokAnalyticsObject = 'ttq'
    const ttq: any = (win.ttq = win.ttq || [])
    ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent']
    ttq.setAndDefer = (t: any, e: string) => {
      t[e] = function () {
        t.push([e].concat(Array.prototype.slice.call(arguments, 0)))
      }
    }
    for (const m of ttq.methods) ttq.setAndDefer(ttq, m)
    ttq.instance = (t: string) => {
      const e = ttq._i[t] || []
      for (const m of ttq.methods) ttq.setAndDefer(e, m)
      return e
    }
    ttq.load = (id: string, opts?: any) => {
      const r = 'https://analytics.tiktok.com/i18n/pixel/events.js'
      ttq._i = ttq._i || {}
      ttq._i[id] = []
      ttq._i[id]._u = r
      ttq._t = ttq._t || {}
      ttq._t[id] = +new Date()
      ttq._o = ttq._o || {}
      ttq._o[id] = opts || {}
      addScript(`${r}?sdkid=${id}&lib=ttq`)
    }
  }
  win.ttq.load(clean(pixelId))
}

export function loadSnap(pixelId: string) {
  const win = w()
  if (!win.snaptr) {
    const a: any = (...args: unknown[]) => {
      if (a.handleRequest) a.handleRequest.call(a, ...args)
      else a.queue.push(args)
    }
    a.queue = []
    win.snaptr = a
    addScript('https://sc-static.net/scevent.min.js')
  }
  win.snaptr('init', clean(pixelId), {})
}

export function loadGoogle(cfg: NonNullable<MarketingConfig['google']>) {
  const win = w()
  const ga = clean(cfg.measurementId)
  if (!win.gtag) {
    win.dataLayer = win.dataLayer || []
    win.gtag = function () {
      win.dataLayer.push(arguments)
    }
    win.gtag('js', new Date())
    addScript(`https://www.googletagmanager.com/gtag/js?id=${ga}`)
  }
  // Page views are sent by us on each route change (the App Router doesn't reload pages)
  win.gtag('config', ga, { send_page_view: false })
  if (cfg.adsId) win.gtag('config', clean(cfg.adsId))
}
