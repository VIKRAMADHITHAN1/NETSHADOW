import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { threatSeries } from '../../data/mock'
import Badge from '../ui/Badge'
import Card from '../ui/Card'
const RANGES = ['1H', '6H', '24H', '7D']
export default function ThreatTrend({ demo }) {
  const [range, setRange] = useState('24H')
  const data = useMemo(() => threatSeries(range), [range]) // Stage 8: replace with API data
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Threat activity</h2>
        <div className="inline-flex overflow-hidden rounded-lg border border-line" role="group" aria-label="Time range">
          {RANGES.map((r) => <button key={r} onClick={() => setRange(r)} aria-pressed={r === range} className={`px-2.5 py-1 text-xs ${r === range ? 'bg-hover text-amber2' : 'text-tx2'}`}>{r}</button>)}
        </div>
      </div>
      <div className="mb-1.5 flex gap-3.5 text-xs text-tx2">
        {[['Normal', '#6F706A'], ['Suspicious', '#F2B24C'], ['Critical', '#C9645F']].map(([n, c]) => <span key={n}><i className="mr-1.5 inline-block h-[3px] w-2.5 rounded align-middle" style={{ background: c }} />{n}</span>)}
        {demo && <Badge className="ml-auto">Demo data</Badge>}
      </div>
      <div className="h-[220px]" role="img" aria-label={`Threat events over time, ${range}`}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 6, right: 4, left: -22, bottom: 0 }}>
            <defs><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#D89A3D" stopOpacity=".3" /><stop offset="1" stopColor="#D89A3D" stopOpacity="0" /></linearGradient></defs>
            <CartesianGrid stroke="#292A27" strokeWidth={0.6} vertical={false} />
            <XAxis dataKey="t" tick={false} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#6F706A', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ background: '#141514', border: '1px solid #292A27', borderRadius: 8, fontSize: 12 }} labelFormatter={() => ''} />
            <Line dataKey="normal" stroke="#6F706A" strokeWidth={1.4} dot={false} isAnimationActive={false} />
            <Area dataKey="suspicious" stroke="#F2B24C" strokeWidth={2} fill="url(#ag)" isAnimationActive={false} style={{ filter: 'drop-shadow(0 0 3px rgba(242,178,76,.55))' }} />
            <Line dataKey="critical" stroke="#C9645F" strokeWidth={1.4} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
