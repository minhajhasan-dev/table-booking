import type { Custom, FontId, StyleId } from '../../shared/restaurant'

/** 'app' is the product's own look. The others dress the pages guests see. */
export type Theme = StyleId | 'app'

/** The landing page's 3D room is built for the first three. */
export const landingStyles = ['deck', 'garden', 'paper'] as const
export type LandingStyle = (typeof landingStyles)[number]

// Colours and type live in index.css; the drawing of each room in planLooks.tsx.
export const styles: Record<StyleId, { label: string; note: string }> = {
  deck: { label: 'Deck plan', note: 'Harbour blues and tall type. For seafood and waterside rooms.' },
  garden: { label: 'Kitchen garden', note: 'Leaf greens and round shapes. For produce-led kitchens.' },
  paper: { label: 'Paper tablecloth', note: 'Claret, check cloth and crayon. For neighbourhood bistros.' },
  paris: { label: 'Paris brasserie', note: 'Bottle green, brass and a tiled floor. For all-day brasseries.' },
  trattoria: { label: 'Italian trattoria', note: 'Terracotta, basil and tomato. For family Italian kitchens.' },
  taverna: { label: 'Greek taverna', note: 'Whitewash and Aegean blue. For Greek and seaside cooking.' },
  pub: { label: 'British pub', note: 'Dark oak, burgundy and gold. For pubs and gastropubs.' },
  diner: { label: 'American diner', note: 'Teal, cherry red and a chequered floor. For diners and grills.' },
}

export const typefaces: Record<FontId, { label: string; family: string; weight: number }> = {
  sofia: { label: 'Sofia', family: "'Sofia Sans Extra Condensed'", weight: 700 },
  gabarito: { label: 'Gabarito', family: "'Gabarito'", weight: 700 },
  yeseva: { label: 'Yeseva', family: "'Yeseva One'", weight: 400 },
  limelight: { label: 'Limelight', family: "'Limelight'", weight: 400 },
  bodoni: { label: 'Bodoni', family: "'Bodoni Moda'", weight: 700 },
  marcellus: { label: 'Marcellus', family: "'Marcellus'", weight: 400 },
  alfa: { label: 'Alfa Slab', family: "'Alfa Slab One'", weight: 400 },
  pacifico: { label: 'Pacifico', family: "'Pacifico'", weight: 400 },
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const light = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** Black or white, whichever reads better on a colour. One of them always passes 4.5 to 1. */
export const readable = (hex: string) => (light(hex) > 0.179 ? '#000000' : '#ffffff')
/** Page colours are mixed with white until they are pale enough for dark text and white fields. */
function pale(hex: string) {
  let c = rgb(hex)
  const text = () => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  while (light(text()) < 0.62) c = c.map((v) => v + (255 - v) * 0.15)
  return text()
}
const isColour = (c?: string): c is string => !!c && /^#[0-9a-fA-F]{6}$/.test(c)

/** The CSS an owner's own choices add on top of a style. */
export function ownLook(custom?: Custom) {
  const vars: Record<string, string> = {}, parts: string[] = []
  if (isColour(custom?.page)) {
    const page = pale(custom.page)
    Object.assign(vars, { '--ground': page, '--ink': '#14202b', '--surface': '#ffffff' })
  }
  if (isColour(custom?.panel)) { parts.push('panel'); Object.assign(vars, { '--panel': custom.panel, '--panel-ink': readable(custom.panel) }) }
  if (isColour(custom?.button)) { parts.push('button'); Object.assign(vars, { '--go': custom.button, '--go-ink': readable(custom.button) }) }
  const face = custom?.font && typefaces[custom.font]
  if (face) {
    const type = (size: string) => `${face.weight} ${size} ${face.family}, serif`
    Object.assign(vars, { '--display': type('clamp(32px, 4.4vw, 44px)/1.1'), '--brand': type('26px/1.25') })
  }
  return { vars, parts: parts.join(' ') || undefined }
}

const fonts: Record<Theme, string[]> = {
  app: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '700 30px "Sofia Sans Extra Condensed"'],
  deck: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '700 30px "Sofia Sans Extra Condensed"'],
  garden: ['400 17px Gabarito', '700 17px Gabarito'],
  paper: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '400 30px "Yeseva One"', '700 30px Caveat'],
  paris: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '400 30px Limelight'],
  trattoria: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '700 30px "Bodoni Moda"'],
  taverna: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '400 30px Marcellus'],
  pub: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '400 30px "Alfa Slab One"'],
  diner: ['400 17px "Sofia Sans"', '700 17px "Sofia Sans"', '400 30px Pacifico'],
}
/** Waits for a look's fonts, but never long. Text drawn in a stand-in font would jump when the real one lands. */
export const fontsReady = (theme: Theme, custom?: Custom) => {
  const face = custom?.font && typefaces[custom.font]
  const wanted = [...fonts[theme], ...(face ? [`${face.weight} 30px ${face.family}`] : [])]
  // Latin sample text with no space: every subset claims the space, so loading without text fetches them all.
  return Promise.race([Promise.all(wanted.map((f) => document.fonts.load(f, 'Ag0'))), new Promise((ok) => setTimeout(ok, 700))])
}

let latest = ''
let applied: string[] = []
/** Dresses the whole page. */
export async function setTheme(next: Theme, custom?: Custom) {
  const key = next + JSON.stringify(custom ?? {})
  latest = key
  const html = document.documentElement
  if (html.dataset.style !== next || custom) await fontsReady(next, custom)
  if (latest !== key) return
  const { vars, parts } = ownLook(custom)
  applied.forEach((name) => html.style.removeProperty(name))
  applied = Object.keys(vars)
  for (const [name, value] of Object.entries(vars)) html.style.setProperty(name, value)
  if (parts) html.dataset.custom = parts
  else delete html.dataset.custom
  html.dataset.style = next
}
