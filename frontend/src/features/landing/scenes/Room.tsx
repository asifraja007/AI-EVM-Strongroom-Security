import { useMemo, useEffect } from 'react'
import { useLoader } from '@react-three/fiber'
import { Color, PlaneGeometry, TextureLoader, SRGBColorSpace } from 'three'
import vertexShader from '../shaders/vault.vert.glsl?raw'
import fragmentShader from '../shaders/vault.frag.glsl?raw'

// Preserve the source perspective while building up the floor, case fronts,
// brushed steel door, raised wheel, lamp and surveillance mount.
export default function Room({ high, opacity }: { high: boolean; opacity: number }) {
  const map = useLoader(TextureLoader, '/images/vault.webp')
  map.colorSpace = SRGBColorSpace
  const uniforms = useMemo(
    () => ({
      photo: { value: map },
      opacity: { value: 1 },
      perimeter: {
        value: new Color(
          getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(),
        ),
      },
    }),
    [map],
  )
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(16.72, 9.41, high ? 300 : 144, high ? 170 : 84)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      let z = Math.max(0, (-y - 2.54) * 2.25)
      if (x > 1.15 && x < 6.1 && y < 3.16 && y > -2.54) z = 0.105
      const radius = Math.hypot(x - 3.68, y - 0.15)
      if (Math.abs(radius - 0.88) < 0.09 || radius < 0.23) z = 0.34
      if (x > 6.69 && y < -1.36 && y > -2.8) z = 0.72
      if (x > 1.57 && x < 5.2 && y > 3.58 && y < 4) z = 0.28
      if (x > 6.45 && x < 7.35 && y > 2.98 && y < 3.45) z = 0.36
      p.setXYZ(i, x * (1 - z / 10), y * (1 - z / 10), z)
    }
    g.computeVertexNormals()
    return g
  }, [high])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        uniforms={uniforms}
        uniforms-opacity-value={opacity}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
      />
    </mesh>
  )
}
