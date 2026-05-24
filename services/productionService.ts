import { supabase } from '@/lib/supabase'
import type { ProductionData, Well } from '@/types'

export const productionService = {
  async getWells(): Promise<Well[]> {
    const { data, error } = await supabase
      .from('wells')
      .select('*')
      .order('name')
    if (error) throw error
    return data ?? []
  },

  async getWell(id: string): Promise<Well | null> {
    const { data, error } = await supabase
      .from('wells')
      .select('*')
      .eq('id', id)
      .single()
    if (error) return null
    return data
  },

  async getProductionData(wellId?: string, limit = 200): Promise<ProductionData[]> {
    let query = supabase
      .from('production_data')
      .select('*, wells(name)')
      .order('date', { ascending: true })
      .limit(limit)

    if (wellId) query = query.eq('well_id', wellId)

    const { data, error } = await query
    if (error) throw error

    return (data ?? []).map((d: ProductionData & { wells?: { name: string } }) => ({
      ...d,
      well_name: d.wells?.name,
    }))
  },

  async insertProductionData(records: Omit<ProductionData, 'id' | 'created_at'>[]) {
    const { error } = await supabase.from('production_data').insert(records)
    if (error) throw error
  },

  async createWell(well: Omit<Well, 'id' | 'created_at'>) {
    const { data, error } = await supabase
      .from('wells')
      .insert(well)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async updateWell(id: string, updates: Partial<Well>) {
    const { data, error } = await supabase
      .from('wells')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getTotalProduction() {
    const { data, error } = await supabase
      .from('production_data')
      .select('oil_rate, gas_rate, water_cut')
      .order('date', { ascending: false })
      .limit(30)
    if (error) return { oil: 0, gas: 0, water: 0 }

    const avg = (key: keyof typeof data[0]) =>
      (data ?? []).reduce((s, d) => s + (Number(d[key]) || 0), 0) / Math.max(data?.length ?? 1, 1)

    return {
      oil: avg('oil_rate'),
      gas: avg('gas_rate'),
      water: avg('water_cut'),
    }
  },
}
