import { NextRequest, NextResponse } from 'next/server'
import { callGroqAI } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    const { data, wellId } = await req.json()

    if (!data || data.length === 0) {
      return NextResponse.json({
        summary: 'No production data available for analysis.',
        anomalies: [],
        recommendations: ['Upload production data to enable AI analysis.'],
        trend: 'stable',
        risk_level: 'low',
      })
    }

    // Compute summary stats
    const sorted = [...data].sort((a: any, b: any) => a.date.localeCompare(b.date))
    const n = sorted.length
    const avgOil = sorted.reduce((s: number, d: any) => s + (d.oil_rate || 0), 0) / n
    const avgGas = sorted.reduce((s: number, d: any) => s + (d.gas_rate || 0), 0) / n
    const avgWC = sorted.reduce((s: number, d: any) => s + (d.water_cut || 0), 0) / n
    const firstOil = sorted[0]?.oil_rate || 0
    const lastOil = sorted[n - 1]?.oil_rate || 0
    const declineRate = firstOil > 0 ? ((firstOil - lastOil) / firstOil * 100).toFixed(1) : '0'

    // Check for anomalies
    const wcValues = sorted.map((d: any) => d.water_cut || 0)
    const recentWC = wcValues.slice(-3).reduce((a: number, b: number) => a + b, 0) / 3
    const earlyWC = wcValues.slice(0, 3).reduce((a: number, b: number) => a + b, 0) / 3
    const wcRise = recentWC - earlyWC

    const dataContext = `
Production Data Summary:
- Wells analyzed: ${wellId === 'all' ? 'All wells' : wellId}
- Data points: ${n} months
- Date range: ${sorted[0]?.date} to ${sorted[n-1]?.date}
- Average oil rate: ${avgOil.toFixed(0)} bbl/d
- Average gas rate: ${avgGas.toFixed(0)} Mscf/d
- Average water cut: ${avgWC.toFixed(1)}%
- Cumulative decline rate: ${declineRate}%
- Recent 3-month avg oil: ${sorted.slice(-3).reduce((s: number, d: any) => s + (d.oil_rate || 0), 0) / 3 | 0} bbl/d
- Early 3-month avg oil: ${sorted.slice(0, 3).reduce((s: number, d: any) => s + (d.oil_rate || 0), 0) / 3 | 0} bbl/d
- Water cut increase: ${wcRise.toFixed(1)}%

Raw data (last 10 points):
${JSON.stringify(sorted.slice(-10), null, 2)}
`

    const prompt = `Analyze this petroleum production dataset and return a JSON object with this exact structure:
{
  "summary": "2-3 sentence technical summary of production performance",
  "anomalies": ["anomaly 1", "anomaly 2"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"],
  "trend": "increasing|decreasing|stable",
  "risk_level": "low|medium|high"
}

Rules:
- summary must be technically precise with actual numbers
- anomalies: list specific observations that deviate from normal (water breakthrough, sudden drops, etc)
- recommendations: actionable engineering interventions ordered by priority
- trend: based on oil rate trajectory
- risk_level: based on decline rate and anomalies

Return ONLY the JSON object, no markdown.`

    const response = await callGroqAI(prompt, undefined, dataContext)

    // Parse the JSON response
    let result
    try {
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      result = JSON.parse(jsonMatch?.[0] ?? response)
    } catch {
      result = {
        summary: response,
        anomalies: wcRise > 10 ? ['Significant water cut increase detected — potential water breakthrough'] : [],
        recommendations: ['Review production logs', 'Conduct well test', 'Evaluate workover requirements'],
        trend: lastOil < firstOil * 0.9 ? 'decreasing' : lastOil > firstOil * 1.1 ? 'increasing' : 'stable',
        risk_level: parseFloat(declineRate) > 20 ? 'high' : parseFloat(declineRate) > 10 ? 'medium' : 'low',
      }
    }

    return NextResponse.json(result)
  } catch (err: any) {
    console.error('[analyze-production]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
