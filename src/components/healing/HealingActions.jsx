import { useState } from 'react'
import { isolate } from '../../api/selfHealing'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
// Every dangerous action goes through this confirmation. The backend validates and executes.
export default function HealingActions({ demo, device = 'WORKSTATION-24' }) {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState('')
  const confirm = async () => {
    setOpen(false)
    if (demo) return setMsg('Demo mode: no action was sent to the network.')
    try { await isolate(device); setMsg(`${device} isolation requested.`) } catch { setMsg('NetShadow could not reach the security backend. No action was taken.') }
  }
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>Isolate {device}</Button>
      <Modal open={open} title={`Isolate ${device}?`} onClose={() => setOpen(false)}>
        <p className="my-2 mb-4 text-tx2">The device loses network access until you restore it.</p>
        <div className="flex justify-end gap-2"><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" onClick={confirm}>Confirm isolation</Button></div>
      </Modal>
      <span role="status" className="sr-only">{msg}</span>
      {msg && <span className="meta">{msg}</span>}
    </>
  )
}
