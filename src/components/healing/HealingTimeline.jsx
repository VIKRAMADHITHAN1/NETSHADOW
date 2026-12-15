export default function HealingTimeline({ steps }) {
  return (
    <ol className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6 xl:gap-0">
      {steps.map((s, i) => (
        <li key={s.title} className="relative pl-0 pt-8 xl:pr-2.5 before:absolute before:left-6 before:right-0 before:top-[11px] before:hidden before:h-px before:bg-[#3a3b37] xl:before:block xl:last:before:hidden">
          <span className="absolute left-0 top-0 grid h-[22px] w-[22px] place-items-center rounded-full bg-amber text-[11px] font-bold text-[#1a1207]" aria-hidden>{i === steps.length - 1 ? '✓' : i + 1}</span>
          <b className="block text-xs">{s.title}</b><span className="text-xs text-tx2">{s.detail}</span><div className="meta">{s.time}</div>
        </li>
      ))}
    </ol>
  )
}
