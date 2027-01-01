import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {
  Group,
  MathUtils,
  ACESFilmicToneMapping,
  Object3D,
  PMREMGenerator,
  Quaternion,
  Euler,
  Vector3,
  PerspectiveCamera,
} from 'three'
import Camera, { offsets } from './Camera'
import { useT } from '../../../config/language'
import Room from './Room'
type Props = {
  progress: number
  quality: string
  spread: number
  selected: number
  hover: number
  onPick: (i: number) => void
  onHover: (i: number) => void
  onFail: () => void
}
function Optics({ active, focus, aperture }: { active: boolean; focus: number; aperture: number }) {
  const { gl, scene, camera, size, invalidate, viewport } = useThree()
  const pipeline = useRef<{ composer: EffectComposer; bokeh: BokehPass } | null>(null)
  useEffect(() => {
    if (!active) return
    const composer = new EffectComposer(gl)
    const bokeh = new BokehPass(scene, camera, { focus: 2, aperture: 0.004, maxblur: 0.006 })
    const output = new OutputPass()
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(bokeh)
    composer.addPass(output)
    pipeline.current = { composer, bokeh }
    invalidate()
    return () => {
      pipeline.current = null
      bokeh.dispose()
      output.dispose()
      composer.dispose()
    }
  }, [active, gl, scene, camera, invalidate])
  useEffect(() => {
    pipeline.current?.composer.setPixelRatio(viewport.dpr)
    pipeline.current?.composer.setSize(size.width, size.height)
  }, [size, viewport.dpr])
  useFrame(() => {
    if (!pipeline.current) {
      gl.render(scene, camera)
      return
    }
    const { composer, bokeh } = pipeline.current
    const uniforms = bokeh.uniforms as Record<string, { value: number }>
    uniforms.focus.value = focus
    uniforms.aperture.value = aperture
    uniforms.aspect.value = size.width / size.height
    composer.render()
  }, 1)
  return null
}
const smooth = MathUtils.smoothstep
function Scene(props: Props & { labels: (HTMLButtonElement | null)[] }) {
  const { progress: p, quality, selected, spread } = props
  const { gl, scene, size, invalidate, camera } = useThree()
  const view = useMemo(() => new Vector3(), [])
  const projection = useMemo(() => new Vector3(), [])
  const high = quality === 'High',
    detail = p >= 3.5
  const product = useRef<Group>(null)
  const aim = useMemo(() => {
    const aim = new Object3D()
    aim.position.set(7, 3, 0)
    return aim
  }, [])
  const focusPull = useRef(0)
  const focusOffset = detail && selected >= 0 ? offsets[selected] * spread : 0
  const t = smooth(p, 0, 1),
    exit = smooth(p, 1, 1.7)
  const zoom = detail ? MathUtils.lerp(5.7, 10.5, spread) : 10 - 7.76 * t - 1.38 * exit
  useEffect(() => {
    const room = new RoomEnvironment(),
      generator = new PMREMGenerator(gl)
    const tex = generator.fromScene(room)
    scene.environment = tex.texture
    scene.environmentIntensity = 0.57
    scene.environmentRotation.y = 0.52
    generator.dispose()
    room.dispose()
    invalidate()
    return () => {
      scene.environment = null
      tex.dispose()
    }
  }, [gl, scene, invalidate])
  const poses = useMemo(
    () => [
      new Quaternion(),
      new Quaternion().setFromEuler(new Euler(0.045, 0.255, 0)),
      new Quaternion().setFromEuler(new Euler(0.22, -0.89, 0.03)),
      new Quaternion().setFromEuler(new Euler(0.18, -1.13, 0)),
    ],
    [],
  )
  useFrame(({ pointer }, dt) => {
    const cam = camera as PerspectiveCamera,
      group = product.current!
    const { width: w, height: h } = size
    const width = Math.max(w, h * 1.52),
      height = Math.min(h, Math.max(h * 0.94, w * 0.49))
    const d = 1 - t
    cam.fov = MathUtils.radToDeg(2 * Math.atan(0.4705 * d + 0.365 * t))
    cam.setViewOffset(
      width * d + w * t,
      height * d + h * t,
      (width - w) * 0.72 * d,
      (height - h) * d,
      w,
      h,
    )
    cam.projectionMatrix.elements[0] *= MathUtils.lerp(((9.41 / 16.72) * width) / height, 1, t)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    const target = view.set(6.55, 3.03, 0.65)
    focusPull.current = MathUtils.damp(
      focusPull.current,
      detail && selected >= 0 ? 1 : 0,
      10,
      Math.min(dt, 0.06),
    )
    cam.position.set(6.55 * t, 3.03 * t, 0.65 * t + zoom - 0.8 * focusPull.current)
    cam.quaternion
      .copy(poses[0])
      .slerp(poses[1], detail ? 0 : t * (1 - exit) * Math.min(1, w / h / 1.72))
    // Pan a few millimetres during inspection while keeping the first frame aligned.
    cam.position.x += pointer.x * 0.018 * (1 - t)
    cam.position.y += pointer.y * 0.012 * (1 - t)
    const scale = detail
      ? Math.min(1, (w / h) * 0.38)
      : (0.295 + 0.036 * t) * Math.min(1, w / h / 1.5) * smooth(p, 0.39, 0.61)
    const left = focusOffset * 0.15
    target.x += detail ? (w / h) * 0.365 * zoom * 0.32 + left * scale : 0
    group.position.lerp(target, Math.min(1, dt * 9 + 0.2))
    group.scale.setScalar(scale)
    group.quaternion.copy(poses[2]).slerp(poses[3], detail ? spread : 0)
    group.rotateY(pointer.x * 0.055)
    group.rotateX(-pointer.y * 0.045)
    if (detail) {
      cam.updateMatrixWorld()
      group.updateMatrixWorld()
      group.children.forEach((part, index) => {
        const label = props.labels[index]
        if (!label) return
        projection.setFromMatrixPosition(part.matrixWorld).project(cam)
        const x = ((projection.x + 1) * w) / 2,
          y = ((1 - projection.y) * h) / 2 + (index % 2 ? 1 : -1) * Math.min(w * 0.05, 100)
        label.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)'
        // The initial DOM position is under the fixed navigation until the first projection.
        label.style.visibility = 'visible'
      })
    }
    if (
      group.position.distanceTo(target) > 0.001 ||
      Math.abs(focusPull.current - Number(detail && selected >= 0)) > 0.002
    )
      invalidate()
  }, -1)
  return (
    <>
      <color attach="background" args={['#10100f']} />
      {!detail && (
        <fog
          attach="fog"
          args={['#10100f', 12 - 9.3 * smooth(p, 0.22, 0.72), 16 - 12.8 * smooth(p, 0.22, 0.72)]}
        />
      )}
      <primitive object={aim} />
      <hemisphereLight args={['#f7f2e7', '#635145', 0.66]} />
      <directionalLight
        position={[4, 9, 4]}
        target={aim}
        intensity={2.2}
        color="#fffaf1"
        castShadow={p > 0.4}
        shadow-mapSize-width={high ? 1024 : 512}
        shadow-mapSize-height={high ? 1024 : 512}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-normalBias={0.012}
        shadow-radius={3}
      />
      <directionalLight position={[9, 5, -3]} target={aim} intensity={3.8} color="#ff8a45" />
      <pointLight position={[5, 2, 1]} intensity={1.6} color="#ffb27c" distance={5} />
      <pointLight position={[8, 4, 3]} intensity={7} color="#fffaf2" distance={7} />
      {!detail && p < 0.55 && <Room high={high} opacity={1 - smooth(p, 0.22, 0.55)} />}
      <group visible={detail || p > 0.39} ref={product} position={[6.55, 3.03, 0.65]}>
        <Camera {...props} high={high} detail={detail} />
      </group>
      <Optics
        active={high && (p < 1.66 || detail)}
        focus={
          detail
            ? zoom - (selected >= 0 ? 0.8 : 0) - focusOffset * 0.27
            : zoom - MathUtils.lerp(0.29, 0.22, t) - 0.12 * exit
        }
        aperture={detail ? (selected >= 0 ? 0.0018 : 0.00032) : 0.00051 + 0.0027 * t + 0.0009 * exit}
      />
    </>
  )
}
class Boundary extends Component<{ children: ReactNode; fail: () => void }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch() {
    this.props.fail()
  }
  render() {
    return !this.state.error && this.props.children
  }
}
export default function World(props: Props) {
  const t = useT()
  const labels = useRef<(HTMLButtonElement | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const [visible, show] = useState(true)
  const [cap, setCap] = useState(1)
  useEffect(() => {
    const resize = () => {
      const budget = props.quality === 'High' ? 2400000 : 1350000
      setCap(
        Math.max(0.7, Math.min(devicePixelRatio, 1.55, Math.sqrt(budget / (innerWidth * innerHeight)))),
      )
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [props.quality])
  const invalidate = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    const el = root.current!
    let inView = true
    function visibility() {
      show(inView && !document.hidden)
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      visibility()
    })
    observer.observe(el)
    document.addEventListener('visibilitychange', visibility)
    el.addEventListener('webglcontextlost', props.onFail, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      el.removeEventListener('webglcontextlost', props.onFail, true)
    }
  }, [props.onFail])
  const p = props.progress
  const hidden = p > 1.66 && p < 3.5
  return (
    <div
      className="world"
      ref={root}
      onPointerMove={() => invalidate.current?.()}
      style={{ opacity: p > 3 ? Math.min(1, (p - 3.5) * 6) : Math.min(1, (1.66 - p) * 4) }}
    >
      <Boundary fail={props.onFail}>
        <Canvas
          frameloop={visible && !hidden ? 'demand' : 'never'}
          dpr={cap}
          shadows="soft"
          camera={{ near: 0.025, far: 45 }}
          gl={{
            antialias: props.quality === 'High',
            powerPreference: 'low-power',
            toneMapping: ACESFilmicToneMapping,
          }}
          onCreated={({ gl, invalidate: render }) => {
            invalidate.current = render
            gl.toneMappingExposure = 1.03
          }}
        >
          <Scene {...props} labels={labels.current} />
        </Canvas>
      </Boundary>
      {p >= 3.5 &&
        props.spread > 0.65 &&
        Array.from({ length: 7 }, (_, i) => (
          <button
            key={i}
            ref={(el) => {
              labels.current[i] = el
            }}
            aria-label={t('Focus component') + ' 0' + (i + 1)}
            aria-pressed={props.selected === i}
            className={
              'hotspot ' +
              (props.selected === i || props.hover === i ? 'hot ' : '') +
              (i % 2 ? 'below' : '')
            }
            onFocus={() => props.onHover(i)}
            onBlur={() => props.onHover(-1)}
            onClick={() => props.onPick(i)}
          >
            0{i + 1}
          </button>
        ))}
    </div>
  )
}
