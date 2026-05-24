'use client'
import { useState, useRef } from 'react'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, Table, X } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import Papa from 'papaparse'

interface ParsedRow {
  date: string
  oil_rate: number
  gas_rate: number
  water_cut: number
  [key: string]: string | number
}

const REQUIRED_COLS = ['date', 'oil_rate', 'gas_rate', 'water_cut']

export default function UploadDataPage() {
  const [wells, setWells] = useState<{ id: string; name: string }[]>([])
  const [selectedWell, setSelectedWell] = useState('')
  const [newWellName, setNewWellName] = useState('')
  const [parsedData, setParsedData] = useState<ParsedRow[]>([])
  const [columns, setColumns] = useState<string[]>([])
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [wellsLoaded, setWellsLoaded] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const loadWells = async () => {
    if (wellsLoaded) return
    const supabase = createClient()
    const { data } = await supabase.from('wells').select('id, name').order('name')
    setWells(data ?? [])
    setWellsLoaded(true)
  }

  const handleFile = (file: File) => {
    setError('')
    setSuccess(false)
    setParsedData([])
    setFileName(file.name)

    if (!file.name.endsWith('.csv')) {
      setError('Only CSV files are supported. Please export your Excel data as CSV.')
      return
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const cols = results.meta.fields ?? []
        setColumns(cols)

        const missing = REQUIRED_COLS.filter((c) => !cols.includes(c))
        if (missing.length) {
          setError(`Missing required columns: ${missing.join(', ')}. Found: ${cols.join(', ')}`)
          return
        }

        const rows: ParsedRow[] = (results.data as Record<string, string>[]).map((row) => ({
          date: row.date,
          oil_rate: parseFloat(row.oil_rate) || 0,
          gas_rate: parseFloat(row.gas_rate) || 0,
          water_cut: parseFloat(row.water_cut) || 0,
        }))

        if (rows.length === 0) {
          setError('No data rows found in file.')
          return
        }

        setParsedData(rows)
      },
      error: (err) => setError(err.message),
    })
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const handleUpload = async () => {
    if (!selectedWell && !newWellName) {
      setError('Please select a well or enter a new well name.')
      return
    }
    if (parsedData.length === 0) {
      setError('No data to upload.')
      return
    }

    setUploading(true)
    setError('')

    try {
      const supabase = createClient()
      let wellId = selectedWell

      if (newWellName && !selectedWell) {
        const { data: newWell, error: wellErr } = await supabase
          .from('wells')
          .insert({ name: newWellName, field_id: 'default', status: 'active' })
          .select()
          .single()
        if (wellErr) throw new Error(wellErr.message)
        wellId = newWell.id
      }

      const records = parsedData.map((row) => ({
        well_id: wellId,
        date: row.date,
        oil_rate: row.oil_rate,
        gas_rate: row.gas_rate,
        water_cut: row.water_cut,
      }))

      const CHUNK = 500
      for (let i = 0; i < records.length; i += CHUNK) {
        const { error: insertErr } = await supabase.from('production_data').insert(records.slice(i, i + CHUNK))
        if (insertErr) throw new Error(insertErr.message)
      }

      setSuccess(true)
      setParsedData([])
      setFileName('')
      setNewWellName('')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Upload Production Data" />
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Template info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">CSV Format Requirements</CardTitle>
              <CardDescription>Your CSV must include these exact column headers</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 mb-4">
                {REQUIRED_COLS.map((c) => (
                  <span key={c} className="bg-blue-500/20 text-blue-300 border border-blue-500/30 px-3 py-1 rounded-lg text-xs font-mono">
                    {c}
                  </span>
                ))}
              </div>
              <div className="bg-slate-700/30 rounded-lg p-3 font-mono text-xs text-slate-300 overflow-x-auto">
                <p className="text-slate-400">date,oil_rate,gas_rate,water_cut</p>
                <p>2024-01-01,1250.5,3200,12.3</p>
                <p>2024-02-01,1180.0,3050,14.1</p>
                <p>2024-03-01,1110.3,2890,16.8</p>
              </div>
              <p className="text-slate-500 text-xs mt-2">
                date format: YYYY-MM-DD · oil_rate & gas_rate in bbl/d and Mscf/d · water_cut in %
              </p>
            </CardContent>
          </Card>

          {/* File upload */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Upload CSV File</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                className="border-2 border-dashed border-slate-600 rounded-xl p-10 text-center cursor-pointer hover:border-blue-500/50 hover:bg-blue-500/5 transition-colors"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileRef.current?.click()}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
                />
                {fileName ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-8 h-8 text-blue-400" />
                    <p className="text-white font-medium">{fileName}</p>
                    <p className="text-slate-400 text-sm">{parsedData.length} rows parsed</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="w-8 h-8 text-slate-500" />
                    <p className="text-slate-300 font-medium">Drop CSV here or click to browse</p>
                    <p className="text-slate-500 text-sm">Supports .csv files only</p>
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-lg p-3 text-green-400 text-sm">
                  <CheckCircle className="w-4 h-4" />
                  <span>Data uploaded successfully!</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Well assignment */}
          {parsedData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Assign to Well</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Select Existing Well</Label>
                    <Select value={selectedWell} onValueChange={(v) => { setSelectedWell(v); setNewWellName('') }} onOpenChange={loadWells}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose well…" />
                      </SelectTrigger>
                      <SelectContent>
                        {wells.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Or Create New Well</Label>
                    <Input
                      placeholder="e.g. Well-A1, RSS-04"
                      value={newWellName}
                      onChange={(e) => { setNewWellName(e.target.value); setSelectedWell('') }}
                    />
                  </div>
                </div>

                {/* Preview */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Table className="w-4 h-4 text-slate-400" />
                    <p className="text-slate-300 text-sm font-medium">Preview (first 5 rows)</p>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-700">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-700 bg-slate-800/50">
                          {REQUIRED_COLS.map((c) => (
                            <th key={c} className="text-left px-3 py-2 text-slate-400 text-xs font-medium">{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.slice(0, 5).map((row, i) => (
                          <tr key={i} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                            <td className="px-3 py-2 text-slate-300">{row.date}</td>
                            <td className="px-3 py-2 text-orange-300">{row.oil_rate}</td>
                            <td className="px-3 py-2 text-cyan-300">{row.gas_rate}</td>
                            <td className="px-3 py-2 text-blue-300">{row.water_cut}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedData.length > 5 && (
                    <p className="text-slate-500 text-xs mt-1">… and {parsedData.length - 5} more rows</p>
                  )}
                </div>

                <Button onClick={handleUpload} disabled={uploading} className="w-full md:w-auto">
                  {uploading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Uploading {parsedData.length} records…</>
                  ) : (
                    <><Upload className="w-4 h-4" /> Upload {parsedData.length} Records</>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
