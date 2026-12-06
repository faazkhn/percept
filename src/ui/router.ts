import { useEffect, useState } from 'react'

/** Tiny hash router: '#/room', '#/deck/<id>', '#/' … (static hosting friendly). */
export function useHashRoute(): string[] {
  const parse = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [parts, setParts] = useState(parse)
  useEffect(() => {
    const on = () => setParts(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return parts
}

export const go = (path: string) => {
  location.hash = path
}

export const deckUrl = (id: string) => `${location.origin}${location.pathname}#/deck/${id}`
