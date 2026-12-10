declare module '@paystack/inline-js' {
  interface TransactionCallbacks {
    onSuccess?: (transaction: { reference: string; status: string; trans: string }) => void
    onCancel?: () => void
    onError?: (error: { message: string }) => void
    onLoad?: () => void
  }
  export default class PaystackPop {
    resumeTransaction(accessCode: string, callbacks?: TransactionCallbacks): void
  }
}
