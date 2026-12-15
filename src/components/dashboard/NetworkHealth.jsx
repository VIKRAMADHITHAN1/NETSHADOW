import Badge from '../ui/Badge'
import Tilt from '../ui/Tilt'

function Gauge({ value }) {
  const L = Math.PI * 80, a = (value / 100) * Math.PI, d = 'M20 100A80 80 0 0 1 180 100'
  const ticks = Array.from({ length: 21 }, (_, i) => {
    const t = (i / 20) * Math.PI, c = Math.cos(t), s = Math.sin(t)
    return (
      <line
        key={i}
        x1={100 - 61 * c}
        y1={100 - 61 * s}
        x2={100 - 65 * c}
        y2={100 - 65 * s}
        stroke="#3a3b37"
        strokeWidth={i % 5 === 0 ? '1.8' : '1'}
      />
    )
  })

  return (
    <div className="relative group w-full max-w-[260px]">
      <svg viewBox="0 0 200 112" className="w-full transition-transform duration-300 group-hover:scale-105" aria-hidden>
        <defs>
          <linearGradient id="gg" x1="0" x2="1">
            <stop offset="0" stopColor="#8a5d22" />
            <stop offset="70%" stopColor="#D89A3D" />
            <stop offset="100%" stopColor="#F2B24C" />
          </linearGradient>
          <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        {/* Track */}
        <path d={d} fill="none" stroke="#1f201d" strokeWidth="13" strokeLinecap="round" />
        {/* Filled Arc */}
        <path
          d={d}
          fill="none"
          stroke="url(#gg)"
          strokeWidth="13"
          strokeLinecap="round"
          strokeDasharray={L}
          strokeDashoffset={L * (1 - value / 100)}
          filter="url(#gaugeGlow)"
          className="transition-all duration-1000 ease-out"
        />
        {ticks}
        {/* Needle Marker Indicator */}
        <circle
          cx={100 - 80 * Math.cos(a)}
          cy={100 - 80 * Math.sin(a)}
          r="7"
          fill="#141514"
          stroke="#F2B24C"
          strokeWidth="3.5"
          className="transition-all duration-1000 ease-out shadow-[0_0_12px_#F2B24C]"
        />
        <circle
          cx={100 - 80 * Math.cos(a)}
          cy={100 - 80 * Math.sin(a)}
          r="2.5"
          fill="#F2B24C"
        />
      </svg>
    </div>
  )
}

export default function NetworkHealth({ health: h, devices, demo }) {
  const metrics = [
    { label: 'Devices', val: devices, color: 'text-tx', border: 'hover:border-line' },
    { label: 'Healthy', val: h.healthy, color: 'text-ok', border: 'hover:border-ok/50' },
    { label: 'Warning', val: h.warning, color: 'text-warn', border: 'hover:border-warn/50' },
    { label: 'Isolated', val: h.isolated, color: 'text-bad', border: 'hover:border-bad/50' },
  ]

  return (
    <Tilt
      max={6}
      depth={20}
      className="!bg-[radial-gradient(circle_at_12%_0,rgba(216,154,61,.18),transparent_55%),linear-gradient(180deg,#161715,#131413)]"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold text-tx">Network health</h2>
          <span className="h-2 w-2 rounded-full bg-ok animate-pulse" />
        </div>
        {demo && <Badge>Demo data</Badge>}
      </div>

      <div className="relative grid place-items-center py-1">
        <Gauge value={h.score} />
        <div className="absolute bottom-2 text-center pointer-events-none">
          <b className="block text-[32px] font-bold leading-none tracking-tight text-tx drop-shadow-md">
            {h.score}%
          </b>
          <span className="meta text-xs font-semibold text-ok tracking-wide">
            Mesh Operational
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`group rounded-xl border border-line bg-bg2/90 p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${m.border}`}
          >
            <span className="meta text-[11px] block transition-colors group-hover:text-tx2">
              {m.label}
            </span>
            <b className={`block text-lg font-bold ${m.color}`}>{m.val}</b>
          </div>
        ))}
      </div>
    </Tilt>
  )
}
