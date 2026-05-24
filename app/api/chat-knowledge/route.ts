import { NextRequest, NextResponse } from 'next/server'
import { callGroqAI } from '@/lib/ai'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    const { message, userId } = await req.json()

    if (!message?.trim()) {
      return NextResponse.json({ error: 'Message required' }, { status: 400 })
    }

    const supabase = createServerSupabaseClient()

    // RAG: Search documents for relevant context
    const keywords = message.toLowerCase().split(' ').filter((w: string) => w.length > 3)
    const searchQuery = keywords.slice(0, 3).join(' | ')

    let context = ''
    let sources: string[] = []

    try {
      // Simple text search across document extracts
      const { data: docs } = await supabase
        .from('documents')
        .select('title, extracted_text, type')
        .not('extracted_text', 'is', null)
        .limit(20)

      if (docs && docs.length > 0) {
        // Score documents by keyword relevance
        const scored = docs.map((doc) => {
          const text = (doc.extracted_text ?? '').toLowerCase()
          const score = keywords.reduce((s: number, kw: string) => s + (text.includes(kw) ? 1 : 0), 0)
          return { ...doc, score }
        }).filter((d) => d.score > 0).sort((a, b) => b.score - a.score).slice(0, 3)

        if (scored.length > 0) {
          context = scored.map((doc) => {
            const excerpt = doc.extracted_text?.slice(0, 800) ?? ''
            return `[${doc.type.toUpperCase()}] "${doc.title}":\n${excerpt}`
          }).join('\n\n---\n\n')
          sources = scored.map((d) => d.title)
        }
      }
    } catch {
      // Proceed without document context
    }

    const systemPrompt = `You are RSOS-AI, the intelligent engineering assistant for Renaissance Energy's Smart Operations Suite.

Your knowledge includes:
- Petroleum engineering (reservoir, production, drilling, completions)
- Field development planning and optimization
- Well performance analysis and diagnostics
- HSE standards and operational procedures
- Geoscience and petrophysics
- Company-specific knowledge from uploaded documents

${context ? `The following company documents are relevant to this query:\n\n${context}\n\n` : ''}
Guidelines:
- If company documents are provided, reference them specifically
- If no documents match, use your petroleum engineering expertise
- Be precise with numbers and technical terminology
- Structure long answers with clear sections
- Flag when information is not in company documents (use general knowledge)
- Always be helpful and technically accurate`

    const response = await callGroqAI(message, systemPrompt)

    // Save to chat history
    if (userId) {
      try {
        await supabase.from('chat_history').insert({
          user_id: userId,
          message,
          response,
          sources,
        })
      } catch {
        // Non-critical
      }
    }

    return NextResponse.json({ response, sources })
  } catch (err: any) {
    console.error('[chat-knowledge]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
