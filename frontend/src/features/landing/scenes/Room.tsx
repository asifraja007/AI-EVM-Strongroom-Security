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
    <>
      {' '}
      <mesh geometry={geometry}>
        <shaderMaterial
          uniforms={uniforms}
          uniforms-opacity-value={opacity}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          transparent
        />
      </mesh>
      {/* Match the projected wheel at the establishing pose and let it parallax on approach. */}
      <group position={[3.54, 0.144, 0.38]} scale={0.96}>
        <mesh>
          <torusGeometry args={[0.87, 0.048, high ? 16 : 8, high ? 96 : 48]} />
          <meshPhysicalMaterial
            color="#93928b"
            metalness={0.91}
            roughness={0.31}
            clearcoat={0.15}
            transparent
            opacity={opacity}
          />
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.19, 0.205, 0.12, 32]} />
          <meshStandardMaterial
            color="#65635f"
            metalness={0.87}
            roughness={0.35}
            transparent
            opacity={opacity}
          />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => (
          <group key={i} rotation-z={(i * Math.PI) / 3}>
            <mesh position={[0, 0.52, 0]}>
              <cylinderGeometry args={[0.029, 0.042, 0.7, 10]} />
              <meshStandardMaterial
                color="#aca9a0"
                metalness={0.89}
                roughness={0.29}
                transparent
                opacity={opacity}
              />
            </mesh>
            {high && (
              <mesh position={[0, 0.15, 0.07]} rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[0.025, 0.025, 0.022, 6]} />
                <meshStandardMaterial
                  color="#b6b3ac"
                  metalness={0.74}
                  roughness={0.36}
                  transparent
                  opacity={opacity}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </>
  )
}
