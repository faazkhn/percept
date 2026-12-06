// Companion links for imported decks: the compiled layout (text only) deflated into the URL hash.
// No server involved; images are left out to keep the link usable.
import type { Layout } from '@/engine'

export interface SharedDeck {
  name: string
  slides: { slideId: string; title: string; layout: Layout }[]
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([data as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encodeDeck(deck: SharedDeck): Promise<string> {
  const stripped: SharedDeck = {
    ...deck,
    slides: deck.slides.map((s) => ({ ...s, layout: { ...s.layout, frames: s.layout.frames.map((f) => f.map(({ imageSrc: _drop, ...e }) => e)) } })),
  }
  const bytes = new TextEncoder().encode(JSON.stringify(stripped))
  return b64url(await pipe(bytes, new CompressionStream('deflate-raw')))
}

export async function decodeDeck(s: string): Promise<SharedDeck> {
  const bytes = await pipe(fromB64url(s), new DecompressionStream('deflate-raw'))
  return JSON.parse(new TextDecoder().decode(bytes)) as SharedDeck
}
