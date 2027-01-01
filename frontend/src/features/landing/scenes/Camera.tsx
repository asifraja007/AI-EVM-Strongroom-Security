import { brand } from '../../../config/brand'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'

import { useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import {
  CanvasTexture,
  SRGBColorSpace,
  InstancedMesh,
  Matrix4,
  BoxGeometry,
  DataTexture,
  RedFormat,
  RepeatWrapping,
} from 'three'

type V = [number, number, number]
type Props = {
  spread: number
  selected: number
  hover: number
  onPick: (n: number) => void
  onHover: (n: number) => void
  detail: boolean
  high: boolean
}
const silver = '#b4b3ad',
  poly = '#191918'
export const offsets = [0.25, 5.1, 3.82, 2.55, -1.95, -3.25, -5]
// Reuse one unit cube for traces, fins and network contacts.
const unitBox = new BoxGeometry()
function Case({ dims, pos, color = poly, r = 0.04 }: { dims: V; pos: V; color?: string; r?: number }) {
  const graphite = color === poly || color === '#090907'
  if (r <= 0.012)
    return (
      <mesh castShadow receiveShadow geometry={unitBox} scale={dims} position={pos}>
        <meshStandardMaterial
          color={color}
          roughness={graphite ? 0.7 : 0.34}
          metalness={graphite ? 0.14 : 0.66}
        />
      </mesh>
    )
  return (
    <RoundedBox castShadow receiveShadow args={dims} position={pos} radius={r} smoothness={2}>
      <meshStandardMaterial
        color={color}
        roughness={graphite ? 0.64 : 0.34}
        metalness={graphite ? 0.12 : 0.79}
      />
    </RoundedBox>
  )
}
function Disc({ z, r, d, color = poly }: { z: number; r: number; d: number; color?: string }) {
  return (
    <mesh castShadow receiveShadow rotation-x={Math.PI / 2} position-z={z}>
      <cylinderGeometry args={[r, r, d, 48]} />
      <meshStandardMaterial color={color} metalness={0.78} roughness={0.27} />
    </mesh>
  )
}
function Label() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 80
    const c = canvas.getContext('2d')!
    c.fillStyle = '#242421'
    c.font = 'bold 40px monospace'
    c.fillText(brand.name + ' SYSTEMS', 32, 54)
    c.fillStyle = '#e36221'
    c.fillRect(5, 20, 12, 34)
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={[0.613, 0.11, -0.03]} rotation-y={Math.PI / 2}>
      <planeGeometry args={[1.25, 0.19]} />
      <meshBasicMaterial transparent map={map} />
    </mesh>
  )
}
function Grip({ count }: { count: number }) {
  const rings = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const matrix = new Matrix4()
    for (let i = 0; i < count; i++)
      rings.current!.setMatrixAt(i, matrix.makeTranslation(0, 0, 0.19 - i * 0.05))
    rings.current!.instanceMatrix.needsUpdate = true
  }, [count])
  return (
    <instancedMesh ref={rings} args={[undefined, undefined, count]}>
      <torusGeometry args={[0.457, 0.018, 6, 44]} />
      <meshStandardMaterial metalness={0.78} roughness={0.32} color="#393936" />
    </instancedMesh>
  )
}
function Lens({ high }: { high: boolean }) {
  return (
    <>
      <Disc z={0} d={0.52} r={0.46} />
      <Disc z={0.26} r={0.436} d={0.036} color={silver} />
      <Disc z={0.3} r={0.403} d={0.092} />
      <Disc z={0.34} r={0.34} d={0.03} color="#5b4739" />
      <Grip count={high ? 8 : 3} />
      <mesh position-z={0.345}>
        <torusGeometry args={[0.364, 0.018, 8, 64]} />
        <meshStandardMaterial color="#11110f" roughness={0.87} />
      </mesh>
      {high && (
        <mesh position-z={0.375}>
          <torusGeometry args={[0.295, 0.009, 8, 64]} />
          <meshPhysicalMaterial color="#be936a" metalness={0.86} roughness={0.19} clearcoat={0.8} />
        </mesh>
      )}
      <mesh scale={[1, 1, 0.34]} position-z={0.34}>
        <sphereGeometry args={[0.3, 48, 24]} />
        <meshPhysicalMaterial
          roughness={0.06}
          clearcoat={1}
          color="#13110e"
          iridescence={0.19}
          metalness={0.63}
          ior={1.52}
          clearcoatRoughness={0.05}
        />
      </mesh>
      <mesh position={[0.08, 0.11, 0.435]}>
        <sphereGeometry args={[0.022]} />
        <meshBasicMaterial color="#ffe2bb" />
      </mesh>
    </>
  )
}
function Titanium() {
  const texture = useMemo(() => {
    const bytes = new Uint8Array(64 * 256)
    for (let i = 0; i < bytes.length; i++) {
      const band = Math.sin(Math.floor(i / 64) * 43.3)
      bytes[i] = 206 + 28 * band + 18 * Math.sin(i * 28.1)
    }
    const tex = new DataTexture(bytes, 64, 256, RedFormat)
    tex.wrapT = tex.wrapS = RepeatWrapping
    tex.repeat.set(2, 3)
    tex.needsUpdate = true
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <RoundedBox
      args={[1.22, 1.06, 2.04]}
      radius={0.17}
      smoothness={3}
      position-z={-0.13}
      receiveShadow
      castShadow
    >
      <meshStandardMaterial
        color={silver}
        roughness={0.35}
        metalness={0.81}
        bumpMap={texture}
        bumpScale={0.002}
      />
    </RoundedBox>
  )
}
function Board() {
  return (
    <>
      <Case dims={[1, 0.87, 0.055]} pos={[0, 0, 0]} color="#3e3b2c" r={0.012} />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position-y={i * 0.126 - 0.31}>
          <Case dims={[0.21, 0.089, 0.052]} pos={[-0.3, 0, 0.043]} r={0.008} />
          <Case dims={[0.1, 0.05, 0.052]} pos={[0.36, 0, 0.043]} r={0.006} color="#b79861" />
          <Case dims={[0.4, 0.012, 0.008]} pos={[0.05, 0, 0.031]} color="#e7be67" r={0.002} />
        </group>
      ))}
    </>
  )
}
export default function Camera({ spread, selected, hover, onPick, onHover, detail, high }: Props) {
  const pieces = [
    <group key="body">
      <Titanium />
      <Case pos={[0.611, 0.38, 0]} dims={[0.008, 0.018, 1.73]} r={0.003} color="#ed7132" />
      {high &&
        Array.from({ length: 10 }, (_, i) => (
          <Case
            key={i}
            pos={[0.608, -0.22, -0.85 + i * 0.073]}
            dims={[0.012, 0.145, 0.036]}
            r={0.005}
          />
        ))}
      {[-0.82, 0.68].map((z) => (
        <mesh key={z} position={[0.613, 0.21, z]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.033, 0.033, 0.012, 6]} />
          <meshStandardMaterial color="#474540" metalness={0.7} roughness={0.38} />
        </mesh>
      ))}
      <Case dims={[1.27, 0.16, 2.39]} pos={[0, 0.55, 0.015]} color="#dbd9d2" r={0.07} />
      <Case dims={[1.16, 1, 0.18]} pos={[0, 0, 0.89]} r={0.086} />
      <Case dims={[1.04, 0.94, 0.09]} pos={[0, 0, 0.986]} r={0.04} color="#090907" />
      <Label />
      {[-1, 1].map((i) => (
        <mesh key={i} position={[i * 0.44, -0.36, 1.034]}>
          <sphereGeometry args={[0.032]} />
          <meshBasicMaterial color={i === 1 ? '#f47b35' : '#4e4c48'} />
        </mesh>
      ))}
    </group>,
    <Lens key="lens" high={high} />,
    <group key="sensor">
      <Case dims={[0.76, 0.74, 0.1]} pos={[0, 0, 0]} color={silver} />
      <Case dims={[0.61, 0.58, 0.04]} pos={[0, 0, 0.056]} />
      <Case dims={[0.49, 0.4, 0.04]} pos={[0, 0, 0.08]} color="#80502e" />
    </group>,
    <Board key="board" />,
    <group key="chip">
      <Case pos={[0, 0, 0]} dims={[0.77, 0.75, 0.2]} />
      {Array.from({ length: 9 }, (_, i) => (
        <Case
          key={i}
          dims={[0.04, 0.65, 0.12]}
          pos={[i * 0.073 - 0.3, 0, 0.143]}
          r={0.01}
          color={silver}
        />
      ))}
    </group>,
    <group key="port">
      <Case pos={[0, 0, 0]} dims={[0.73, 0.62, 0.5]} color={silver} />
      <Case pos={[0, 0, 0.232]} dims={[0.54, 0.46, 0.07]} />
      {Array.from({ length: 6 }, (_, i) => (
        <Case
          key={i}
          dims={[0.03, 0.15, 0.023]}
          pos={[i * 0.074 - 0.19, -0.11, 0.27]}
          r={0.007}
          color="#ffcd77"
        />
      ))}
    </group>,
    <group key="mount">
      <Disc z={0} r={0.52} d={0.15} color={silver} />
      {[0, 1, 2, 3].map((n) => (
        <group key={n} rotation-z={(n * Math.PI) / 2 + Math.PI / 4}>
          <mesh rotation-x={Math.PI / 2} position={[0.41, 0, 0.08]}>
            <cylinderGeometry args={[0.05, 0.05, 0.045, 6]} />
            <meshStandardMaterial color="#45443f" roughness={0.32} metalness={0.8} />
          </mesh>
        </group>
      ))}
      <Disc z={0.285} r={0.16} d={0.52} color={silver} />
      <Disc z={0.52} r={0.26} d={0.3} />
      <Case pos={[0, 0, 0.79]} dims={[0.65, 0.65, 0.24]} color={silver} />
    </group>,
  ]
  return pieces.map((part, i) => {
    const z = [0, 1, 0.55, 0.26, -0.03, -0.57, -2][i] * (1 - spread) + offsets[i] * spread
    const hot = i === selected || i === hover
    return (
      <group
        key={i}
        position-z={z}
        position-y={hot ? 0.18 : 0}
        scale={hot ? 1.15 : 1}
        onPointerOver={(e) => {
          if (detail) {
            e.stopPropagation()
            onHover(i)
          }
        }}
        onPointerOut={() => onHover(-1)}
        onClick={(e) => {
          if (detail) {
            e.stopPropagation()
            onPick(i)
          }
        }}
      >
        {part}
      </group>
    )
  })
}
