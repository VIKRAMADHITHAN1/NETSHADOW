export function installRipple() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('.btn,.nav-item,.card')
    if (!t) return
    const r = t.getBoundingClientRect(), s = document.createElement('span')
    s.className = 'rip'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'
    t.appendChild(s); setTimeout(() => s.remove(), 520)
  })
}
