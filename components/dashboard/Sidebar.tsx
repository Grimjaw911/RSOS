'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, BarChart3, Upload, Brain, FolderKanban,
  CheckSquare, GitBranch, BookOpen, MessageSquare, GraduationCap,
  HelpCircle, Zap, ChevronLeft, ChevronRight, LogOut, Settings, Users
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const navItems = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard, section: 'main' },
  { label: 'Production', href: '/production-dashboard', icon: BarChart3, section: 'module1' },
  { label: 'Upload Data', href: '/upload-data', icon: Upload, section: 'module1' },
  { label: 'AI Analysis', href: '/ai-analysis', icon: Brain, section: 'module1' },
  { label: 'Projects', href: '/projects', icon: FolderKanban, section: 'module2' },
  { label: 'Tasks', href: '/tasks', icon: CheckSquare, section: 'module2' },
  { label: 'Workflow', href: '/workflow', icon: GitBranch, section: 'module2' },
  { label: 'Knowledge Base', href: '/knowledge-base', icon: BookOpen, section: 'module3' },
  { label: 'AI Assistant', href: '/chat', icon: MessageSquare, section: 'module3' },
  { label: 'Training', href: '/training', icon: GraduationCap, section: 'module3' },
  { label: 'Quizzes', href: '/quizzes', icon: HelpCircle, section: 'module3' },
]

const sectionLabels: Record<string, string> = {
  main: 'Main',
  module1: 'Production Intelligence',
  module2: 'Field Development',
  module3: 'Training & Knowledge',
}

export function Sidebar() {
  const pathname = usePathname()
  const { logout } = useAuthStore()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)

  const handleLogout = async () => {
    await supabase.auth.signOut()
    logout()
    router.push('/login')
  }

  const sections = ['main', 'module1', 'module2', 'module3']

  return (
    <aside
      className={cn(
        'relative flex flex-col h-screen bg-slate-900 border-r border-slate-700/50 transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-700/50">
        <div className="flex-shrink-0 w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center">
          <Zap className="w-4 h-4 text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-white font-bold text-sm leading-none">RSOS</p>
            <p className="text-slate-400 text-xs mt-0.5">Operations Suite</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {sections.map((section) => {
          const items = navItems.filter((i) => i.section === section)
          return (
            <div key={section}>
              {!collapsed && (
                <p className="px-2 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  {sectionLabels[section]}
                </p>
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon
                  const active = pathname === item.href || pathname.startsWith(item.href + '/')
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition-colors group',
                        active
                          ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      )}
                    >
                      <Icon className={cn('flex-shrink-0 w-4 h-4', active ? 'text-blue-400' : '')} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-2 border-t border-slate-700/50 space-y-1">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-2 py-2 rounded-lg text-sm text-slate-400 hover:bg-slate-800 hover:text-red-400 transition-colors"
        >
          <LogOut className="flex-shrink-0 w-4 h-4" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {/* Collapse Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 bg-slate-700 border border-slate-600 rounded-full flex items-center justify-center text-slate-400 hover:text-white transition-colors z-10"
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </aside>
  )
}
