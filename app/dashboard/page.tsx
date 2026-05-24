'use client'
import { useEffect, useState } from 'react'
import { BarChart3, Droplets, CheckSquare, FolderKanban, BookOpen, Users, TrendingUp, AlertTriangle, Activity, Zap } from 'lucide-react'
import { StatCard } from '@/components/dashboard/StatCard'
import { Topbar } from '@/components/dashboard/Topbar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/utils/supabase/client'
import { getStatusBadgeClass, formatDate } from '@/lib/utils'
import Link from 'next/link'

interface DashStats {
  projects: number
  activeWells: number
  pendingTasks: number
  documents: number
  totalOil: number
  totalGas: number
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashStats>({
    projects: 0, activeWells: 0, pendingTasks: 0,
    documents: 0, totalOil: 0, totalGas: 0,
  })
  const [recentProjects, setRecentProjects] = useState<any[]>([])
  const [recentTasks, setRecentTasks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const [
        { count: projectCount },
        { count: wellCount },
        { count: taskCount },
        { count: docCount },
        { data: prodData },
        { data: projects },
        { data: tasks },
      ] = await Promise.all([
        supabase.from('projects').select('*', { count: 'exact', head: true }),
        supabase.from('wells').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('tasks').select('*', { count: 'exact', head: true }).neq('status', 'done'),
        supabase.from('documents').select('*', { count: 'exact', head: true }),
        supabase.from('production_data').select('oil_rate,gas_rate').order('date', { ascending: false }).limit(30),
        supabase.from('projects').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('tasks').select('*').neq('status', 'done').order('due_date', { ascending: true }).limit(5),
      ])

      const avgOil = prodData?.length
        ? prodData.reduce((s, d) => s + (d.oil_rate || 0), 0) / prodData.length
        : 0
      const avgGas = prodData?.length
        ? prodData.reduce((s, d) => s + (d.gas_rate || 0), 0) / prodData.length
        : 0

      setStats({
        projects: projectCount ?? 0,
        activeWells: wellCount ?? 0,
        pendingTasks: taskCount ?? 0,
        documents: docCount ?? 0,
        totalOil: Math.round(avgOil),
        totalGas: Math.round(avgGas),
      })
      setRecentProjects(projects ?? [])
      setRecentTasks(tasks ?? [])
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="flex flex-col h-full">
      <Topbar title="Operations Overview" />
      <div className="flex-1 p-6 space-y-6 overflow-y-auto">

        {/* Hero banner */}
        <div className="relative rounded-2xl bg-gradient-to-r from-blue-900/50 via-slate-800/50 to-cyan-900/50 border border-blue-500/20 p-6 overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-48 opacity-10">
            <div className="w-full h-full bg-gradient-to-l from-blue-400 to-transparent" />
          </div>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center">
                  <Zap className="w-3 h-3 text-white" />
                </div>
                <span className="text-blue-400 text-sm font-medium">Renaissance Smart Operations Suite</span>
              </div>
              <h2 className="text-white text-2xl font-bold">Good morning, Engineer</h2>
              <p className="text-slate-400 mt-1">Here&apos;s your operations snapshot for today.</p>
            </div>
            <div className="hidden md:flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-green-400 text-sm font-medium">Systems Operational</span>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard title="Projects" value={stats.projects} icon={FolderKanban} color="blue" />
          <StatCard title="Active Wells" value={stats.activeWells} icon={Activity} color="green" />
          <StatCard title="Avg Oil Rate" value={`${stats.totalOil} bbl/d`} icon={Droplets} color="orange" />
          <StatCard title="Avg Gas Rate" value={`${stats.totalGas} Mscf/d`} icon={TrendingUp} color="cyan" />
          <StatCard title="Open Tasks" value={stats.pendingTasks} icon={CheckSquare} color="purple" />
          <StatCard title="Documents" value={stats.documents} icon={BookOpen} color="red" />
        </div>

        {/* Main content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Projects */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Recent Projects</CardTitle>
              <Link href="/projects" className="text-xs text-blue-400 hover:underline">View all →</Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 bg-slate-700/50 rounded-lg animate-pulse" />
                ))
              ) : recentProjects.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">No projects yet</p>
              ) : (
                recentProjects.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`}>
                    <div className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-700/30 transition-colors cursor-pointer">
                      <div>
                        <p className="text-white text-sm font-medium">{p.name}</p>
                        <p className="text-slate-400 text-xs">{p.field_name ?? 'Unassigned field'}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${getStatusBadgeClass(p.status)}`}>
                        {p.status}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Pending Tasks */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Pending Tasks</CardTitle>
              <Link href="/tasks" className="text-xs text-blue-400 hover:underline">View all →</Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 bg-slate-700/50 rounded-lg animate-pulse" />
                ))
              ) : recentTasks.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">No pending tasks</p>
              ) : (
                recentTasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-700/30 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <AlertTriangle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                        t.priority === 'critical' ? 'text-red-400' :
                        t.priority === 'high' ? 'text-orange-400' :
                        t.priority === 'medium' ? 'text-yellow-400' : 'text-slate-400'
                      }`} />
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{t.title}</p>
                        <p className="text-slate-400 text-xs">{t.due_date ? formatDate(t.due_date) : 'No due date'}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full border capitalize flex-shrink-0 ml-2 ${getStatusBadgeClass(t.priority)}`}>
                      {t.priority}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Module quick-access */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { href: '/production-dashboard', icon: BarChart3, color: 'from-blue-600/20 to-blue-800/10 border-blue-500/20', iconColor: 'text-blue-400', title: 'Production Intelligence', desc: 'Charts, decline curves, AI analysis' },
            { href: '/projects', icon: FolderKanban, color: 'from-green-600/20 to-green-800/10 border-green-500/20', iconColor: 'text-green-400', title: 'Field Development', desc: 'Projects, tasks, workflows' },
            { href: '/chat', icon: Zap, color: 'from-purple-600/20 to-purple-800/10 border-purple-500/20', iconColor: 'text-purple-400', title: 'AI Knowledge Assistant', desc: 'Chat, training, documents' },
          ].map((m) => (
            <Link key={m.href} href={m.href}>
              <div className={`rounded-xl border bg-gradient-to-br p-5 cursor-pointer hover:scale-[1.01] transition-transform ${m.color}`}>
                <m.icon className={`w-6 h-6 ${m.iconColor} mb-3`} />
                <h3 className="text-white font-semibold text-sm">{m.title}</h3>
                <p className="text-slate-400 text-xs mt-1">{m.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
