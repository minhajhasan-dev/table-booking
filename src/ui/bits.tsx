import { X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

type DialogProps = { open: boolean; onClose: () => void; label: string; children: React.ReactNode }

/** Opens above the page, so nothing underneath moves. Escape and the backdrop close it. */
export function Dialog({ open, onClose, label, children, className = 'sheet' }: DialogProps & { className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (open && !ref.current!.open) ref.current!.showModal()
    if (!open) ref.current!.close()
  }, [open])
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={(e) => { if (e.target === ref.current) onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      {open && children}
    </dialog>
  )
}

/** A panel from the side, or from the bottom on a phone. */
export const Drawer = ({ title, children, ...rest }: Omit<DialogProps, 'label'> & { title: string }) => (
  <Dialog {...rest} label={title} className="drawer">
    <div className="mb-4 flex items-start gap-3">
      <h2 className="brand mr-auto min-w-0 break-words">{title}</h2>
      <button type="button" className="btn-icon shrink-0" onClick={rest.onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button>
    </div>
    {children}
  </Dialog>
)

/** Asks once more before anything that can't be undone. */
export function Confirm({ children, question, yes, onYes, className = 'btn-quiet', disabled }: {
  children: React.ReactNode; question: string; yes: string; onYes: () => void; className?: string; disabled?: boolean
}) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>{children}</button>
      <Dialog open={asking} onClose={() => setAsking(false)} label={question}>
        <p className="brand mb-5">{question}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-solid" onClick={() => { setAsking(false); onYes() }}>{yes}</button>
          <button type="button" className="btn-quiet" onClick={() => setAsking(false)}>Go back</button>
        </div>
      </Dialog>
    </>
  )
}

let note = ''
let timer: ReturnType<typeof setTimeout>
const listeners = new Set<() => void>()
const tell = (text: string) => { note = text; listeners.forEach((l) => l()) }
/** A short message that floats over the page. */
export function toast(text: string) {
  clearTimeout(timer)
  tell(text)
  timer = setTimeout(() => tell(''), 6000)
}
export function Toasts() {
  const text = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => note)
  return <div role="alert">{text && <p className="toast">{text}</p>}</div>
}

export const PageTitle = ({ title, note, children }: { title: string; note?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
    <div className="mr-auto min-w-0">
      <h1 className="display">{title}</h1>
      {note && <p className="mt-1">{note}</p>}
    </div>
    {children}
  </div>
)

export const Loading = ({ text = 'Setting the tables…' }) => <p role="status" className="py-16 text-center text-lg">{text}</p>

export function Footer({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="mx-auto w-full max-w-[1360px] px-4 py-8 text-[15px] sm:px-6">
      <p className="max-w-[70ch]">
        Built by <a className="py-3.5 underline" href="https://minhajhasan.com">Minhajul Hasan</a>. {children}
      </p>
    </footer>
  )
}

export const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)
