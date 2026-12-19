import { z } from 'zod'

// Client copy of server/src/lib/schemaValidation.ts checkoutSchema — same rules, so
// shoppers see errors inline before the round-trip; the server still re-validates.
export const nigerianPhone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number')
  .refine(v => /^(\+?234|0)[789][01]\d{8}$/.test(v.replace(/[\s-]/g, '')), 'Enter an 11-digit Nigerian number, e.g. 0803 412 7781')

/**
 * Names: letters (any language, accents included) plus spaces, - ' and .
 * Blocks numbers, commas and symbols, so an address can't be typed in as a name.
 * Same rule on the server (schemaValidation.ts personName).
 */
const NAME_CHARS = /^\p{L}[\p{L}\p{M}\s.'’-]*$/u
const NAME_HINT = 'Use letters only. Put your address in the address fields below.'

/** First name or last name on its own */
export const namePart = (empty: string) =>
  z
    .string()
    .trim()
    .min(1, empty)
    .max(40, 'Keep it under 40 characters. Put your address in the address fields below.')
    .regex(NAME_CHARS, NAME_HINT)

/** A full name in one field (sign-up, profile, saved addresses) */
export const fullName = (empty: string) =>
  z
    .string()
    .trim()
    .min(2, empty)
    .max(60, 'Keep the name under 60 characters. Put the address in the address fields.')
    .regex(NAME_CHARS, 'Use letters only in the name. Put the address in the address fields.')
    .refine(s => s.split(/\s+/).length <= 6, 'That looks too long for a name. Put the address in the address fields.')

export const checkoutSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
  firstName: namePart('Enter a first name'),
  lastName: namePart('Enter a last name'),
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
