'use client'
import { useState, useEffect, useRef } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { Send, Bot, User, Loader2, Zap, BookOpen, RefreshCw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { formatDatetime } from '@/lib/utils'
import type { ChatMessage } from '@/types'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: string[]
  timestamp: string
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const init = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUserId(user.id)

      // Load history
      const { data: history } = await supabase
        .from('chat_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(30)

      if (history) {
        const msgs: Message[] = []
        history.forEach((h: ChatMessage) => {
          msgs.push({ id: h.id + '-u', role: 'user', content: h.message, timestamp: h.created_at })
          msgs.push({ id: h.id + '-a', role: 'assistant', content: h.response, sources: h.sources, timestamp: h.created_at })
        })
        setMessages(msgs)
      }
    }
    init()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || loading) return

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date().toISOString(),
    }
    setMessages((m) => [...m, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat-knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg.content, userId }),
      })

      if (!res.ok) throw new Error('Failed to get response')
      const data = await res.json()

      const assistantMsg: Message = {
        id: Date.now().toString() + '-a',
        role: 'assistant',
        content: data.response,
        sources: data.sources,
        timestamp: new Date().toISOString(),
      }
      setMessages((m) => [...m, assistantMsg])
    } catch (e) {
      const errMsg: Message = {
        id: Date.now().toString() + '-err',
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please check your Groq API key configuration.',
        timestamp: new Date().toISOString(),
      }
      setMessages((m) => [...m, errMsg])
    } finally {
      setLoading(false)
    }
  }

  const clearChat = async () => {
    if (!userId) return
    const supabase = createClient()
    await supabase.from('chat_history').delete().eq('user_id', userId)
    setMessages([])
  }

  const SUGGESTED = [
    'Explain decline curve analysis methods',
    'What is water breakthrough and how to detect it?',
    'Summarize our field development strategy',
    'What are the key HSE requirements for well intervention?',
  ]

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="AI Knowledge Assistant" />
        <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden">

          {/* Chat header */}
          <div className="flex items-center justify-between px-6 py-3 border-b border-slate-700/50 bg-slate-900/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-white text-sm font-semibold">RSOS-AI Assistant</p>
                <p className="text-slate-400 text-xs">Powered by your company knowledge base</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={clearChat}>
              <RefreshCw className="w-3 h-3 mr-1" /> Clear
            </Button>
          </div>

          {/* Messages area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-6">
                <div className="text-center">
                  <Bot className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                  <p className="text-white font-semibold">Ask anything about your operations</p>
                  <p className="text-slate-400 text-sm mt-1">
                    RSOS-AI uses your uploaded documents to answer questions
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl">
                  {SUGGESTED.map((s) => (
                    <button
                      key={s}
                      onClick={() => setInput(s)}
                      className="text-left p-3 rounded-lg border border-slate-700 bg-slate-800/50 text-slate-300 text-sm hover:bg-slate-700 hover:text-white transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <Bot className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[80%] ${msg.role === 'user' ? 'order-first' : ''}`}>
                    <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-sm'
                        : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-tl-sm'
                    }`}>
                      {msg.content}
                    </div>
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.sources.map((src, i) => (
                          <span key={i} className="flex items-center gap-1 text-xs text-slate-500 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
                            <BookOpen className="w-2.5 h-2.5" /> {src}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-slate-600 text-[10px] mt-1 px-1">
                      {formatDatetime(msg.timestamp)}
                    </p>
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-7 h-7 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <User className="w-3.5 h-3.5 text-slate-300" />
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="bg-slate-800 border border-slate-700 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Thinking…
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input area */}
          <div className="px-6 pb-6 pt-3 border-t border-slate-700/50">
            <div className="flex items-end gap-3 bg-slate-800 border border-slate-700 rounded-xl p-3">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendMessage()
                  }
                }}
                placeholder="Ask about reservoir performance, well data, company procedures…"
                className="min-h-0 resize-none border-0 bg-transparent p-0 text-white placeholder:text-slate-500 focus-visible:ring-0"
                rows={2}
              />
              <Button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                size="icon"
                className="flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-slate-600 text-xs mt-2 text-center">
              Press Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
