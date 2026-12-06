import { useEffect, useState } from 'react'
import { engine } from '@/worker/client'

export default function App() {
  const [status, setStatus] = useState('starting engine…')
  useEffect(() => {
    engine.ping().then(setStatus, (e: unknown) => setStatus(`engine error: ${String(e)}`))
  }, [])
  return (
    <main className="placeholder">
      <h1>Percept</h1>
      <p>Every seat deserves the full story.</p>
      <small>{status}</small>
    </main>
  )
}
