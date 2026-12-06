import { OrbitControls, TransformControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sunDirection, type Room, type SlideElement, type Theme } from '@/engine'
import { edits, useShownIdc, useStore } from '@/state/store'
import { idcColor } from '../colors'
import { drawSlide } from '../slide/canvasSlide'

export type CameraPreset = 'overview' | 'lecturer' | 'seat'

function ScreenMesh({ room, frame, theme, slideId }: { room: Room; frame: SlideElement[]; theme: Theme; slideId: string }) {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1600
    c.height = 900
    return c
  }, [])
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [canvas])
  const [assetTick, setAssetTick] = useState(0)
  const prev = useRef<{ frame: SlideElement[]; theme: Theme } | null>(null)
  useEffect(() => {
    // Animate the re-layout: element boxes and sizes glide from the previous frame.
    const from = prev.current
    prev.current = { frame, theme }
    const draw = (f: SlideElement[], th: Theme) => {
      drawSlide(canvas, f, th, slideId, () => setAssetTick((n) => n + 1))
      texture.needsUpdate = true
    }
    if (!from || from.frame === frame) return draw(frame, theme)
    const old = new Map(from.frame.map((e) => [e.id, e]))
    const t0 = performance.now()
    let raf = 0
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / 700)
      const k = 1 - Math.pow(1 - t, 3)
      const lerp = (a: number, b: number) => a + (b - a) * k
      const mid = frame.map((e) => {
        const o = old.get(e.id)
        if (!o) return e
        return {
          ...e,
          fontFrac: lerp(o.fontFrac, e.fontFrac),
          box: { x: lerp(o.box.x, e.box.x), y: lerp(o.box.y, e.box.y), w: lerp(o.box.w, e.box.w), h: lerp(o.box.h, e.box.h) },
        }
      })
      draw(mid, t < 0.5 ? from.theme : theme)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvas, texture, frame, theme, slideId])
  useEffect(() => {
    if (prev.current) drawSlide(canvas, prev.current.frame, prev.current.theme, slideId, () => undefined)
    texture.needsUpdate = true
  }, [assetTick, canvas, texture, slideId])
  const s = room.screen
  return (
    <group position={[s.center.x, s.center.y, s.center.z + 0.02]}>
      <mesh position={[0, 0, -0.03]}>
        <planeGeometry args={[s.widthM + 0.16, s.heightM + 0.16]} />
        <meshBasicMaterial color="#05070a" />
      </mesh>
      <mesh>
        <planeGeometry args={[s.widthM, s.heightM]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

const tmp = new THREE.Object3D()
const tmpColor = new THREE.Color()

function Seats({ room, idc, selected, onSelect }: { room: Room; idc: number[] | null; selected: number | null; onSelect: (i: number) => void }) {
  const chairs = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const bodies = useRef<THREE.InstancedMesh>(null)
  const n = room.seats.length
  useLayoutEffect(() => {
    const c = chairs.current
    const h = heads.current
    const b = bodies.current
    if (!c || !h || !b) return
    room.seats.forEach((s, i) => {
      const floorY = s.eye.y - 1.2
      tmp.position.set(s.eye.x, floorY + 0.45, s.eye.z + 0.1)
      tmp.scale.set(1, 1, 1)
      tmp.updateMatrix()
      c.setMatrixAt(i, tmp.matrix)
      tmp.position.set(s.eye.x, s.eye.y + 0.05, s.eye.z)
      tmp.updateMatrix()
      h.setMatrixAt(i, tmp.matrix)
      tmp.position.set(s.eye.x, s.eye.y - 0.4, s.eye.z + 0.08)
      tmp.updateMatrix()
      b.setMatrixAt(i, tmp.matrix)
    })
    c.instanceMatrix.needsUpdate = true
    h.instanceMatrix.needsUpdate = true
    b.instanceMatrix.needsUpdate = true
  }, [room.seats])
  useLayoutEffect(() => {
    const c = chairs.current
    if (!c) return
    for (let i = 0; i < n; i++) {
      c.setColorAt(i, tmpColor.set(idc ? idcColor(idc[i] ?? 0) : '#3a3f47'))
    }
    if (c.instanceColor) c.instanceColor.needsUpdate = true
  }, [idc, n])
  const sel = selected != null ? room.seats[selected] : null
  return (
    <group>
      <instancedMesh
        ref={chairs}
        args={[undefined, undefined, n]}
        key={`c${n}`}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.instanceId != null) onSelect(e.instanceId)
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <boxGeometry args={[0.5, 0.09, 0.5]} />
        <meshStandardMaterial roughness={0.55} />
      </instancedMesh>
      <instancedMesh ref={bodies} args={[undefined, undefined, n]} key={`b${n}`} raycast={() => null}>
        <capsuleGeometry args={[0.15, 0.38, 4, 10]} />
        <meshStandardMaterial color="#3d434c" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, n]} key={`h${n}`} raycast={() => null}>
        <sphereGeometry args={[0.085, 14, 12]} />
        <meshStandardMaterial color="#59606b" roughness={0.9} />
      </instancedMesh>
      {sel && (
        <mesh position={[sel.eye.x, sel.eye.y + 0.35, sel.eye.z]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.03, 8, 32]} />
          <meshBasicMaterial color="#5eead4" />
        </mesh>
      )}
    </group>
  )
}

function Occluders({ room }: { room: Room }) {
  const selectedId = useStore((s) => s.selectedOccluder)
  const select = useStore((s) => s.selectOccluder)
  const editRoom = useStore((s) => s.editRoom)
  const objects = useRef(new Map<string, THREE.Object3D>())
  const [target, setTarget] = useState<THREE.Object3D | null>(null)
  const last = useRef(0)
  useEffect(() => setTarget(selectedId ? objects.current.get(selectedId) ?? null : null), [selectedId, room.occluders])
  const commit = (final: boolean) => {
    if (!target || !selectedId) return
    const now = performance.now()
    if (!final && now - last.current < 60) return
    last.current = now
    const x = Math.max(-room.widthM / 2 + 0.3, Math.min(room.widthM / 2 - 0.3, target.position.x))
    const z = Math.max(0.4, Math.min(room.depthM - 0.3, target.position.z))
    editRoom((r) => edits.moveOccluder(r, selectedId, x, z))
  }
  return (
    <>
      {room.occluders.map((o) => {
        const w = o.max.x - o.min.x
        const h = o.max.y - o.min.y
        const d = o.max.z - o.min.z
        const isSel = o.id === selectedId
        return (
          <group
            key={o.id}
            ref={(g) => {
              if (g) objects.current.set(o.id, g)
            }}
            position={[(o.min.x + o.max.x) / 2, 0, (o.min.z + o.max.z) / 2]}
            onClick={(e) => {
              e.stopPropagation()
              select(o.id)
            }}
          >
            <mesh position={[0, h / 2 + o.min.y, 0]}>
              {o.kind === 'person' ? <capsuleGeometry args={[w / 2.4, h - w / 1.2, 4, 12]} /> : <boxGeometry args={[w, h, d]} />}
              <meshStandardMaterial color={isSel ? '#5eead4' : o.kind === 'person' ? '#c8a27a' : '#6b717a'} roughness={0.7} />
            </mesh>
          </group>
        )
      })}
      {target && (
        <TransformControls object={target} mode="translate" showY={false} size={0.8} onObjectChange={() => commit(false)} onMouseUp={() => commit(true)} />
      )}
    </>
  )
}

function Environment({ room }: { room: Room }) {
  const sun = sunDirection(room)
  const noise = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    noise.current?.children.forEach((c, i) => {
      const s = 1 + 0.18 * Math.sin(clock.elapsedTime * 3 + i)
      c.scale.setScalar(s)
    })
  })
  return (
    <group>
      {room.windows.map((w) => {
        const x = w.wall === 'right' ? room.widthM / 2 : -room.widthM / 2
        const zc = (w.zMinM + w.zMaxM) / 2
        const yc = (w.yMinM + w.yMaxM) / 2
        const ww = w.zMaxM - w.zMinM
        const wh = w.yMaxM - w.yMinM
        return (
          <group key={w.id}>
            <mesh position={[x, yc, zc]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[ww, wh]} />
              <meshBasicMaterial color={w.blindsDown ? '#2b3038' : '#9fd3ff'} transparent opacity={w.blindsDown ? 0.9 : 0.35} side={THREE.DoubleSide} />
            </mesh>
            {sun && !w.blindsDown && sun.z < 0 && (
              <arrowHelper
                args={[
                  new THREE.Vector3(sun.x, sun.y, sun.z).normalize(),
                  new THREE.Vector3(x - sun.x * 3, yc - sun.y * 3, zc - sun.z * 3),
                  3,
                  0xffc24b,
                  0.5,
                  0.3,
                ]}
              />
            )}
          </group>
        )
      })}
      <group ref={noise}>
        {room.noise
          .filter((n) => n.on)
          .map((n) => (
            <mesh key={n.id} position={[n.position.x, n.position.y, n.position.z]}>
              <sphereGeometry args={[0.1 + Math.max(0, n.levelDbAt1m - 50) / 120, 20, 16]} />
              <meshBasicMaterial color="#ff8a5b" transparent opacity={0.55} />
            </mesh>
          ))}
      </group>
      <mesh position={[room.talker.position.x, 0.9, room.talker.position.z]}>
        <capsuleGeometry args={[0.2, 1.1, 4, 12]} />
        <meshStandardMaterial color={room.talker.micOn ? '#5eead4' : '#8b93a0'} />
      </mesh>
    </group>
  )
}

function Shell({ room }: { room: Room }) {
  const edges = useMemo(() => {
    const g = new THREE.BoxGeometry(room.widthM, room.heightM, room.depthM)
    return new THREE.EdgesGeometry(g)
  }, [room.widthM, room.heightM, room.depthM])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, room.depthM / 2]} onClick={() => useStore.getState().selectOccluder(null)}>
        <planeGeometry args={[room.widthM, room.depthM]} />
        <meshStandardMaterial color="#14171c" roughness={1} />
      </mesh>
      <mesh position={[0, room.heightM / 2, -0.01]}>
        <planeGeometry args={[room.widthM, room.heightM]} />
        <meshStandardMaterial color="#1a1e24" roughness={1} />
      </mesh>
      <lineSegments geometry={edges} position={[0, room.heightM / 2, room.depthM / 2]}>
        <lineBasicMaterial color="#2c323b" />
      </lineSegments>
    </group>
  )
}

function CameraRig({ room, preset, seat }: { room: Room; preset: CameraPreset; seat: number | null }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update: () => void } | null }
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; t: number } | null>(null)
  useEffect(() => {
    const sc = room.screen.center
    let pos: THREE.Vector3
    let target = new THREE.Vector3(0, 1.2, room.depthM * 0.45)
    if (preset === 'lecturer') {
      pos = new THREE.Vector3(room.talker.position.x + 0.3, 1.7, 0.6)
      target = new THREE.Vector3(0, 1.2, room.depthM * 0.6)
    } else if (preset === 'seat' && seat != null && room.seats[seat]) {
      const e = room.seats[seat].eye
      pos = new THREE.Vector3(e.x, e.y + 0.02, e.z + 0.05)
      target = new THREE.Vector3(sc.x, sc.y, sc.z)
    } else {
      pos = new THREE.Vector3(room.widthM * 0.9, room.heightM * 2.6, room.depthM * 1.55)
      target = new THREE.Vector3(0, 1.4, room.depthM * 0.38)
    }
    goal.current = { pos, target, t: 0 }
    // Only re-aim when the preset or seat changes, not on every room edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, seat, room.depthM, room.widthM])
  useFrame((_, dt) => {
    const g = goal.current
    if (!g || !controls) return
    g.t = Math.min(1, g.t + dt * 2.2)
    const k = 1 - Math.pow(1 - g.t, 3)
    camera.position.lerp(g.pos, k * 0.25 + 0.02)
    controls.target.lerp(g.target, k * 0.25 + 0.02)
    controls.update()
    if (g.t >= 1 && camera.position.distanceTo(g.pos) < 0.01) goal.current = null
  })
  return null
}

export function Twin({ preset, frameIndex }: { preset: CameraPreset; frameIndex: number }) {
  const room = useStore((s) => s.room)
  const view = useStore((s) => s.view)
  const comparison = useStore((s) => s.comparison)
  const original = useStore((s) => s.original)
  const slide = useStore((s) => s.slide)
  const selected = useStore((s) => s.selectedSeat)
  const selectSeat = useStore((s) => s.selectSeat)
  const idc = useShownIdc()
  const layout = view !== 'original' && comparison ? comparison.plans[view].layout : original
  const frame = layout.frames[Math.min(frameIndex, layout.frames.length - 1)]
  return (
    <Canvas camera={{ position: [room.widthM * 0.75, room.heightM * 1.9, room.depthM * 1.35], fov: 40, near: 0.05, far: 200 }} dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={['#0b0d10']} />
      <fog attach="fog" args={['#0b0d10', 30, 60]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 10, 8]} intensity={1.1} />
      <hemisphereLight args={['#cfe8ff', '#0b0d10', 0.35]} />
      <Shell room={room} />
      <ScreenMesh room={room} frame={frame} theme={layout.theme} slideId={slide.id} />
      <Seats room={room} idc={idc} selected={selected} onSelect={selectSeat} />
      <Occluders room={room} />
      <Environment room={room} />
      <OrbitControls makeDefault maxPolarAngle={Math.PI / 2.05} minDistance={1} maxDistance={45} />
      <CameraRig room={room} preset={preset} seat={selected} />
    </Canvas>
  )
}
