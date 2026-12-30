import type { WatchSource } from 'vue'

/**
 * List-and-details screens stack the details under the list on a phone, so picking something
 * seems to do nothing. After a pick, scroll the details into view (below the sticky top bar).
 * Only on narrow screens, and only when the pick changes, not when the page first opens.
 */
export function useRevealOnPhone(source: WatchSource<unknown>, selector: string, maxWidth = 860) {
    watch(source, (value, old) => {
        if (!import.meta.client || value == null || value === old || !window.matchMedia(`(max-width: ${maxWidth}px)`).matches) return
        nextTick(() => {
            const el = document.querySelector<HTMLElement>(selector)
            if (!el) return
            const bar = document.querySelector<HTMLElement>('.sidebar')?.offsetHeight ?? 0
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - bar - 12, behavior: reduce ? 'auto' : 'smooth' })
        })
    })
}
