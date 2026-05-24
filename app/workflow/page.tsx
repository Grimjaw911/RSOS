'use client'
import { useState, useEffect } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GitBranch, CheckCircle, Clock, XCircle, Circle, ChevronRight } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { getStatusBadgeClass } from '@/lib/utils'
import Link from 'next/link'

interface WorkflowProject {
  id: string
  name: string
  status: string
  steps: { id: string; step_name: string; step_order: number; status: string; assigned_role: string }[]
}

export default function WorkflowPage() {
  const [wfProjects, setWfProjects] = useState<WorkflowProject[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: projects } = await supabase.from('projects').select('id, name, status').order('created_at', { ascending: false }).limit(20)
      if (!projects) { setLoading(false); return }

      const withSteps = await Promise.all(
        projects.map(async (p) => {
          const { data: steps } = await supabase
            .from('workflow_steps')
            .select('*')
            .eq('project_id', p.id)
            .order('step_order')
          return { ...p, steps: steps ?? [] }
        })
      )
      setWfProjects(withSteps)
      setLoading(false)
    }
    load()
  }, [])

  const updateStep = async (projectId: string, stepId: string, status: string) => {
    const supabase = createClient()
    await supabase.from('workflow_steps').update({ status }).eq('id', stepId)
    setWfProjects((ps) =>
      ps.map((p) =>
        p.id === projectId
          ? { ...p, steps: p.steps.map((s) => s.id === stepId ? { ...s, status } : s) }
          : p
      )
    )
  }

  const getStepIcon = (status: string) => {
    if (status === 'approved') return <CheckCircle className="w-5 h-5 text-green-400" />
    if (status === 'rejected') return <XCircle className="w-5 h-5 text-red-400" />
    if (status === 'in_review') return <Clock className="w-5 h-5 text-blue-400" />
    return <Circle className="w-5 h-5 text-slate-600" />
  }

  const calcProgress = (steps: WorkflowProject['steps']) => {
    if (!steps.length) return 0
    return Math.round(steps.filter((s) => s.status === 'approved').length / steps.length * 100)
  }

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Approval Workflows" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          <div className="flex items-center gap-3">
            <GitBranch className="w-5 h-5 text-blue-400" />
            <p className="text-slate-300">Track approval workflows across all projects. Engineer → Senior Engineer → Manager.</p>
          </div>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-40 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : wfProjects.length === 0 ? (
            <div className="text-center py-20">
              <GitBranch className="w-12 h-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No projects found. Create a project to see workflows.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {wfProjects.map((project) => {
                const progress = calcProgress(project.steps)
                return (
                  <Card key={project.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Link href={`/projects/${project.id}`} className="text-white font-semibold hover:text-blue-400 transition-colors">
                            {project.name}
                          </Link>
                          <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${getStatusBadgeClass(project.status)}`}>
                            {project.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-green-500 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-slate-400 text-xs">{progress}%</span>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {project.steps.length === 0 ? (
                        <p className="text-slate-500 text-sm">No workflow steps defined. Open the project to initialize.</p>
                      ) : (
                        <div className="flex items-start gap-2 overflow-x-auto pb-2">
                          {project.steps.map((step, i) => (
                            <div key={step.id} className="flex items-center gap-2 flex-shrink-0">
                              <div className="flex flex-col items-center gap-2 min-w-[160px]">
                                <div className="flex items-center gap-2">
                                  {getStepIcon(step.status)}
                                  <span className="text-white text-sm font-medium">{step.step_name}</span>
                                </div>
                                <Select
                                  value={step.status}
                                  onValueChange={(v) => updateStep(project.id, step.id, v)}
                                >
                                  <SelectTrigger className="w-36 h-7 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {['pending', 'in_review', 'approved', 'rejected'].map((s) => (
                                      <SelectItem key={s} value={s} className="capitalize text-xs">{s.replace('_', ' ')}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <span className="text-slate-500 text-xs capitalize">{step.assigned_role}</span>
                              </div>
                              {i < project.steps.length - 1 && (
                                <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
