'use client'
import { Bell, Search, Moon, Sun, User } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useState } from 'react'

export function Topbar({ title }: { title: string }) {
  const { user } = useAuthStore()
  const [darkMode, setDarkMode] = useState(true)

  return (
    <header className="h-14 flex items-center justify-between px-6 border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-20">
      <h1 className="text-white font-semibold text-lg">{title}</h1>

      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="hidden md:flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-400 w-52">
          <Search className="w-4 h-4" />
          <span>Search…</span>
        </div>

        {/* Dark mode toggle */}
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <button className="relative w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-blue-500 rounded-full" />
        </button>

        {/* User avatar */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white text-xs font-bold">
            {user?.name?.charAt(0) ?? <User className="w-4 h-4" />}
          </div>
          <div className="hidden md:block">
            <p className="text-white text-xs font-medium leading-none">{user?.name ?? 'User'}</p>
            <p className="text-slate-400 text-xs capitalize">{user?.role ?? 'engineer'}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
