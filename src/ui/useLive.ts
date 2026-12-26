import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

export function useMedia(query: string) {
  const subscribe = useCallback((cb: () => void) => {
    const m = matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }, [query])
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}

/** Subscribes while mounted. `value` is undefined until the first answer. `keep` shows the old value while resubscribing. */
export function useLive<T>(subscribe: (onChange: (v: T) => void, onError: (e: unknown) => void) => () => void, deps: unknown[], keep = false) {
  const [state, setState] = useState<{ value?: T; error?: unknown }>({})
  useEffect(() => {
    if (!keep) setState({})
    return subscribe((value) => setState({ value }), (error) => { console.error(error); setState((s) => ({ ...s, error })) })
  }, deps)
  return state
}

/** The time now, redrawn every half minute so screens left open keep up with the clock. */
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}
