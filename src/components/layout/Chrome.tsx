'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { useShop } from './Providers'
import { Icon } from '@/components/ui/Sprite'

/** Reveal-on-scroll effect – re-runs on every page change */
export function Reveal() {
    const pathname = usePathname(),
        params = useSearchParams()
    useEffect(() => {
        const els = document.querySelectorAll('.reveal:not(.is-in)')
        if (!('IntersectionObserver' in window)) {
            els.forEach((e) => e.classList.add('is-in'))
            return
        }
        const io = new IntersectionObserver(
            (es) =>
                es.forEach((en) => {
                    if (en.isIntersecting) {
                        en.target.classList.add('is-in')
                        io.unobserve(en.target)
                    }
                }),
            { rootMargin: '0px 0px -8% 0px' },
        )
        const scan = () =>
            document.querySelectorAll('.reveal:not(.is-in)').forEach((e) => io.observe(e))
        scan()
        const mo = new MutationObserver(scan)
        mo.observe(document.body, { childList: true, subtree: true })
        return () => {
            io.disconnect()
            mo.disconnect()
        }
    }, [pathname, params])
    return null
}

export function Fab() {
    const { settings: s } = useShop()
    const zalo = (s.zalo || '').replace(/\D/g, '')
    const tel = (s.hotline || '').replace(/\s/g, '')
    if (!zalo && !tel) return null
    return (
        <div className="fab">
            {zalo && (
                <a
                    className="fab__btn fab__btn--zalo"
                    href={`https://zalo.me/${zalo}`}
                    target="_blank"
                    rel="noopener"
                    aria-label="Chat Zalo"
                >
                    Zalo
                </a>
            )}
            {tel && (
                <a className="fab__btn" href={`tel:${tel}`} aria-label={`Gọi hotline ${s.hotline}`}>
                    <Icon name="phone" className="" />
                </a>
            )}
        </div>
    )
}
