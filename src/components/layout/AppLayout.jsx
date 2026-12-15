import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Skeleton from '../ui/Skeleton'
import MouseSpotlight from '../ui/MouseSpotlight'
import Header from './Header'
import Sidebar from './Sidebar'

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const [demo, setDemo] = useState(true)
  const [connectionStatus, setConnectionStatus] = useState('LIVE')
  const { pathname } = useLocation()

  return (
    <div className="relative flex min-h-full gap-4 p-2.5 lg:p-4">
      <MouseSpotlight />
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <main className="min-w-0 flex-1">
        <Header demo={demo} onMenu={() => setOpen(true)} connectionStatus={connectionStatus} />
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Suspense fallback={<Skeleton className="h-64" />}>
              <Outlet context={{ setDemo, setConnectionStatus }} />
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
