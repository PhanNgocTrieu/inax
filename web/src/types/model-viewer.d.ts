import type { DetailedHTMLProps, HTMLAttributes } from 'react'

/** <model-viewer> custom element from @google/model-viewer (used in components/three/Viewer3D.tsx) */
type ModelViewerAttrs = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
    src?: string
    'ios-src'?: string
    alt?: string
    ar?: boolean
    'ar-modes'?: string
    'camera-controls'?: boolean
    'auto-rotate'?: boolean
    'shadow-intensity'?: string
    exposure?: string
    poster?: string
}
declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            'model-viewer': ModelViewerAttrs
        }
    }
}
