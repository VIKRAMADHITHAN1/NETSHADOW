const SYM = { CRITICAL: '◆', HIGH: '▲', MEDIUM: '●', LOW: '▽' }
const COLOR = { CRITICAL: 'text-bad', HIGH: 'text-amber2', MEDIUM: 'text-info', LOW: 'text-ok' }
// Severity is shown with a symbol and text, never colour alone.
export default function SeverityBadge({ level }) {
  return <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${COLOR[level]}`}><span aria-hidden>{SYM[level]}</span>{level}</span>
}
