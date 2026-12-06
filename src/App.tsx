import { Studio } from '@/ui/Studio'
import { Companion } from '@/ui/slide/Companion'
import { TestPage } from '@/ui/import/TestPage'
import { Landing } from '@/ui/landing/Landing'
import { useHashRoute } from '@/ui/router'

export default function App() {
  const [page, arg, data] = useHashRoute()
  if (page === 'deck' && arg) return <Companion id={arg} data={data} />
  if (page === 'room') return <Studio />
  if (page === 'test') return <TestPage />
  return <Landing />
}
