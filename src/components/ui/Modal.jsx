import { useEffect } from 'react'
export default function Modal({ open, title, children, onClose }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className="w-full max-w-md rounded-xl border border-[#3a3b37] bg-panel p-5" onClick={(e) => e.stopPropagation()}>
        <h2 id="modal-title" className="text-[15px] font-semibold">{title}</h2>{children}
      </div>
    </div>
  )
}
