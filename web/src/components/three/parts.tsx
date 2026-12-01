'use client'
/**
 * Shared 3D building blocks (React Three Fiber). Only imported via Viewer3D (lazy-loaded, no SSR).
 */
import { useLoader, type ThreeElements } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { finishPBR, layoutTiles, type FixtureKind, type Layout } from '@/lib/three/surface'

/** Source image of a material: real photo if available, otherwise the SVG texture file */
export function useSourceImage(url: string) {
    return useLoader(THREE.ImageLoader, url)
}

/**
 * Texture of one tile (or a 2-row pattern for the staggered layout) with grout, drawn on a canvas from the source image.
 * Repeating this texture on a plane ⇒ each repeat equals exactly one real tile (UVs follow the real size).
 */
export function useTileTexture(
    img: HTMLImageElement,
    tileW: number,
    tileH: number,
    opts: { grout: string; groutMm: number; offset: boolean; repeat?: [number, number] },
) {
    const { grout, groutMm, offset } = opts
    const [rx, ry] = opts.repeat || [1, 1]
    const tex = useMemo(() => {
        const px = 1024
        const rows = offset ? 2 : 1
        const ratio = tileH / tileW
        const cw = px,
            ch = Math.max(8, Math.round(px * ratio * rows))
        const c = document.createElement('canvas')
        c.width = cw
        c.height = ch
        const g = c.getContext('2d')!
        const gpx = Math.max(1, Math.round((groutMm / 1000 / tileW) * px))
        g.fillStyle = grout
        g.fillRect(0, 0, cw, ch)
        const rowH = ch / rows
        // Draw the source image at the tile's aspect ratio; each tile takes a different region to reduce repetition
        const draw = (dx: number, dy: number, dw: number, dh: number, k: number) => {
            const sw = img.width * Math.min(1, 0.55 + 0.45 * (1 - ratio)),
                sh = sw * (dh / dw)
            const sx = ((k * 0.37) % 1) * Math.max(0, img.width - sw),
                sy = ((k * 0.61) % 1) * Math.max(0, img.height - sh)
            g.drawImage(
                img,
                sx,
                sy,
                sw,
                Math.min(sh, img.height),
                dx + gpx / 2,
                dy + gpx / 2,
                dw - gpx,
                dh - gpx,
            )
        }
        if (!offset) draw(0, 0, cw, ch, 0)
        else {
            draw(0, 0, cw, rowH, 1)
            draw(-cw / 2, rowH, cw, rowH, 2)
            draw(cw / 2, rowH, cw, rowH, 3)
        }
        // Slight bevel: light/dark edges suggest the tile's border
        g.globalAlpha = 0.18
        g.strokeStyle = '#000'
        g.lineWidth = Math.max(1, gpx / 2)
        for (let r = 0; r < rows; r++)
            g.strokeRect(
                gpx / 2 + (offset && r ? -cw / 2 : 0),
                r * rowH + gpx / 2,
                cw - gpx,
                rowH - gpx,
            )
        g.globalAlpha = 1
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = 8
        t.repeat.set(rx, ry)
        return t
    }, [img, tileW, tileH, grout, groutMm, offset, rx, ry])
    useEffect(() => () => tex.dispose(), [tex])
    return tex
}

export function SurfaceMaterial({ map, finish }: { map: THREE.Texture; finish?: string }) {
    const pbr = finishPBR(finish)
    return (
        <meshPhysicalMaterial
            map={map}
            roughness={pbr.roughness}
            metalness={pbr.metalness}
            clearcoat={pbr.clearcoat}
            clearcoatRoughness={0.08}
        />
    )
}

/** Plane tiled with the material, size areaW × areaD (m), lying on the XZ plane */
export function TiledPlane({
    img,
    tileW,
    tileH,
    areaW,
    areaD,
    layout,
    finish,
    grout = '#d9d3c7',
    ...props
}: {
    img: HTMLImageElement
    tileW: number
    tileH: number
    areaW: number
    areaD: number
    layout: Layout
    finish?: string
    grout?: string
} & ThreeElements['group']) {
    const offset = layout === 'offset'
    const tex = useTileTexture(img, tileW, tileH, {
        grout,
        groutMm: layout === 'straight' ? 3 : 1,
        offset,
        repeat: [areaW / tileW, areaD / (tileH * (offset ? 2 : 1))],
    })
    if (layout === 'herringbone')
        return (
            <Herringbone
                img={img}
                tileW={tileW}
                tileH={tileH}
                areaW={areaW}
                areaD={areaD}
                finish={finish}
                {...props}
            />
        )
    return (
        <group {...props}>
            <mesh rotation-x={-Math.PI / 2} receiveShadow>
                <planeGeometry args={[areaW, areaD]} />
                <SurfaceMaterial map={tex} finish={finish} />
            </mesh>
        </group>
    )
}

/** Herringbone: InstancedMesh of planks, trimmed to the area with clipping planes */
function Herringbone({
    img,
    tileW,
    tileH,
    areaW,
    areaD,
    finish,
    ...props
}: {
    img: HTMLImageElement
    tileW: number
    tileH: number
    areaW: number
    areaD: number
    finish?: string
} & ThreeElements['group']) {
    const tiles = useMemo(
        () => layoutTiles('herringbone', tileW, tileH, areaW, areaD, 0.001, 3000),
        [tileW, tileH, areaW, areaD],
    )
    const tex = useTileTexture(img, tileW, tileH, { grout: '#5b4636', groutMm: 1, offset: false })
    const ref = useRef<THREE.InstancedMesh>(null)
    const clip = useMemo(
        () => [
            new THREE.Plane(new THREE.Vector3(1, 0, 0), areaW / 2),
            new THREE.Plane(new THREE.Vector3(-1, 0, 0), areaW / 2),
            new THREE.Plane(new THREE.Vector3(0, 0, 1), areaD / 2),
            new THREE.Plane(new THREE.Vector3(0, 0, -1), areaD / 2),
        ],
        [areaW, areaD],
    )
    useLayoutEffect(() => {
        const m = new THREE.Matrix4(),
            q = new THREE.Quaternion(),
            e = new THREE.Euler()
        tiles.forEach((t, i) => {
            e.set(-Math.PI / 2, 0, t.rot)
            q.setFromEuler(e)
            m.compose(new THREE.Vector3(t.x, 0.001, t.z), q, new THREE.Vector3(1, 1, 1))
            ref.current?.setMatrixAt(i, m)
        })
        if (ref.current) ref.current.instanceMatrix.needsUpdate = true
    }, [tiles])
    const pbr = finishPBR(finish)
    return (
        <group {...props}>
            <instancedMesh ref={ref} args={[undefined, undefined, tiles.length]} receiveShadow>
                <planeGeometry args={[tileW, tileH]} />
                <meshPhysicalMaterial
                    map={tex}
                    roughness={pbr.roughness}
                    metalness={pbr.metalness}
                    clearcoat={pbr.clearcoat}
                    clippingPlanes={clip}
                />
            </instancedMesh>
        </group>
    )
}

/** A single sample tile/panel as a block with thickness, tilted to show the surface & gloss */
export function SampleTile({
    img,
    tileW,
    tileH,
    finish,
    thickness = 0.012,
}: {
    img: HTMLImageElement
    tileW: number
    tileH: number
    finish?: string
    thickness?: number
}) {
    const tex = useTileTexture(img, tileW, tileH, { grout: '#000', groutMm: 0, offset: false })
    const scale = 0.9 / Math.max(tileW, tileH) // show the long edge at ~0.9 m, keeping real proportions
    const pbr = finishPBR(finish)
    const side = useMemo(
        () => new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 }),
        [],
    )
    useEffect(() => () => side.dispose(), [side])
    return (
        <mesh
            castShadow
            receiveShadow
            rotation={[-Math.PI / 2 + 0.35, 0, 0.25]}
            position={[0, 0.35, 0]}
            scale={[scale, scale, 1]}
        >
            <boxGeometry args={[tileW, tileH, thickness / scale]} />
            <meshPhysicalMaterial
                attach="material-4"
                map={tex}
                roughness={pbr.roughness}
                metalness={pbr.metalness}
                clearcoat={pbr.clearcoat}
            />
            <primitive attach="material-0" object={side} />
            <primitive attach="material-1" object={side} />
            <primitive attach="material-2" object={side} />
            <primitive attach="material-3" object={side} />
            <primitive attach="material-5" object={side} />
        </mesh>
    )
}

/* ---------------- Procedural sanitary ware (when there is no .glb file yet) ---------------- */
function fixtureMaterial(finish?: string) {
    const f = (finish || '').toLowerCase()
    if (/gold|đồng/.test(f)) return { color: '#c9a45c', ...finishPBR(finish) }
    if (/chrome|inox/.test(f)) return { color: '#d7dade', ...finishPBR('chrome') }
    if (/đen|black/.test(f))
        return { color: '#26282a', roughness: 0.55, metalness: 0, clearcoat: 0.2 }
    return { color: '#f4f2ee', roughness: 0.12, metalness: 0, clearcoat: 1 } // glazed white ceramic
}
const lathe = (pts: [number, number][]) =>
    new THREE.LatheGeometry(
        pts.map(([x, y]) => new THREE.Vector2(x, y)),
        64,
    )

export function Fixture({ kind, finish }: { kind: FixtureKind; finish?: string }) {
    const mat = fixtureMaterial(finish)
    const ceramic = (
        <meshPhysicalMaterial
            color={mat.color}
            roughness={mat.roughness}
            metalness={mat.metalness}
            clearcoat={mat.clearcoat}
            side={THREE.DoubleSide}
        />
    )
    const metal = (
        <meshPhysicalMaterial
            color={/gold|đồng/i.test(finish || '') ? '#c9a45c' : '#d7dade'}
            roughness={0.25}
            metalness={1}
        />
    )
    const geo = useMemo(() => {
        if (kind === 'basin')
            return lathe([
                [0, 0.005],
                [0.07, 0.005],
                [0.075, 0.02],
                [0.2, 0.06],
                [0.27, 0.14],
                [0.28, 0.15],
                [0.265, 0.15],
                [0.19, 0.08],
                [0.06, 0.035],
                [0, 0.03],
            ])
        if (kind === 'toilet')
            return lathe([
                [0, 0],
                [0.15, 0],
                [0.16, 0.05],
                [0.15, 0.25],
                [0.19, 0.38],
                [0.2, 0.4],
                [0.17, 0.4],
                [0.1, 0.3],
                [0.05, 0.22],
                [0, 0.2],
            ])
        const curve = new THREE.CubicBezierCurve3(
            new THREE.Vector3(0, 0.05, 0),
            new THREE.Vector3(0, 0.32, 0),
            new THREE.Vector3(0, 0.34, 0.05),
            new THREE.Vector3(0, 0.27, 0.16),
        )
        return new THREE.TubeGeometry(curve, 48, 0.014, 20, false)
    }, [kind])
    useEffect(() => () => geo.dispose(), [geo])
    if (kind === 'basin')
        return (
            <group scale={[1, 1, 0.68]}>
                <mesh geometry={geo} castShadow receiveShadow>
                    {ceramic}
                </mesh>
                <mesh position={[0, 0.035, 0]}>
                    <cylinderGeometry args={[0.022, 0.022, 0.006, 32]} />
                    {metal}
                </mesh>
            </group>
        )
    if (kind === 'toilet')
        return (
            <group>
                <group scale={[1, 1, 1.3]} position={[0, 0, 0.05]}>
                    <mesh geometry={geo} castShadow receiveShadow>
                        {ceramic}
                    </mesh>
                </group>
                <mesh position={[0, 0.405, 0.05]} scale={[1, 1, 1.3]} castShadow>
                    <cylinderGeometry args={[0.2, 0.2, 0.02, 48]} />
                    {ceramic}
                </mesh>
                <mesh position={[0, 0.55, -0.2]} castShadow>
                    <boxGeometry args={[0.38, 0.32, 0.16]} />
                    {ceramic}
                </mesh>
                <mesh position={[0, 0.72, -0.2]}>
                    <cylinderGeometry args={[0.025, 0.025, 0.012, 24]} />
                    {metal}
                </mesh>
            </group>
        )
    return (
        <group>
            <mesh geometry={geo} castShadow>
                {ceramic}
            </mesh>
            <mesh position={[0, 0.025, 0]} castShadow>
                <cylinderGeometry args={[0.03, 0.035, 0.05, 32]} />
                {ceramic}
            </mesh>
            <mesh position={[0, 0.25, -0.03]} rotation-x={-0.6} castShadow>
                <boxGeometry args={[0.012, 0.012, 0.11]} />
                {ceramic}
            </mesh>
        </group>
    )
}
