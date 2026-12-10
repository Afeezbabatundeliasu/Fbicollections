import { z } from 'zod'

// Client copy of server/src/lib/schemaValidation.ts checkoutSchema — same rules, so
// shoppers see errors inline before the round-trip; the server still re-validates.
export const nigerianPhone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number')
  .refine(v => /^(\+?234|0)[789][01]\d{8}$/.test(v.replace(/[\s-]/g, '')), 'Enter an 11-digit Nigerian number, e.g. 0803 412 7781')

export const checkoutSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
  firstName: z.string().trim().min(1, 'Enter a first name'),
  lastName: z.string().trim().min(1, 'Enter a last name'),
  phone: nigerianPhone,
  /** Required for doorstep delivery, optional for park delivery: checked on submit once the state is known */
  line1: z.string().trim().max(160),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'Enter your town or area'),
  state: z.string().min(2, 'Choose a state'),
  /** Park delivery: preferred motor park (optional) */
  park: z.string().trim().max(80),
  saveAddress: z.boolean(),
  marketingOptIn: z.boolean(),
})

export type CheckoutValues = z.infer<typeof checkoutSchema>
