import { supabase } from '../config/database.js'
import { unwrap } from './helpers.js'

export interface AddressInput {
  label: string
  fullname: string
  phone: string
  line1: string
  line2?: string
  city: string
  state: string
  isDefault: boolean
}

const toApi = (a: Record<string, any>) => ({
  id: a.id as string,
  label: a.label as string,
  fullname: a.fullname as string,
  phone: a.phone as string,
  line1: a.line1 as string,
  line2: (a.line2 as string | null) ?? null,
  city: a.city as string,
  state: a.state as string,
  isDefault: a.is_default as boolean,
})

const toRow = (input: AddressInput) => ({
  label: input.label,
  fullname: input.fullname,
  phone: input.phone,
  line1: input.line1,
  line2: input.line2 ?? null,
  city: input.city,
  state: input.state,
  is_default: input.isDefault,
})

export const AddressModel = {
  async list(userId: string) {
    const rows = unwrap(
      await supabase.from('addresses').select('*').eq('user_id', userId).order('is_default', { ascending: false }).order('created_at')
    )
    return rows.map(toApi)
  },

  async create(userId: string, input: AddressInput) {
    const existing = await this.list(userId)
    const isDefault = input.isDefault || existing.length === 0
    if (isDefault) await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId)
    const row = unwrap(
      await supabase.from('addresses').insert({ ...toRow({ ...input, isDefault }), user_id: userId }).select('*').single()
    )
    return toApi(row)
  },

  async update(userId: string, id: string, input: AddressInput) {
    if (input.isDefault) await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId)
    const row = unwrap(
      await supabase.from('addresses').update(toRow(input)).eq('id', id).eq('user_id', userId).select('*').single(),
      'Address not found'
    )
    return toApi(row)
  },

  async remove(userId: string, id: string) {
    unwrap(await supabase.from('addresses').delete().eq('id', id).eq('user_id', userId))
  },
}
