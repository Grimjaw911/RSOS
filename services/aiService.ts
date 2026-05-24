import { supabase } from '@/lib/supabase'
import type { Document, ChatMessage } from '@/types'

export const aiService = {
  async getDocuments(): Promise<Document[]> {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data ?? []
  },

  async getDocument(id: string): Promise<Document | null> {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', id)
      .single()
    if (error) return null
    return data
  },

  async createDocument(doc: Omit<Document, 'id' | 'created_at'>) {
    const { data, error } = await supabase
      .from('documents')
      .insert(doc)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async deleteDocument(id: string) {
    const { error } = await supabase.from('documents').delete().eq('id', id)
    if (error) throw error
  },

  async searchDocuments(query: string): Promise<Document[]> {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .ilike('extracted_text', `%${query}%`)
      .limit(5)
    if (error) throw error
    return data ?? []
  },

  async getChatHistory(userId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('chat_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(50)
    if (error) throw error
    return data ?? []
  },

  async saveChatMessage(msg: Omit<ChatMessage, 'id' | 'created_at'>) {
    const { data, error } = await supabase
      .from('chat_history')
      .insert(msg)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getTrainingModules(role?: string) {
    let query = supabase.from('training_modules').select('*').order('order_index')
    if (role && role !== 'admin') {
      query = query.or(`role.eq.all,role.eq.${role}`)
    }
    const { data, error } = await query
    if (error) throw error
    return data ?? []
  },

  async getQuizzes(moduleId: string) {
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('module_id', moduleId)
    if (error) throw error
    return data ?? []
  },

  async saveQuizResult(result: { user_id: string; module_id: string; score: number; total_questions: number }) {
    const { data, error } = await supabase
      .from('quiz_results')
      .insert(result)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getQuizResults(userId: string) {
    const { data, error } = await supabase
      .from('quiz_results')
      .select('*, training_modules(title)')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false })
    if (error) throw error
    return data ?? []
  },
}
