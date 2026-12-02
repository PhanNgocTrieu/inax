import type { ReactNode } from 'react'
import { Be_Vietnam_Pro } from 'next/font/google'

/**
 * Admin provider: loads the brand UI font (same as the storefront) and exposes it as --gh-font,
 * which custom.scss maps onto Payload's --font-body.
 */
const ui = Be_Vietnam_Pro({
    subsets: ['latin', 'vietnamese'],
    weight: ['400', '500', '600', '700'],
    display: 'swap',
})

export function AdminTheme({ children }: { children?: ReactNode }) {
    return (
        <>
            <style>{`:root{--gh-font:${ui.style.fontFamily}}`}</style>
            {children}
        </>
    )
}
