'use client'
import { useState, useEffect } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, FolderKanban, Calendar, ChevronRight, Search } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { getStatusBadgeClass, formatDate } from '@/lib/utils'
import Link from 'next/link'
import type { Project } from '@/types'

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [filtered, setFiltered] = useState<Project[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', status: 'planning', field_name: '', start_date: '', end_date: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadProjects() }, [])

  useEffect(() => {
    const q = search.toLowerCase()
    setFiltered(projects.filter((p) => p.name.toLowerCase().includes(q) || p.field_name?.toLowerCase().includes(q)))
  }, [search, projects])

  const loadProjects = async () => {
    setLoading(true)
    const supabase = createClient()
    const { data } = await supabase.from('projects').select('*').order('created_at', { ascending: false })
    setProjects(data ?? [])
    setFiltered(data ?? [])
    setLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('projects').insert({ ...form, created_by: user?.id ?? '' })
    setOpen(false)
    setForm({ name: '', description: '', status: 'planning', field_name: '', start_date: '', end_date: '' })
    await loadProjects()
    setSaving(false)
  }

  const statuses = ['planning', 'drilling', 'production', 'completed', 'suspended']
  const statusCounts = statuses.reduce((acc, s) => ({
    ...acc,
    [s]: projects.filter((p) => p.status === s).length,
  }), {} as Record<string, number>)

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Projects" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Status overview */}
          <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
            {statuses.map((s) => (
              <div key={s} className={`rounded-lg border p-3 text-center ${getStatusBadgeClass(s)}`}>
                <p className="text-xl font-bold">{statusCounts[s] ?? 0}</p>
                <p className="text-xs capitalize mt-0.5">{s}</p>
              </div>
            ))}
          </div>

          {/* Header controls */}
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search projects…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4" /> New Project</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Project</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Project Name *</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Egbema Field Development Phase 2" />
                  </div>
                  <div className="space-y-2">
                    <Label>Field Name</Label>
                    <Input value={form.field_name} onChange={(e) => setForm({ ...form, field_name: e.target.value })} placeholder="e.g. Egbema Oil Field" />
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {statuses.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Start Date</Label>
                      <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>End Date</Label>
                      <Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Project scope and objectives…" rows={3} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create Project'}</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Projects grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-40 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20">
              <FolderKanban className="w-12 h-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No projects yet. Create your first project.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`}>
                  <Card className="hover:border-slate-600 transition-colors cursor-pointer h-full">
                    <CardContent className="p-5 flex flex-col gap-3 h-full">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-9 h-9 bg-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                          <FolderKanban className="w-4 h-4 text-blue-400" />
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${getStatusBadgeClass(p.status)}`}>
                          {p.status}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h3 className="text-white font-semibold text-sm leading-tight">{p.name}</h3>
                        {p.field_name && <p className="text-slate-400 text-xs mt-1">{p.field_name}</p>}
                        {p.description && (
                          <p className="text-slate-500 text-xs mt-2 line-clamp-2">{p.description}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-700/50">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {p.start_date ? formatDate(p.start_date) : 'No start date'}
                        </div>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
