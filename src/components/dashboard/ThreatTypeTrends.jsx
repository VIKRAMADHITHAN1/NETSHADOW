import Badge from '../ui/Badge'
import Card from '../ui/Card'
function Spark({ points }) {
  const m = Math.max(...points)
  return <svg className="h-6 min-w-0 flex-1" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden><polyline fill="none" stroke="#D89A3D" strokeWidth="1.4" vectorEffect="non-scaling-stroke" points={points.map((v, i) => `${(i * 100) / (points.length - 1)},${21 - (v / m) * 17}`).join(' ')} /></svg>
}
export default function ThreatTypeTrends({ trends, demo }) {
  const total = trends.reduce((s, t) => s + t.points[t.points.length - 1], 0)
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold">Threat type trends</h2>{demo && <Badge>Demo data</Badge>}</div>
      {trends.map((t) => (
        <div key={t.name} className="flex items-center gap-2.5 border-b border-[#1e1f1c] py-2 last:border-0">
          <span className="w-[84px]">{t.name}</span><Spark points={t.points} /><b className="w-10 text-right">{Math.round((t.points[t.points.length - 1] / total) * 100)}%</b>
        </div>
      ))}
    </Card>
  )
}
