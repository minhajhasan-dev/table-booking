import { Copy, Download, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageTitle, toast } from '../../ui/bits'
import { Link } from '../../ui/router'
import type { OwnerData } from './types'

export function Share({ rid, restaurant }: OwnerData) {
  const link = `${location.origin}/r/${rid}`
  const [code, setCode] = useState('')
  // The code maker is only downloaded on this page.
  useEffect(() => { void import('qrcode').then((q) => q.default.toDataURL(link, { width: 640, margin: 2 })).then(setCode, () => toast('Couldn’t make the QR code. Reload to try again.')) }, [link])
  async function copy() {
    try { await navigator.clipboard.writeText(link); toast('Booking link copied') } catch { toast('Your browser didn’t allow copying. Select the link instead.') }
  }
  return (
    <div className="max-w-[900px]">
      <PageTitle title="Share" note="Put your booking page where guests will find it." />
      <div className="grid gap-5 md:grid-cols-[1fr_280px]">
        <section className="card p-5 sm:p-6">
          <h2 className="brand mb-3">Your booking link</h2>
          <input className="field mb-3" readOnly aria-label="Booking link" value={link} onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-solid" onClick={copy}><Copy size={18} aria-hidden="true" />Copy link</button>
            <Link to={`/r/${rid}`} className="btn-quiet"><ExternalLink size={18} aria-hidden="true" />Preview your page</Link>
          </div>
          <p className="mt-4">Add it to your website, your social profiles and your map listing. Guests sign in, pick a table and it appears on your floor plan.</p>
        </section>
        <section className="card p-5 text-center sm:p-6">
          <h2 className="brand mb-3">QR code</h2>
          <div className="mx-auto mb-3 aspect-square w-full max-w-56 rounded-md bg-white">{code && <img src={code} alt={`QR code that opens the booking page for ${restaurant.name}`} />}</div>
          <a className="btn-quiet" href={code || undefined} download="booking-qr-code.png"><Download size={18} aria-hidden="true" />Download</a>
          <p className="mt-3 text-[15px]">Print it for the door or the menu.</p>
        </section>
      </div>
    </div>
  )
}
