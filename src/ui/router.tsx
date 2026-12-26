import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'

const listeners = new Set<() => void>()
const changed = () => { here = location.pathname; listeners.forEach((l) => l()) }

// A page with unsaved changes asks before it is left.
let unsaved = false
export const guardLeaving = (on: boolean) => { unsaved = on }
export function mayLeave() {
  if (unsaved && !confirm('You have unsaved changes. Leave without saving?')) return false
  unsaved = false
  return true
}
addEventListener('beforeunload', (e) => { if (unsaved) e.preventDefault() })

let here = location.pathname
addEventListener('popstate', () => {
  if (location.pathname !== here && !mayLeave()) return history.pushState(null, '', here)
  const previous = document.querySelector('main h1')
  changed()
  focusHeading(previous)
})

/** Moves focus to the new page's heading once it is drawn, so screen readers announce where they are. */
function focusHeading(previous: Element | null) {
  let frames = 0
  const look = () => {
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading && heading !== previous) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    } else if (++frames < 120) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}
export const usePath = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => location.pathname)

/** `replace` is for redirects, which never ask and don't move focus. */
export function navigate(to: string, replace = false) {
  if (!replace && to !== here && !mayLeave()) return
  const previous = document.querySelector('main h1')
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  changed()
  scrollTo(0, 0)
  if (!replace) focusHeading(previous)
}

export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={to} {...rest} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return
      e.preventDefault()
      navigate(to)
    }} />
  )
}
