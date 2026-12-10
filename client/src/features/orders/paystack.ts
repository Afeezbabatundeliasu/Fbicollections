'use client'

/**
 * Opens Paystack Inline for a transaction the server already initialised
 * (card + bank transfer). Card details never touch our UI or servers.
 * Falls back to Paystack's hosted page if the popup script can't load
 * (ad-blockers, flaky networks).
 */
export async function openPaystack({
  accessCode,
  authorizationUrl,
  onSuccess,
  onCancel,
}: {
  accessCode: string
  authorizationUrl: string
  onSuccess: (reference: string) => void
  onCancel: () => void
}) {
  try {
    const { default: PaystackPop } = await import('@paystack/inline-js')
    const popup = new PaystackPop()
    popup.resumeTransaction(accessCode, {
      onSuccess: (tx: { reference: string }) => onSuccess(tx.reference),
      onCancel,
      onError: () => window.location.assign(authorizationUrl),
    })
  } catch {
    window.location.assign(authorizationUrl)
  }
}
