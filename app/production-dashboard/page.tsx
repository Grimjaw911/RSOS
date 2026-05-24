'use client'
import { useEffect, useState } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/dashboard/StatCard'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Sidebar } from '@/components/dashboard/Sidebar'
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts'
import { Droplets, Flame, TrendingDown, Activity, RefreshCw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { formatNumber, calcDeclineRate, movingAverage, linearForecast } from '@/lib/utils'
import type { ProductionData, Well } from '@/types'

export default function ProductionDashboardPage() {
  const [wells, setWells] = useState<Well[]>([])
  const [production, setProduction] = useState<ProductionData[]>([])
  const [selectedWell, setSelectedWell] = useState<string>('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [selectedWell])

  const loadData = async () => {
    setLoading(true)
    const supabase = createClient()

    const [{ data: wellData }, { data: prodData }] = await Promise.all([
      supabase.from('wells').select('*').order('name'),
      selectedWell === 'all'
        ? supabase.from('production_data').select('*, wells(name)').order('date', { ascending: true }).limit(300)
        : supabase.from('production_data').select('*, wells(name)').eq('well_id', selectedWell).order('date', { ascending: true }),
    ])

    setWells(wellData ?? [])
    const mapped = (prodData ?? []).map((d: any) => ({ ...d, well_name: d.wells?.name }))
    setProduction(mapped)
    setLoading(false)
  }

  const avgOil = production.length
    ? production.reduce((s, d) => s + (d.oil_rate || 0), 0) / production.length
    : 0

  const avgGas = production.length
    ? production.reduce((s, d) => s + (d.gas_rate || 0), 0) / production.length
    : 0

  const avgWC = production.length
    ? production.reduce((s, d) => s + (d.water_cut || 0), 0) / production.length
    : 0

  const declineRate = calcDeclineRate(production.map((d) => ({ date: d.date, oil_rate: d.oil_rate })))

  const chartData = production.map((d) => ({
    date: d.date.slice(0, 7),
    oil: d.oil_rate,
    gas: d.gas_rate,
    wc: d.water_cut,
  }))

  // Forecast overlay
  const forecastInput = production.map((d) => ({ date: d.date, value: d.oil_rate }))
  const forecast = linearForecast(forecastInput, 6)
  const forecastChartData = [
    ...chartData.slice(-12),
    ...forecast.map((f) => ({ date: f.date.slice(0, 7), oil: null, oilForecast: Math.round(f.value), gas: null, wc: null })),
  ]

  // Well comparison (last data point per well)
  const wellMap: Record<string, { well_id: string; well_name: string; oil: number; gas: number; wc: number }> = {}
  production.forEach((d) => {
    wellMap[d.well_id] = { well_id: d.well_id, well_name: d.well_name ?? d.well_id, oil: d.oil_rate, gas: d.gas_rate, wc: d.water_cut }
  })
  const wellComparison = Object.values(wellMap)

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Production Dashboard" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Select value={selectedWell} onValueChange={setSelectedWell}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="All Wells" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Wells</SelectItem>
                  {wells.map((w) => (
                    <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={loadData}>
              <RefreshCw className="w-4 h-4 mr-2" />Refresh
            </Button>
          </div>

          {/* KPI cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard title="Avg Oil Rate" value={`${formatNumber(avgOil)} bbl/d`} icon={Droplets} color="orange" />
            <StatCard title="Avg Gas Rate" value={`${formatNumber(avgGas)} Mscf/d`} icon={Flame} color="cyan" />
            <StatCard title="Avg Water Cut" value={`${avgWC.toFixed(1)}%`} icon={Activity} color="blue" />
            <StatCard
              title="Decline Rate"
              value={`${Math.abs(declineRate).toFixed(1)}%`}
              subtitle="cumulative"
              icon={TrendingDown}
              color={declineRate > 20 ? 'red' : 'green'}
            />
          </div>

          <Tabs defaultValue="production">
            <TabsList>
              <TabsTrigger value="production">Production Trends</TabsTrigger>
              <TabsTrigger value="wells">Well Comparison</TabsTrigger>
              <TabsTrigger value="forecast">Forecast</TabsTrigger>
            </TabsList>

            <TabsContent value="production">
              <Card>
                <CardHeader>
                  <CardTitle>Oil & Gas Production Over Time</CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="h-72 bg-slate-700/30 animate-pulse rounded-lg" />
                  ) : production.length === 0 ? (
                    <div className="h-72 flex items-center justify-center text-slate-500">
                      No production data. Upload data to get started.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="oilGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gasGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }} />
                        <Legend />
                        <Area type="monotone" dataKey="oil" stroke="#f97316" fill="url(#oilGrad)" strokeWidth={2} name="Oil (bbl/d)" />
                        <Area type="monotone" dataKey="gas" stroke="#06b6d4" fill="url(#gasGrad)" strokeWidth={2} name="Gas (Mscf/d)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="wells">
              <Card>
                <CardHeader>
                  <CardTitle>Well Performance Comparison</CardTitle>
                </CardHeader>
                <CardContent>
                  {wellComparison.length === 0 ? (
                    <div className="h-72 flex items-center justify-center text-slate-500">No well data available</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={wellComparison}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="well_name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }} />
                        <Legend />
                        <Bar dataKey="oil" fill="#f97316" radius={[4, 4, 0, 0]} name="Oil (bbl/d)" />
                        <Bar dataKey="gas" fill="#06b6d4" radius={[4, 4, 0, 0]} name="Gas (Mscf/d)" />
                        <Bar dataKey="wc" fill="#6366f1" radius={[4, 4, 0, 0]} name="Water Cut (%)" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="forecast">
              <Card>
                <CardHeader>
                  <CardTitle>Production Forecast (6-Month Linear Projection)</CardTitle>
                </CardHeader>
                <CardContent>
                  {forecastChartData.length === 0 ? (
                    <div className="h-72 flex items-center justify-center text-slate-500">No data to forecast</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={forecastChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }} />
                        <Legend />
                        <Line type="monotone" dataKey="oil" stroke="#f97316" strokeWidth={2} dot={false} name="Actual Oil (bbl/d)" />
                        <Line type="monotone" dataKey="oilForecast" stroke="#fbbf24" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Forecast Oil (bbl/d)" />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                  <p className="text-slate-500 text-xs mt-3">
                    * Linear regression forecast based on historical trend. Actual production may vary.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Water cut trend */}
          <Card>
            <CardHeader>
              <CardTitle>Water Cut Trend (%)</CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-slate-500">No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }} />
                    <Line type="monotone" dataKey="wc" stroke="#6366f1" strokeWidth={2} dot={false} name="Water Cut (%)" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
