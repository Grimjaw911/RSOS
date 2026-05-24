'use client'
import { useState, useEffect } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { GraduationCap, Clock, BookOpen, ChevronRight, CheckCircle, HelpCircle } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import Link from 'next/link'

interface Module {
  id: string
  title: string
  role: string
  content: string
  description: string
  duration_minutes: number
  order_index: number
}

interface QuizResult {
  module_id: string
  score: number
  total_questions: number
}

export default function TrainingPage() {
  const [modules, setModules] = useState<Module[]>([])
  const [results, setResults] = useState<QuizResult[]>([])
  const [selectedModule, setSelectedModule] = useState<Module | null>(null)
  const [loading, setLoading] = useState(true)
  const [userRole, setUserRole] = useState('engineer')

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single()
      const role = profile?.role ?? 'engineer'
      setUserRole(role)

      const [{ data: mods }, { data: quiz }] = await Promise.all([
        supabase.from('training_modules').select('*').order('order_index'),
        supabase.from('quiz_results').select('module_id, score, total_questions').eq('user_id', user.id).order('completed_at', { ascending: false }),
      ])

      const filteredMods = (mods ?? []).filter((m: Module) =>
        m.role === 'all' || m.role === role || role === 'admin'
      )
      setModules(filteredMods)

      // Keep only latest result per module
      const latestResults: Record<string, QuizResult> = {}
      ;(quiz ?? []).forEach((r: QuizResult) => {
        if (!latestResults[r.module_id]) latestResults[r.module_id] = r
      })
      setResults(Object.values(latestResults))
      setLoading(false)
    }
    load()
  }, [])

  const getModuleResult = (moduleId: string) =>
    results.find((r) => r.module_id === moduleId)

  const completedCount = modules.filter((m) => getModuleResult(m.id)).length
  const overallProgress = modules.length > 0 ? Math.round(completedCount / modules.length * 100) : 0

  const roleColors: Record<string, string> = {
    all: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    engineer: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    analyst: 'text-green-400 bg-green-500/10 border-green-500/30',
    trainee: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    admin: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  }

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Training Programs" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Progress summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="md:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Your Learning Progress</CardTitle>
                <CardDescription className="capitalize">{userRole} learning path</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">{completedCount} of {modules.length} modules completed</span>
                  <span className="text-white font-bold">{overallProgress}%</span>
                </div>
                <Progress value={overallProgress} className="h-3" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-bold text-xl">{completedCount}</p>
                    <p className="text-slate-400 text-xs">Completed</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <HelpCircle className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-white font-bold text-xl">{results.reduce((s, r) => s + Math.round(r.score / r.total_questions * 100), 0) / Math.max(results.length, 1) | 0}%</p>
                    <p className="text-slate-400 text-xs">Avg Quiz Score</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Module grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-48 bg-slate-800/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : modules.length === 0 ? (
            <div className="text-center py-20">
              <GraduationCap className="w-12 h-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No training modules available for your role yet.</p>
              <p className="text-slate-500 text-sm mt-2">An admin can add modules from the database.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {modules.map((mod) => {
                const result = getModuleResult(mod.id)
                const score = result ? Math.round(result.score / result.total_questions * 100) : null

                return (
                  <Card key={mod.id} className="hover:border-slate-600 transition-colors">
                    <CardContent className="p-5 flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-xl flex items-center justify-center">
                          <GraduationCap className="w-5 h-5 text-blue-400" />
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${roleColors[mod.role] ?? roleColors.all}`}>
                          {mod.role}
                        </span>
                      </div>

                      <div className="flex-1">
                        <h3 className="text-white font-semibold text-sm">{mod.title}</h3>
                        {mod.description && (
                          <p className="text-slate-400 text-xs mt-1 line-clamp-2">{mod.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Clock className="w-3 h-3" />
                        {mod.duration_minutes ?? 30} min
                      </div>

                      {score !== null && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Last quiz score</span>
                            <span className={score >= 80 ? 'text-green-400' : score >= 60 ? 'text-yellow-400' : 'text-red-400'}>
                              {score}%
                            </span>
                          </div>
                          <Progress value={score} className={`h-1.5 ${score >= 80 ? '[&>div]:bg-green-500' : score >= 60 ? '[&>div]:bg-yellow-500' : '[&>div]:bg-red-500'}`} />
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => setSelectedModule(mod)}
                        >
                          <BookOpen className="w-3 h-3 mr-1" /> Study
                        </Button>
                        <Link href={`/quizzes?module=${mod.id}`} className="flex-1">
                          <Button size="sm" variant={score !== null ? 'secondary' : 'default'} className="w-full">
                            <HelpCircle className="w-3 h-3 mr-1" /> {score !== null ? 'Retake' : 'Quiz'}
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Module content modal */}
      {selectedModule && (
        <Dialog open={!!selectedModule} onOpenChange={() => setSelectedModule(null)}>
          <DialogContent className="max-w-3xl max-h-[85vh]">
            <DialogHeader>
              <DialogTitle>{selectedModule.title}</DialogTitle>
            </DialogHeader>
            <div className="overflow-y-auto max-h-[60vh]">
              <div className="prose-dark text-sm leading-relaxed whitespace-pre-wrap">
                {selectedModule.content}
              </div>
            </div>
            <div className="flex justify-between pt-4 border-t border-slate-700">
              <Button variant="outline" onClick={() => setSelectedModule(null)}>Close</Button>
              <Link href={`/quizzes?module=${selectedModule.id}`}>
                <Button onClick={() => setSelectedModule(null)}>
                  Take Quiz <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
