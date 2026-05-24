'use client'
import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Calendar, CheckSquare, FileText, GitBranch, Loader2, Trash2 } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { getStatusBadgeClass, formatDate } from '@/lib/utils'
import Link from 'next/link'
import type { Project, Task, WorkflowStep } from '@/types'

const WORKFLOW_STEPS = [
  { step_name: 'Engineering Review', step_order: 1, assigned_role: 'engineer' },
  { step_name: 'Senior Engineer Approval', step_order: 2, assigned_role: 'engineer' },
  { step_name: 'Management Sign-off', step_order: 3, assigned_role: 'admin' },
]

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [workflow, setWorkflow] = useState<WorkflowStep[]>([])
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState('')
  const [reportLoading, setReportLoading] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)

  useEffect(() => { load() }, [id])

  const load = async () => {
    setLoading(true)
    const supabase = createClient()
    const [{ data: proj }, { data: taskData }, { data: wfData }] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).single(),
      supabase.from('tasks').select('*').eq('project_id', id).order('created_at', { ascending: false }),
      supabase.from('workflow_steps').select('*').eq('project_id', id).order('step_order'),
    ])
    setProject(proj)
    setTasks(taskData ?? [])

    // Initialize workflow if none
    if (!wfData || wfData.length === 0) {
      const { data: newWf } = await supabase
        .from('workflow_steps')
        .insert(WORKFLOW_STEPS.map((s) => ({ ...s, project_id: id, status: 'pending' })))
        .select()
      setWorkflow(newWf ?? [])
    } else {
      setWorkflow(wfData)
    }

    setLoading(false)
  }

  const updateStatus = async (newStatus: string) => {
    setStatusUpdating(true)
    const supabase = createClient()
    await supabase.from('projects').update({ status: newStatus }).eq('id', id)
    setProject((p) => p ? { ...p, status: newStatus as Project['status'] } : p)
    setStatusUpdating(false)
  }

  const updateWorkflowStep = async (stepId: string, status: string) => {
    const supabase = createClient()
    await supabase.from('workflow_steps').update({ status }).eq('id', stepId)
    setWorkflow((wf) => wf.map((s) => s.id === stepId ? { ...s, status: status as WorkflowStep['status'] } : s))
  }

  const generateReport = async () => {
    setReportLoading(true)
    try {
      const res = await fetch('/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, tasks, workflow, type: 'field_development_plan' }),
      })
      const data = await res.json()
      setReport(data.report)
    } catch (e) {
      console.error(e)
    } finally {
      setReportLoading(false)
    }
  }

  const deleteProject = async () => {
    if (!confirm('Delete this project? This cannot be undone.')) return
    const supabase = createClient()
    await supabase.from('projects').delete().eq('id', id)
    router.push('/projects')
  }

  if (loading) return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
      </div>
    </div>
  )

  if (!project) return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex items-center justify-center">
        <p className="text-slate-400">Project not found.</p>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title={project.name} />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Link href="/projects" className="hover:text-white flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Projects
            </Link>
            <span>/</span>
            <span className="text-white">{project.name}</span>
          </div>

          {/* Project header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-white text-xl font-bold">{project.name}</h2>
              {project.field_name && <p className="text-slate-400 text-sm mt-1">{project.field_name}</p>}
              {project.description && <p className="text-slate-500 text-sm mt-2 max-w-xl">{project.description}</p>}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Select value={project.status} onValueChange={updateStatus} disabled={statusUpdating}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['planning', 'drilling', 'production', 'completed', 'suspended'].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="destructive" size="icon" onClick={deleteProject}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Timeline */}
          {(project.start_date || project.end_date) && (
            <div className="flex items-center gap-4 text-sm text-slate-400">
              <Calendar className="w-4 h-4" />
              {project.start_date && <span>Start: <span className="text-white">{formatDate(project.start_date)}</span></span>}
              {project.end_date && <span>End: <span className="text-white">{formatDate(project.end_date)}</span></span>}
            </div>
          )}

          <Tabs defaultValue="tasks">
            <TabsList>
              <TabsTrigger value="tasks">
                <CheckSquare className="w-4 h-4 mr-1" /> Tasks ({tasks.length})
              </TabsTrigger>
              <TabsTrigger value="workflow">
                <GitBranch className="w-4 h-4 mr-1" /> Workflow
              </TabsTrigger>
              <TabsTrigger value="report">
                <FileText className="w-4 h-4 mr-1" /> Report
              </TabsTrigger>
            </TabsList>

            <TabsContent value="tasks">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-base">Project Tasks</CardTitle>
                  <Link href={`/tasks?project=${id}`}>
                    <Button size="sm" variant="outline">Manage Tasks</Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  {tasks.length === 0 ? (
                    <p className="text-slate-500 text-sm text-center py-6">No tasks yet for this project.</p>
                  ) : (
                    <div className="space-y-2">
                      {tasks.map((t) => (
                        <div key={t.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-700/30">
                          <div>
                            <p className="text-white text-sm font-medium">{t.title}</p>
                            {t.due_date && <p className="text-slate-400 text-xs">{formatDate(t.due_date)}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusBadgeClass(t.priority)}`}>{t.priority}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="workflow">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Approval Workflow</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {workflow.map((step, i) => (
                      <div key={step.id} className="flex items-center gap-4">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                          step.status === 'approved' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                          step.status === 'rejected' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                          step.status === 'in_review' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                          'bg-slate-700 text-slate-400 border border-slate-600'
                        }`}>{i + 1}</div>
                        <div className="flex-1">
                          <p className="text-white text-sm font-medium">{step.step_name}</p>
                          <p className="text-slate-500 text-xs capitalize">{step.assigned_role}</p>
                        </div>
                        <Select value={step.status} onValueChange={(v) => updateWorkflowStep(step.id, v)}>
                          <SelectTrigger className="w-32 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {['pending', 'in_review', 'approved', 'rejected'].map((s) => (
                              <SelectItem key={s} value={s} className="capitalize text-xs">{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="report">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-base">Field Development Plan</CardTitle>
                  <Button size="sm" onClick={generateReport} disabled={reportLoading}>
                    {reportLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</> : 'Generate FDP Report'}
                  </Button>
                </CardHeader>
                <CardContent>
                  {report ? (
                    <>
                      <div className="prose-dark bg-slate-900/50 rounded-lg p-5 whitespace-pre-wrap text-sm leading-relaxed">
                        {report}
                      </div>
                      <Button
                        variant="outline" size="sm" className="mt-4"
                        onClick={() => {
                          const blob = new Blob([report], { type: 'text/plain' })
                          const a = document.createElement('a')
                          a.href = URL.createObjectURL(blob)
                          a.download = `FDP_${project.name.replace(/\s+/g, '_')}.txt`
                          a.click()
                        }}
                      >
                        Download FDP
                      </Button>
                    </>
                  ) : (
                    <p className="text-slate-500 text-sm text-center py-6">
                      Click &quot;Generate FDP Report&quot; to create an AI-powered Field Development Plan for this project.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
