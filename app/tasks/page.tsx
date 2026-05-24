'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, CheckSquare, Trash2, Calendar, AlertTriangle, User } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { getStatusBadgeClass, formatDate } from '@/lib/utils'
import type { Task } from '@/types'

const STATUSES = ['todo', 'in_progress', 'review', 'done']
const PRIORITIES = ['low', 'medium', 'high', 'critical']

function TasksContent() {
  const searchParams = useSearchParams()
  const projectFilter = searchParams.get('project') ?? ''

  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [form, setForm] = useState({
    title: '', description: '', priority: 'medium', status: 'todo',
    due_date: '', project_id: projectFilter,
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadData() }, [projectFilter, statusFilter])

  const loadData = async () => {
    setLoading(true)
    const supabase = createClient()
    const [{ data: taskData }, { data: projData }] = await Promise.all([
      (() => {
        let q = supabase.from('tasks').select('*').order('due_date', { ascending: true, nullsFirst: false })
        if (projectFilter) q = q.eq('project_id', projectFilter)
        if (statusFilter !== 'all') q = q.eq('status', statusFilter)
        return q
      })(),
      supabase.from('projects').select('id, name').order('name'),
    ])
    setTasks(taskData ?? [])
    setProjects(projData ?? [])
    setLoading(false)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('tasks').insert({
      ...form,
      assigned_to: user?.id ?? '',
      created_by: user?.id ?? '',
      project_id: form.project_id || null,
      due_date: form.due_date || null,
    })
    setOpen(false)
    setForm({ title: '', description: '', priority: 'medium', status: 'todo', due_date: '', project_id: projectFilter })
    await loadData()
    setSaving(false)
  }

  const updateStatus = async (id: string, status: string) => {
    const supabase = createClient()
    await supabase.from('tasks').update({ status }).eq('id', id)
    setTasks((ts) => ts.map((t) => t.id === id ? { ...t, status: status as Task['status'] } : t))
  }

  const deleteTask = async (id: string) => {
    const supabase = createClient()
    await supabase.from('tasks').delete().eq('id', id)
    setTasks((ts) => ts.filter((t) => t.id !== id))
  }

  const grouped = STATUSES.reduce((acc, s) => ({
    ...acc,
    [s]: tasks.filter((t) => t.status === s),
  }), {} as Record<string, Task[]>)

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Task Management" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Controls */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s.replace('_', ' ')}</SelectItem>)}
                </SelectContent>
              </Select>
              <span className="text-slate-400 text-sm">{tasks.length} tasks</span>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="w-4 h-4" /> New Task</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Task</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Title *</Label>
                    <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Review well log interpretation" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Priority</Label>
                      <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {PRIORITIES.map((p) => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Status</Label>
                      <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s.replace('_', ' ')}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Due Date</Label>
                      <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Project</Label>
                      <Select value={form.project_id} onValueChange={(v) => setForm({ ...form, project_id: v })}>
                        <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">None</SelectItem>
                          {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Task details…" rows={3} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create Task'}</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Kanban board */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {STATUSES.map((status) => (
              <div key={status} className="flex flex-col gap-3">
                <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-sm font-medium ${getStatusBadgeClass(status)}`}>
                  <span className="capitalize">{status.replace('_', ' ')}</span>
                  <span className="bg-slate-700 text-slate-300 rounded-full px-2 py-0.5 text-xs">{grouped[status]?.length ?? 0}</span>
                </div>

                {loading ? (
                  <div className="h-24 bg-slate-800/50 rounded-lg animate-pulse" />
                ) : grouped[status]?.length === 0 ? (
                  <div className="h-16 border border-dashed border-slate-700 rounded-lg flex items-center justify-center">
                    <p className="text-slate-600 text-xs">Empty</p>
                  </div>
                ) : (
                  grouped[status].map((task) => (
                    <Card key={task.id} className="hover:border-slate-600 transition-colors">
                      <CardContent className="p-3 space-y-2">
                        <p className="text-white text-sm font-medium leading-tight">{task.title}</p>
                        {task.description && (
                          <p className="text-slate-500 text-xs line-clamp-2">{task.description}</p>
                        )}
                        <div className="flex items-center justify-between">
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusBadgeClass(task.priority)}`}>
                            {task.priority}
                          </span>
                          {task.due_date && (
                            <div className="flex items-center gap-1 text-xs text-slate-400">
                              <Calendar className="w-3 h-3" />
                              {formatDate(task.due_date)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-slate-700/50">
                          <Select value={task.status} onValueChange={(v) => updateStatus(task.id, v)}>
                            <SelectTrigger className="h-6 text-xs w-28 border-0 p-0 bg-transparent focus:ring-0">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize text-xs">{s.replace('_', ' ')}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteTask(task.id)}>
                            <Trash2 className="w-3 h-3 text-slate-500 hover:text-red-400" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="flex h-screen bg-slate-950 items-center justify-center text-slate-400">Loading tasks…</div>}>
      <TasksContent />
    </Suspense>
  )
}
