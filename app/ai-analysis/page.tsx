'use client'
import { useState, useEffect } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Brain, Loader2, AlertTriangle, TrendingDown, ChevronRight, RefreshCw, FileText } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'

interface AIAnalysisResult {
  summary: string
  anomalies: string[]
  recommendations: string[]
  trend: string
  risk_level: string
}

export default function AIAnalysisPage() {
  const [wells, setWells] = useState<{ id: string; name: string }[]>([])
  const [selectedWell, setSelectedWell] = useState('all')
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null)
  const [report, setReport] = useState('')
  const [loading, setLoading] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadWells = async () => {
      const supabase = createClient()
      const { data } = await supabase.from('wells').select('id, name').order('name')
      setWells(data ?? [])
    }
    loadWells()
  }, [])

  const runAnalysis = async () => {
    setLoading(true)
    setError('')
    setAnalysis(null)

    try {
      const supabase = createClient()
      let query = supabase
        .from('production_data')
        .select('date, oil_rate, gas_rate, water_cut, well_id, wells(name)')
        .order('date', { ascending: false })
        .limit(60)

      if (selectedWell !== 'all') {
        query = query.eq('well_id', selectedWell)
      }

      const { data: prodData } = await query

      const res = await fetch('/api/analyze-production', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: prodData ?? [], wellId: selectedWell }),
      })

      if (!res.ok) throw new Error(await res.text())
      const result = await res.json()
      setAnalysis(result)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const generateReport = async () => {
    if (!analysis) return
    setReportLoading(true)
    setReport('')

    try {
      const supabase = createClient()
      const { data: projects } = await supabase.from('projects').select('*').limit(3)
      const res = await fetch('/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis, projects, type: 'production_performance' }),
      })
      if (!res.ok) throw new Error(await res.text())
      const result = await res.json()
      setReport(result.report)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setReportLoading(false)
    }
  }

  const riskColors = {
    low: 'text-green-400 bg-green-500/10 border-green-500/30',
    medium: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    high: 'text-red-400 bg-red-500/10 border-red-500/30',
  }

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="AI Production Analysis" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Analysis trigger */}
          <Card>
            <CardHeader>
              <CardTitle>AI Engineering Analyst</CardTitle>
              <CardDescription>
                Let RSOS-AI analyse your production data and generate engineering insights
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Select value={selectedWell} onValueChange={setSelectedWell}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder="Select well" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Wells</SelectItem>
                    {wells.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                <Button onClick={runAnalysis} disabled={loading}>
                  {loading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Analysing…</>
                  ) : (
                    <><Brain className="w-4 h-4" /> Run AI Analysis</>
                  )}
                </Button>
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Results */}
          {analysis && (
            <div className="space-y-4">
              {/* Summary */}
              <Card className="border-blue-500/20 bg-blue-500/5">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Brain className="w-4 h-4 text-blue-400" />
                      Engineering Summary
                    </CardTitle>
                    <div className={`text-xs px-3 py-1 rounded-full border font-medium capitalize ${riskColors[analysis.risk_level as keyof typeof riskColors] ?? riskColors.medium}`}>
                      {analysis.risk_level} risk
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-300 leading-relaxed">{analysis.summary}</p>
                  <div className="flex items-center gap-2 mt-3">
                    <TrendingDown className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-400 text-sm">Trend: <span className="text-white capitalize">{analysis.trend}</span></span>
                  </div>
                </CardContent>
              </Card>

              {/* Anomalies */}
              {analysis.anomalies.length > 0 && (
                <Card className="border-orange-500/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <AlertTriangle className="w-4 h-4 text-orange-400" />
                      Detected Anomalies
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {analysis.anomalies.map((a, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                          <span className="text-orange-400 mt-0.5">⚠</span>
                          {a}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Recommendations */}
              {analysis.recommendations.length > 0 && (
                <Card className="border-green-500/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ChevronRight className="w-4 h-4 text-green-400" />
                      Engineering Recommendations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="space-y-2">
                      {analysis.recommendations.map((r, i) => (
                        <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                          <span className="flex-shrink-0 w-5 h-5 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center text-xs font-bold">
                            {i + 1}
                          </span>
                          {r}
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              )}

              {/* Generate report */}
              <div className="flex justify-end">
                <Button variant="outline" onClick={generateReport} disabled={reportLoading}>
                  {reportLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
                  ) : (
                    <><FileText className="w-4 h-4" /> Generate Formal Report</>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Generated report */}
          {report && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="w-4 h-4 text-blue-400" />
                  Production Performance Report
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose-dark bg-slate-900/50 rounded-lg p-5 whitespace-pre-wrap text-sm leading-relaxed">
                  {report}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => {
                    const blob = new Blob([report], { type: 'text/plain' })
                    const a = document.createElement('a')
                    a.href = URL.createObjectURL(blob)
                    a.download = 'RSOS_Production_Report.txt'
                    a.click()
                  }}
                >
                  Download Report
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
