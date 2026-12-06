import { Studio } from '@/ui/Studio'
import { Companion } from '@/ui/slide/Companion'
import { useHashRoute } from '@/ui/router'

export default function App() {
  const [page, arg] = useHashRoute()
  if (page === 'deck' && arg) return <Companion scenarioId={arg} />
  return <Studio />
}
