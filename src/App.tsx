import { lazy, Suspense } from 'react'
import { Landing } from '@/ui/landing/Landing'
import { useHashRoute } from '@/ui/router'

// Heavy pages load on demand: three.js for the room, pdf.js + jsPDF for decks.
const Studio = lazy(() => import('@/ui/Studio').then((m) => ({ default: m.Studio })))
const TestPage = lazy(() => import('@/ui/import/TestPage').then((m) => ({ default: m.TestPage })))
const Companion = lazy(() => import('@/ui/slide/Companion').then((m) => ({ default: m.Companion })))

function Loading() {
  return (
    <div className="page-loading" role="status">
      Loading…
    </div>
  )
}

export default function App() {
  const [page, arg, data] = useHashRoute()
  return (
    <Suspense fallback={<Loading />}>
      {page === 'deck' && arg ? <Companion id={arg} data={data} /> : page === 'room' ? <Studio /> : page === 'test' ? <TestPage /> : <Landing />}
    </Suspense>
  )
}
