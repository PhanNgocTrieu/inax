/**
 * Admin branding: Icon (top-left breadcrumb home), Logo (login screen) and NavBrand (top of the sidebar).
 * Plain server components without hooks, so they work in every admin slot.
 */
import Link from 'next/link'

function Mark({ size = 28 }: { size?: number }) {
    return (
        <svg
            className="gh-brand__mark"
            width={size}
            height={size}
            viewBox="0 0 32 32"
            aria-hidden="true"
        >
            <rect width="32" height="32" rx="8" fill="#1d3a30" />
            <path
                d="M9 21.5c0-6.4 4.6-11 13.5-11.5-.4 8.6-5 13-11.4 13"
                fill="none"
                stroke="#cfe3d6"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path d="M9 23.5 17 15.5" stroke="#a8d2b5" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
    )
}

export function Icon() {
    return <Mark size={22} />
}

export function Logo() {
    return (
        <div className="gh-brand gh-brand--login">
            <Mark size={44} />
            <div>
                <b>GreenHabitat</b>
                <span>Hệ thống quản trị bán hàng</span>
            </div>
        </div>
    )
}

export function NavBrand() {
    return (
        <Link className="gh-brand gh-brand--nav" href="/admin">
            <Mark />
            <div>
                <b>GreenHabitat</b>
                <span>Quản trị</span>
            </div>
        </Link>
    )
}
