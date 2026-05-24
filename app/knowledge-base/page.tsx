'use client'
import { useState, useEffect, useRef } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Upload, BookOpen, FileText, Trash2, Search, Loader2, File, Eye } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { formatDate, truncate } from '@/lib/utils'
import type { Document } from '@/types'

const DOC_TYPES = ['fdp', 'report', 'manual', 'policy', 'technical', 'other']

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [filtered, setFiltered] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState({ title: '', type: 'technical' })
  const [file, setFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)

  useEffect(() => { loadDocs() }, [])

  useEffect(() => {
    let result = documents
    if (typeFilter !== 'all') result = result.filter((d) => d.type === typeFilter)
    if (search) result = result.filter((d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.extracted_text?.toLowerCase().includes(search.toLowerCase())
    )
    setFiltered(result)
  }, [documents, search, typeFilter])

  const loadDocs = async () => {
    setLoading(true)
    const supabase = createClient()
    const { data } = await supabase.from('documents').select('*').order('created_at', { ascending: false })
    setDocuments(data ?? [])
    setLoading(false)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file || !form.title) return
    setUploading(true)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      const fileExt = file.name.split('.').pop()
      const filePath = `documents/${Date.now()}_${file.name}`

      const { error: uploadErr } = await supabase.storage
        .from('rsos-documents')
        .upload(filePath, file, { upsert: false })

      const fileUrl = uploadErr
        ? ''
        : supabase.storage.from('rsos-documents').getPublicUrl(filePath).data.publicUrl

      // Extract text from txt files client-side
      let extractedText = ''
      if (file.type === 'text/plain') {
        extractedText = await file.text()
      }

      await supabase.from('documents').insert({
        title: form.title,
        file_url: fileUrl,
        file_name: file.name,
        file_size: file.size,
        extracted_text: extractedText,
        type: form.type,
        uploaded_by: user?.id,
      })

      setOpen(false)
      setForm({ title: '', type: 'technical' })
      setFile(null)
      await loadDocs()
    } finally {
      setUploading(false)
    }
  }

  const deleteDoc = async (id: string) => {
    if (!confirm('Delete this document?')) return
    const supabase = createClient()
    await supabase.from('documents').delete().eq('id', id)
    setDocuments((d) => d.filter((doc) => doc.id !== id))
  }

  const typeColors: Record<string, string> = {
    fdp: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    report: 'text-green-400 bg-green-500/10 border-green-500/30',
    manual: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    policy: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    technical: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    other: 'text-slate-400 bg-slate-500/10 border-slate-500/30',
  }

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Knowledge Base" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Controls */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search documents…"
                  className="pl-9 w-64"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {DOC_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Upload className="w-4 h-4" /> Upload Document</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
                <form onSubmit={handleUpload} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Document Title *</Label>
                    <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Reservoir Engineering Guidelines 2024" />
                  </div>
                  <div className="space-y-2">
                    <Label>Document Type</Label>
                    <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DOC_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>File *</Label>
                    <div
                      className="border-2 border-dashed border-slate-600 rounded-lg p-6 text-center cursor-pointer hover:border-blue-500/50 transition-colors"
                      onClick={() => fileRef.current?.click()}
                    >
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                        className="hidden"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      />
                      {file ? (
                        <div>
                          <File className="w-6 h-6 text-blue-400 mx-auto mb-1" />
                          <p className="text-white text-sm font-medium">{file.name}</p>
                          <p className="text-slate-400 text-xs">{(file.size / 1024).toFixed(0)} KB</p>
                        </div>
                      ) : (
                        <div>
                          <Upload className="w-6 h-6 text-slate-500 mx-auto mb-1" />
                          <p className="text-slate-400 text-sm">Click to select file</p>
                          <p className="text-slate-500 text-xs">PDF, DOC, TXT, images</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={uploading || !file}>
                      {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</> : 'Upload'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Stats */}
          <div className="flex gap-4 text-sm">
            <span className="text-slate-400">{documents.length} total documents</span>
            {Object.entries(
              documents.reduce((acc, d) => ({ ...acc, [d.type]: (acc[d.type] ?? 0) + 1 }), {} as Record<string, number>)
            ).map(([type, count]) => (
              <span key={type} className={`px-2 py-0.5 rounded-full border text-xs capitalize ${typeColors[type] ?? typeColors.other}`}>
                {count} {type}
              </span>
            ))}
          </div>

          {/* Document list */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-36 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20">
              <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No documents found. Upload your first document.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((doc) => (
                <Card key={doc.id} className="hover:border-slate-600 transition-colors">
                  <CardContent className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-9 h-9 bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText className="w-4 h-4 text-slate-300" />
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full border capitalize flex-shrink-0 ${typeColors[doc.type] ?? typeColors.other}`}>
                        {doc.type}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-white text-sm font-semibold leading-tight">{doc.title}</h3>
                      {doc.file_name && <p className="text-slate-500 text-xs mt-0.5">{doc.file_name}</p>}
                      {doc.extracted_text && (
                        <p className="text-slate-400 text-xs mt-2 line-clamp-2">{truncate(doc.extracted_text, 120)}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                      <span className="text-slate-500 text-xs">{formatDate(doc.created_at)}</span>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedDoc(doc)}>
                          <Eye className="w-3 h-3" />
                        </Button>
                        {doc.file_url && (
                          <a href={doc.file_url} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" className="h-7 w-7">
                              <BookOpen className="w-3 h-3" />
                            </Button>
                          </a>
                        )}
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteDoc(doc.id)}>
                          <Trash2 className="w-3 h-3 text-slate-500 hover:text-red-400" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Doc preview modal */}
          {selectedDoc && (
            <Dialog open={!!selectedDoc} onOpenChange={() => setSelectedDoc(null)}>
              <DialogContent className="max-w-2xl max-h-[80vh]">
                <DialogHeader>
                  <DialogTitle>{selectedDoc.title}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto">
                  {selectedDoc.extracted_text ? (
                    <div className="prose-dark text-sm whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                      {selectedDoc.extracted_text}
                    </div>
                  ) : (
                    <p className="text-slate-400 text-sm">No extracted text. Open the file directly.</p>
                  )}
                  {selectedDoc.file_url && (
                    <a href={selectedDoc.file_url} target="_blank" rel="noopener noreferrer" className="block mt-4">
                      <Button variant="outline" size="sm">Open File</Button>
                    </a>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
    </div>
  )
}
