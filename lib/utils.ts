import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MMM d, yyyy')
}

export function formatDatetime(date: string | Date) {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MMM d, yyyy HH:mm')
}

export function formatNumber(n: number, decimals = 1) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(decimals)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(decimals)}K`
  return n.toFixed(decimals)
}

export function formatRate(value: number, unit = 'bbl/d') {
  return `${formatNumber(value)} ${unit}`
}

export function calcDeclineRate(data: { date: string; oil_rate: number }[]) {
  if (data.length < 2) return 0
  const sorted = [...data].sort((a, b) => a.date.localeCompare(b.date))
  const first = sorted[0].oil_rate
  const last = sorted[sorted.length - 1].oil_rate
  if (first === 0) return 0
  return ((first - last) / first) * 100
}

export function movingAverage(data: number[], window = 3) {
  return data.map((_, i) => {
    const start = Math.max(0, i - Math.floor(window / 2))
    const end = Math.min(data.length, start + window)
    const slice = data.slice(start, end)
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}

export function linearForecast(
  data: { date: string; value: number }[],
  periods = 12
) {
  const n = data.length
  if (n < 2) return []

  const xMean = (n - 1) / 2
  const yMean = data.reduce((s, d) => s + d.value, 0) / n

  let num = 0
  let den = 0
  data.forEach((d, i) => {
    num += (i - xMean) * (d.value - yMean)
    den += (i - xMean) ** 2
  })

  const slope = den !== 0 ? num / den : 0
  const intercept = yMean - slope * xMean

  const lastDate = new Date(data[n - 1].date)
  return Array.from({ length: periods }, (_, i) => {
    const date = new Date(lastDate)
    date.setMonth(date.getMonth() + i + 1)
    return {
      date: format(date, 'yyyy-MM-dd'),
      value: Math.max(0, intercept + slope * (n + i)),
      forecast: true,
    }
  })
}

export function getStatusColor(status: string) {
  const map: Record<string, string> = {
    active: 'text-green-400',
    production: 'text-green-400',
    completed: 'text-blue-400',
    planning: 'text-yellow-400',
    drilling: 'text-orange-400',
    suspended: 'text-red-400',
    abandoned: 'text-gray-400',
    inactive: 'text-gray-400',
    done: 'text-green-400',
    in_progress: 'text-blue-400',
    todo: 'text-yellow-400',
    review: 'text-purple-400',
  }
  return map[status] ?? 'text-gray-400'
}

export function getStatusBadgeClass(status: string) {
  const map: Record<string, string> = {
    active: 'bg-green-500/20 text-green-400 border-green-500/30',
    production: 'bg-green-500/20 text-green-400 border-green-500/30',
    completed: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    planning: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    drilling: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    suspended: 'bg-red-500/20 text-red-400 border-red-500/30',
    abandoned: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    inactive: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    done: 'bg-green-500/20 text-green-400 border-green-500/30',
    in_progress: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    todo: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    review: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    critical: 'bg-red-500/20 text-red-400 border-red-500/30',
    high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    low: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  }
  return map[status] ?? 'bg-gray-500/20 text-gray-400 border-gray-500/30'
}

export function truncate(text: string, max = 100) {
  return text.length > max ? text.slice(0, max) + '…' : text
}
