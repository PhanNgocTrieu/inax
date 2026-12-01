'use client'
/**
 * Product 3D viewer – loaded ONLY when the customer clicks the 3D tab (next/dynamic, ssr:false).
 * - Surface materials: Sample tile · Floor layout (real size, laying pattern) · In a room (floor/wall)
 * - Objects (sanitary ware): .glb file uploaded by admin (model-viewer + AR) or a built-in procedural model
 */
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useState } from 'react'
import * as THREE from 'three'
import type { ProductView } from '@/lib/data'
import { textureKey } from '@/lib/texture'
import { defaultLayout, parseTileSize, tilesPerM2, type Layout } from '@/lib/three/surface'
import { fixtureKindOf } from '@/lib/three/surface'
import { Fixture, SampleTile, TiledPlane, useSourceImage } from './parts'

type Mode = 'sample' | 'floor' | 'room'
type RoomSurface = 'floor' | 'wall'
const LAYOUT_LABEL: Record<Layout, string> = {
    straight: 'Lát thẳng',
    offset: 'So le',
    herringbone: 'Xương cá',
}

function sourceUrl(p: ProductView) {
    if (p.images[0]) return p.images[0]
    return p.tex ? `/tex/${textureKey(p.tex)}.svg` : null
}

function Lights() {
    return (
        <>
            <hemisphereLight args={['#fffaf0', '#8a7f70', 0.9]} />
            <directionalLight
                position={[3, 5, 2]}
                intensity={2.2}
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-bias={-0.0004}
                shadow-normalBias={0.02}
            />
            <directionalLight position={[-4, 3, -2]} intensity={0.6} color="#dfe8ff" />
        </>
    )
}

function SurfaceScene({
    p,
    url,
    mode,
    layout,
    finish,
    surface,
}: {
    p: ProductView
    url: string
    mode: Mode
    layout: Layout
    finish: string
    surface: RoomSurface
}) {
    const img = useSourceImage(url)
    const size = parseTileSize(p.sizes) || { w: 0.6, h: 0.6 }
    if (mode === 'sample')
        return (
            <>
                <SampleTile img={img} tileW={size.w} tileH={size.h} finish={finish} />
                <ContactShadows position={[0, -0.01, 0]} opacity={0.35} scale={3} blur={2.5} />
            </>
        )
    if (mode === 'floor')
        return (
            <TiledPlane
                img={img}
                tileW={size.w}
                tileH={size.h}
                areaW={3}
                areaD={3}
                layout={layout}
                finish={finish}
            />
        )
    // Sample room 4 × 4 m, 2.8 m high: apply the material to the floor or the walls
    const plain = <meshStandardMaterial color="#efebe4" roughness={0.95} />
    return (
        <group>
            {surface === 'floor' ? (
                <TiledPlane
                    img={img}
                    tileW={size.w}
                    tileH={size.h}
                    areaW={4}
                    areaD={4}
                    layout={layout}
                    finish={finish}
                />
            ) : (
                <mesh rotation-x={-Math.PI / 2} receiveShadow>
                    <planeGeometry args={[4, 4]} />
                    <meshStandardMaterial color="#b9ab95" roughness={0.8} />
                </mesh>
            )}
            {surface === 'wall' ? (
                <TiledPlane
                    img={img}
                    tileW={size.w}
                    tileH={size.h}
                    areaW={4}
                    areaD={2.8}
                    layout={layout}
                    finish={finish}
                    rotation-x={Math.PI / 2}
                    position={[0, 1.4, -2]}
                />
            ) : (
                <mesh position={[0, 1.4, -2]} receiveShadow>
                    <planeGeometry args={[4, 2.8]} />
                    {plain}
                </mesh>
            )}
            <mesh position={[-2, 1.4, 0]} rotation-y={Math.PI / 2} receiveShadow>
                <planeGeometry args={[4, 2.8]} />
                {plain}
            </mesh>
            {/* Simple furniture for a sense of scale */}
            <group position={[0.3, 0, -1.35]}>
                <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
                    <boxGeometry args={[2, 0.44, 0.9]} />
                    <meshStandardMaterial color="#6f7c73" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.62, -0.36]} castShadow>
                    <boxGeometry args={[2, 0.4, 0.18]} />
                    <meshStandardMaterial color="#6f7c73" roughness={0.9} />
                </mesh>
            </group>
            <mesh position={[0.3, 0.2, 0.1]} castShadow receiveShadow>
                <cylinderGeometry args={[0.4, 0.4, 0.04, 48]} />
                <meshStandardMaterial color="#d9c7a7" roughness={0.6} />
            </mesh>
            <mesh position={[0.3, 0.1, 0.1]} castShadow>
                <cylinderGeometry args={[0.05, 0.05, 0.2, 16]} />
                <meshStandardMaterial color="#3a3a3a" />
            </mesh>
        </group>
    )
}

/** .glb/.usdz file uploaded by admin: uses <model-viewer> (rotate, zoom, AR on phones) */
function ModelViewer({ src, ios, alt }: { src: string; ios?: string | null; alt: string }) {
    const [ready, setReady] = useState(false)
    useEffect(() => {
        import('@google/model-viewer').then(() => setReady(true)).catch(() => {})
    }, [])
    if (!ready) return <div className="v3d__loading">Đang tải mô hình…</div>
    return (
        <model-viewer
            src={src}
            ios-src={ios || undefined}
            alt={alt}
            ar
            ar-modes="webxr scene-viewer quick-look"
            camera-controls
            auto-rotate
            shadow-intensity="1"
            exposure="1"
            style={{ width: '100%', height: '100%', background: 'transparent' }}
        >
            <button slot="ar-button" className="btn btn--light btn--sm v3d__ar">
                Xem trong phòng bạn (AR)
            </button>
        </model-viewer>
    )
}

function webglOk() {
    try {
        const c = document.createElement('canvas')
        return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
        return false
    }
}

export default function Viewer3D({
    p,
    finish: initialFinish,
}: {
    p: ProductView
    finish?: string
}) {
    const kind = fixtureKindOf(
        p.name,
        p.tex?.t === 'illus' ? (p.tex as { kind?: string }).kind : undefined,
    )
    const url = sourceUrl(p)
    const [mode, setMode] = useState<Mode>('floor')
    const [layout, setLayout] = useState<Layout>((p.layout as Layout) || defaultLayout(p))
    const [finish, setFinish] = useState(initialFinish || p.finishes[0] || '')
    const [surface, setSurface] = useState<RoomSurface>(p.cat.slug === 'tam-op' ? 'wall' : 'floor')
    const [gl] = useState(() => typeof document === 'undefined' || webglOk())
    const reduced =
        typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const size = parseTileSize(p.sizes)

    if (!gl)
        return (
            <div className="v3d v3d--fallback">
                <p>
                    Thiết bị của bạn không hỗ trợ hiển thị 3D. Vui lòng xem ảnh sản phẩm hoặc đặt
                    mẫu thật.
                </p>
            </div>
        )
    if (p.model3d)
        return (
            <div className="v3d">
                <ModelViewer src={p.model3d} ios={p.arModel} alt={p.name} />
            </div>
        )

    // Sanitary ware is always an object (even with a size like "560×360 mm")
    const isObject =
        Boolean(kind) && (p.cat.slug === 'thiet-bi-ve-sinh' || p.tex?.t === 'illus' || !size)
    const camera = isObject
        ? { position: [0.9, 0.8, 1.2] as [number, number, number], fov: 35 }
        : mode === 'sample'
          ? { position: [0, 1.1, 1.3] as [number, number, number], fov: 35 }
          : mode === 'floor'
            ? { position: [0, 2.4, 2.6] as [number, number, number], fov: 40 }
            : { position: [1.6, 1.5, 2.6] as [number, number, number], fov: 50 }

    return (
        <div className="v3d">
            <Canvas
                key={isObject ? 'obj' : mode}
                shadows
                dpr={[1, 1.75]}
                frameloop="demand"
                camera={camera}
                gl={{
                    antialias: true,
                    toneMapping: THREE.ACESFilmicToneMapping,
                    preserveDrawingBuffer: true,
                }}
                onCreated={({ gl }) => {
                    gl.localClippingEnabled = true /* clipping for the herringbone pattern */
                }}
                aria-label={`Xem 3D ${p.name}`}
            >
                <color attach="background" args={['#f3efe8']} />
                <Lights />
                <Suspense fallback={null}>
                    {isObject ? (
                        <>
                            <Fixture kind={kind!} finish={finish} />
                            <ContactShadows position={[0, 0, 0]} opacity={0.4} scale={2} blur={2} />
                        </>
                    ) : (
                        url && (
                            <SurfaceScene
                                p={p}
                                url={url}
                                mode={mode}
                                layout={layout}
                                finish={finish}
                                surface={surface}
                            />
                        )
                    )}
                </Suspense>
                <OrbitControls
                    makeDefault
                    enableDamping
                    autoRotate={isObject && !reduced}
                    autoRotateSpeed={0.8}
                    target={
                        isObject
                            ? [0, kind === 'toilet' ? 0.35 : 0.12, 0]
                            : mode === 'room'
                              ? [0, 0.9, -0.6]
                              : [0, 0.2, 0]
                    }
                    minDistance={0.4}
                    maxDistance={mode === 'room' ? 4.5 : 5}
                    maxPolarAngle={Math.PI / 2 - 0.05}
                />
            </Canvas>
            <div className="v3d__bar" role="toolbar" aria-label="Điều khiển 3D">
                {!isObject && (
                    <div className="seg" role="radiogroup" aria-label="Chế độ xem">
                        {(
                            [
                                ['sample', 'Tấm mẫu'],
                                ['floor', 'Lát 3×3 m'],
                                ['room', 'Trong phòng'],
                            ] as [Mode, string][]
                        ).map(([v, l]) => (
                            <button
                                key={v}
                                role="radio"
                                aria-checked={mode === v}
                                className={mode === v ? 'is-active' : ''}
                                onClick={() => setMode(v)}
                            >
                                {l}
                            </button>
                        ))}
                    </div>
                )}
                {!isObject && mode !== 'sample' && (
                    <div className="seg" role="radiogroup" aria-label="Kiểu lát">
                        {(['straight', 'offset', 'herringbone'] as Layout[]).map((v) => (
                            <button
                                key={v}
                                role="radio"
                                aria-checked={layout === v}
                                className={layout === v ? 'is-active' : ''}
                                onClick={() => setLayout(v)}
                            >
                                {LAYOUT_LABEL[v]}
                            </button>
                        ))}
                    </div>
                )}
                {!isObject && mode === 'room' && (
                    <div className="seg" role="radiogroup" aria-label="Bề mặt áp dụng">
                        {(
                            [
                                ['floor', 'Sàn'],
                                ['wall', 'Tường'],
                            ] as [RoomSurface, string][]
                        ).map(([v, l]) => (
                            <button
                                key={v}
                                role="radio"
                                aria-checked={surface === v}
                                className={surface === v ? 'is-active' : ''}
                                onClick={() => setSurface(v)}
                            >
                                {l}
                            </button>
                        ))}
                    </div>
                )}
                {p.finishes.length > 1 && (
                    <select
                        className="select"
                        value={finish}
                        onChange={(e) => setFinish(e.target.value)}
                        aria-label="Bề mặt hoàn thiện"
                    >
                        {p.finishes.map((f) => (
                            <option key={f}>{f}</option>
                        ))}
                    </select>
                )}
            </div>
            <p className="v3d__note">
                {isObject
                    ? 'Mô hình minh họa – kéo để xoay, cuộn để phóng to.'
                    : size
                      ? `Kích thước thật ${Math.round(size.w * 1000)}×${Math.round(size.h * 1000)} mm · ~${tilesPerM2(size.w, size.h)} viên/m² · Kéo để xoay.`
                      : 'Kéo để xoay, cuộn để phóng to.'}
                {!p.images.length && ' Bề mặt minh họa, màu thực tế xem tại showroom hoặc đặt mẫu.'}
            </p>
        </div>
    )
}
