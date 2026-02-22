'use client'

import { useEffect, useState, useRef, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

function ProgressBarInner() {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const [isNavigating, setIsNavigating] = useState(false)
    const [progress, setProgress] = useState(0)
    const isInitialMount = useRef(true)

    // Trigger when route changes (page navigation finishes) - skip on initial mount/refresh
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false
            return
        }

        setIsNavigating(false)
        setProgress(100)

        const timeout = setTimeout(() => {
            setProgress(0)
        }, 400)

        return () => clearTimeout(timeout)
    }, [pathname, searchParams])

    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            // Only process left clicks
            if (e.button !== 0) return

            const target = (e.target as HTMLElement).closest('a[href]')
            if (!target) return

            const anchor = target as HTMLAnchorElement

            // Ignore if it has target="_blank" or download attribute
            if (anchor.target === '_blank' || anchor.hasAttribute('download')) return

            // Ignore modifier keys (open in new tab etc)
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return

            try {
                const url = new URL(anchor.href)

                // Ignore external links
                if (url.origin !== window.location.origin) return

                // Normalize pathnames by removing trailing slashes for comparison
                const currentPathname = window.location.pathname.replace(/\/$/, '') || '/'
                const targetPathname = url.pathname.replace(/\/$/, '') || '/'
                const currentSearch = window.location.search
                const targetSearch = url.search

                // Ignore if it's the exact same page and search params
                if (targetPathname === currentPathname && targetSearch === currentSearch) {
                    // If there's a different hash, let the browser handle the jump
                    if (url.hash && url.hash !== window.location.hash) {
                        return
                    }
                    e.preventDefault()
                    // Replicate standard Link behavior: scroll to top if not a hash link
                    if (!url.hash) {
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                    }
                    return
                }

                setIsNavigating(true)
                setProgress(15) // Start visible progress immediately
            } catch (error) {
                // Ignore invalid URLs
            }
        }

        document.addEventListener('click', handleClick, true)
        return () => {
            document.removeEventListener('click', handleClick, true)
        }
    }, [])

    useEffect(() => {
        let interval: NodeJS.Timeout

        if (isNavigating) {
            interval = setInterval(() => {
                setProgress(prev => {
                    if (prev >= 80) {
                        // Slowly inch towards 99% but never reach 100% until finished
                        return prev + (99 - prev) * 0.05
                    }
                    const inc = Math.max(1, (80 - prev) / 10)
                    return prev + inc
                })
            }, 100)
        }

        return () => {
            if (interval) clearInterval(interval)
        }
    }, [isNavigating])

    return (
        <>
            {progress > 0 && (
                <div
                    className="fixed top-0 left-0 w-full z-[9999] pointer-events-none transition-opacity duration-300"
                    style={{ opacity: progress === 100 ? 0 : 1 }}
                >
                    <div
                        className="h-[3px] bg-accent-cyan shadow-[0_0_10px_rgba(34,211,238,0.7)] transition-all ease-out duration-200"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}
        </>
    )
}

export default function TopProgressBar() {
    return (
        <Suspense fallback={null}>
            <ProgressBarInner />
        </Suspense>
    )
}
