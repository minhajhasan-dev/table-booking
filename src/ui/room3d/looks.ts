import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry,
  IcosahedronGeometry, Mesh, MeshLambertMaterial, Path, RepeatWrapping, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace,
  TorusGeometry, type Material,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { LandingStyle } from '../theme'

const tau = Math.PI * 2

/* ---------- Building blocks ---------- */

type Part = [geometry: BufferGeometry, colour: string]
/** Joins coloured pieces into one mesh, so a table and its chairs cost one draw instead of twenty. */
export function join(parts: Part[]) {
  const pieces = parts.map(([g, colour]) => {
    const piece = g.index ? g.toNonIndexed() : g
    const { r, g: green, b } = new Color(colour)
    const count = piece.attributes.position.count
    const colours = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) colours.set([r, green, b], i * 3)
    piece.setAttribute('color', new BufferAttribute(colours, 3))
    return piece
  })
  const all = mergeGeometries(pieces)!
  pieces.forEach((p) => p.dispose())
  return all
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z)
export const tube = (top: number, bottom: number, h: number, x = 0, y = 0, z = 0, sides = 28) => new CylinderGeometry(top, bottom, h, sides).translate(x, y, z)
export const ball = (r: number, x = 0, y = 0, z = 0) => new SphereGeometry(r, 18, 14).translate(x, y, z)
const bush = (r: number, x = 0, y = 0, z = 0) => new IcosahedronGeometry(r, 1).rotateY(x * 7).translate(x, y, z)

export function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}
export const soft = (inner: string, outer: string) => picture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, inner); g.addColorStop(1, outer)
  c.fillStyle = g; c.fillRect(0, 0, 128, 128)
})

const pill = (w: number, d: number) => {
  const s = new Shape(), r = d / 2, x = w / 2 - r
  s.moveTo(-x, -r); s.lineTo(x, -r); s.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-x, r); s.absarc(-x, 0, r, Math.PI / 2, Math.PI * 1.5, false)
  return s
}
const block = (shape: Shape, height: number, y: number, bevel = 0.05) =>
  new ExtrudeGeometry(shape, { depth: height - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, y + bevel, 0)

export const hull = (scale = 1) => {
  const s = new Shape(), X = (x: number) => ((x - 400) / 40) * scale, Y = (y: number) => ((210 - y) / 40) * scale
  s.moveTo(X(70), Y(25)); s.lineTo(X(570), Y(25))
  s.bezierCurveTo(X(690), Y(32), X(755), Y(120), X(785), Y(210)); s.bezierCurveTo(X(755), Y(300), X(690), Y(388), X(570), Y(395))
  s.lineTo(X(70), Y(395)); s.quadraticCurveTo(X(30), Y(395), X(30), Y(350)); s.lineTo(X(30), Y(70)); s.quadraticCurveTo(X(30), Y(25), X(70), Y(25))
  return s
}
const plot = (w: number, d: number, r: number) => {
  const s = new Shape(), x = w / 2, y = d / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}

/* ---------- The three looks ---------- */

type Seat = { x: number; z: number; turn: number }
export type Look = {
  font: string; ink: string; card: string; people: string[]
  seats: (n: number) => Seat[]
  table: (n: number) => Part[]
  chair: () => Part[]
  room: (add: (g: BufferGeometry, m: Material, shadow?: 'cast' | 'catch') => Mesh, solid: Material) => void
  /** Where steam rises from, and how high the kitchen stands. */
  steam: [x: number, y: number]; kitchen: number
}
const ringOf = (n: number, r: number): Seat[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * tau + (n === 2 ? 0 : tau / n / 2)
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, turn: a }
})
const pots = (y: number): Part[] => [
  [tube(0.3, 0.26, 0.34, 0.1, y + 0.17), '#dfe7ea'], [tube(0.36, 0.3, 0.22, 1, y + 0.11, 0.25), '#c9d3d8'], [tube(0.24, 0.22, 0.42, 1.55, y + 0.21, -0.3), '#dfe7ea'],
  [box(0.7, 0.03, 0.09, 1.6, y + 0.2, 0.25), '#3a4a52'],
]

export const looks: Record<LandingStyle, Look> = {
  deck: {
    font: '700 84px "Sofia Sans Extra Condensed"', ink: '#0d3444', card: '#ffffff', people: ['#d9603b', '#2f7f93', '#f4f1e6', '#8fb7bd'],
    seats: (n) => Array.from({ length: n }, (_, i) => {
      const side = n / 2, back = i >= side
      return { x: ((i % side) - (side - 1) / 2) * 0.72, z: back ? -1.12 : 1.12, turn: back ? Math.PI : 0 }
    }),
    table: () => [[box(2.2, 0.12, 1.45, 0, 0.92), '#ffffff'], [box(2.28, 0.07, 1.53, 0, 0.84), '#0d3444'], [tube(0.09, 0.09, 0.8, 0, 0.42), '#0d3444'], [tube(0.42, 0.48, 0.07, 0, 0.04), '#0d3444']],
    chair: () => [[box(0.52, 0.09, 0.5, 0, 0.5), '#0d3444'], [box(0.52, 0.5, 0.08, 0, 0.78, 0.23), '#0d3444'], [box(0.4, 0.46, 0.38, 0, 0.23), '#24505f']],
    room: (add, solid) => {
      add(join([[block(hull(), 1.5, -1.62, 0.12), '#0d3444'], [block(hull(1.004), 0.16, -0.72, 0.03), '#f5ad1b']]), solid, 'cast')
      const planks = picture(256, 256, (c) => {
        c.fillStyle = '#ecd9b4'; c.fillRect(0, 0, 256, 256)
        for (let i = 0; i < 4; i++) {
          c.fillStyle = ['#e8d3aa', '#efdfbd', '#ead6b0', '#f1e2c3'][i]; c.fillRect(0, i * 64, 256, 62)
          c.fillStyle = '#cdb383'; c.fillRect(0, i * 64 + 62, 256, 2); c.fillRect((i * 101) % 256, i * 64, 2, 62)
        }
      })
      planks.wrapS = planks.wrapT = RepeatWrapping; planks.repeat.set(0.25, 0.42)
      add(new ShapeGeometry(hull(0.99), 20).rotateX(-Math.PI / 2).translate(0, 0.005, 0), new MeshLambertMaterial({ map: planks }), 'catch')
      const rail = hull(); rail.holes.push(new Path(hull(0.965).getPoints(20)))
      add(join([[block(rail, 0.5, -0.12, 0.03), '#0d3444']]), solid, 'cast')
      add(join([
        [block(pill(7.1, 2), 0.95, 0, 0.06).translate(-1.06, 0, 0), '#0d3444'], [block(pill(6.8, 1.7), 0.07, 0.94, 0.02).translate(-1.06, 0, 0), '#e8eff0'],
        ...pots(1), [tube(0.62, 0.68, 2.1, -3.6, 1.95), '#f5ad1b'], [tube(0.645, 0.655, 0.36, -3.6, 2.5), '#ffffff'], [tube(0.66, 0.62, 0.16, -3.6, 3.05), '#0d3444'],
      ]), solid, 'cast')
      // A flag at the bow and two life rings on the rail.
      add(join([[tube(0.05, 0.06, 2.6, 8.9, 1.2), '#0d3444'], [box(1, 0.55, 0.04, 8.36, 2.2), '#f5ad1b'],
        [new TorusGeometry(0.36, 0.11, 8, 20).translate(-3, -0.1, 4.82), '#ffffff'], [new TorusGeometry(0.36, 0.11, 8, 20).translate(2, -0.1, 4.82), '#ffffff']]), solid, 'cast')
    },
    steam: [-3.6, 3.2], kitchen: 1.02,
  },
  garden: {
    font: '700 66px Gabarito', ink: '#163d2a', card: '#ffffff', people: ['#ff8b3d', '#f6d04d', '#ffffff', '#c65b8a'],
    seats: (n) => ringOf(n, 1.42),
    table: (n) => {
      const petals = n > 4 ? 6 : n > 2 ? 4 : 3
      return [
        ...Array.from({ length: petals }, (_, i): Part => [tube(0.5, 0.46, 0.12, Math.sin((i / petals) * tau) * 0.6, 0.86, Math.cos((i / petals) * tau) * 0.6), '#ffffff']),
        [tube(0.62, 0.6, 0.15, 0, 0.87), '#ffffff'], [tube(0.12, 0.17, 0.8, 0, 0.42), '#1d5438'], [tube(0.45, 0.5, 0.07, 0, 0.04), '#1d5438'],
      ]
    },
    chair: () => [[tube(0.29, 0.25, 0.12, 0, 0.5), '#1d5438'], [tube(0.07, 0.12, 0.45, 0, 0.24), '#8a5a34']],
    room: (add, solid) => {
      add(join([[block(plot(19.4, 9.9, 0.9), 1.1, -1.15, 0.08), '#7b5233'], [block(plot(19.5, 10, 0.92), 0.22, -0.22, 0.05), '#7fae4f']]), solid, 'cast')
      const lawn = picture(256, 256, (c) => { c.fillStyle = '#a9cb78'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#b4d485'; c.fillRect(0, 0, 128, 256) })
      lawn.wrapS = lawn.wrapT = RepeatWrapping; lawn.repeat.set(0.3, 0.3)
      add(new ShapeGeometry(plot(19.3, 9.8, 0.85), 10).rotateX(-Math.PI / 2).translate(0, 0.005, 0), new MeshLambertMaterial({ map: lawn }), 'catch')
      const green: Part[] = []
      for (let i = 0; i < 25; i++) {
        const x = -9 + i * 0.75, wobble = Math.sin(i * 12.9) * 0.08
        green.push([bush(0.42 + wobble, x, 0.24, -4.62), i % 3 ? '#2f7a4d' : '#3f8f5a'], [bush(0.25 + wobble / 2, x, 0.12, 4.68), i % 2 ? '#2f7a4d' : '#3f8f5a'])
        if (i % 4 === 1) green.push([ball(0.12, x, 0.66, -4.45), '#ff8b3d'], [ball(0.09, x + 0.3, 0.38, 4.68), '#f6d04d'])
      }
      for (const [x, z, s] of [[8.6, -3.7, 1.2], [9, 3.6, 0.9], [-9, -3.9, 1.05]]) {
        green.push([tube(0.12 * s, 0.17 * s, 1.5 * s, x, 0.75 * s, z), '#8a5a34'], [bush(0.95 * s, x, 2.05 * s, z), '#3f8f5a'], [bush(0.65 * s, x + 0.45 * s, 2.6 * s, z + 0.2), '#58a86c'])
      }
      add(join(green), solid, 'cast')
      add(join([[block(pill(6.5, 1.9), 0.95, 0, 0.06).translate(-1.1, 0, 0), '#163d2a'], [block(pill(6.2, 1.6), 0.07, 0.94, 0.02).translate(-1.1, 0, 0), '#f3f9e3'], ...pots(1),
        [box(1.3, 0.3, 0.8, -3.2, 1.15), '#8a5a34'], [bush(0.3, -3.55, 1.45), '#58a86c'], [bush(0.32, -3.1, 1.48, 0.1), '#3f8f5a'], [ball(0.16, -2.75, 1.42, -0.1), '#d9482b'], [ball(0.16, -2.9, 1.42, 0.25), '#d9482b']]), solid, 'cast')
    },
    steam: [0.1, 1.6], kitchen: 1.02,
  },
  paper: {
    font: '700 92px Caveat', ink: '#4a1019', card: '#ffffff', people: ['#c2272d', '#2a7145', '#e8c39a', '#4a1019'],
    seats: (n) => ringOf(n, 1.45),
    table: () => [[tube(1.02, 1.02, 0.08, 0, 0.92, 0, 40), '#ffffff'], [tube(1.0, 1.1, 0.5, 0, 0.65, 0, 14), '#f4f1ef'], [tube(1.105, 1.115, 0.06, 0, 0.42, 0, 14), '#c2272d'], [tube(0.1, 0.12, 0.6, 0, 0.3), '#4a1019']],
    chair: () => [[tube(0.29, 0.29, 0.08, 0, 0.5), '#8c3a2b'], [new TorusGeometry(0.27, 0.045, 8, 16, Math.PI).translate(0, 0.62, 0.25), '#8c3a2b'], [tube(0.045, 0.045, 0.5, -0.27, 0.6, 0.25, 8), '#8c3a2b'], [tube(0.045, 0.045, 0.5, 0.27, 0.6, 0.25, 8), '#8c3a2b'], [tube(0.16, 0.24, 0.46, 0, 0.23), '#6f2b20']],
    room: (add, solid) => {
      const check = picture(128, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c2272d73'; c.fillRect(0, 0, 64, 128); c.fillRect(0, 0, 128, 64) })
      check.wrapS = check.wrapT = RepeatWrapping; check.repeat.set(1.1, 1.1)
      add(join([[block(plot(20, 10.5, 0.4), 0.5, -0.56, 0.06), '#d98a8e']]), solid, 'cast')
      add(new ShapeGeometry(plot(20, 10.5, 0.4), 8).rotateX(-Math.PI / 2).translate(0, -0.05, 0), new MeshLambertMaterial({ map: check }), 'catch')
      add(join([[box(18.6, 0.05, 9.2, 0, -0.02), '#fdfcfa']]), solid, 'catch')
      add(join([[box(6.5, 0.95, 1.9, -1.1, 0.48), '#7a1826'], [box(6.7, 0.08, 2.05, -1.1, 0.98), '#fff6ee'], ...pots(1.02),
        [tube(0.13, 0.17, 0.62, -3.3, 1.33), '#2a7145'], [tube(0.05, 0.06, 0.3, -3.3, 1.75), '#2a7145'], [tube(0.13, 0.17, 0.62, -2.8, 1.33, 0.3), '#4a1019'], [tube(0.05, 0.06, 0.3, -2.8, 1.75, 0.3), '#4a1019']]), solid, 'cast')
      // Crayons left on the tablecloth.
      const crayon = (colour: string, x: number, z: number, turn: number): Part[] => [
        [new CylinderGeometry(0.27, 0.27, 2.6, 16).rotateZ(Math.PI / 2).rotateY(turn).translate(x, 0.25, z), colour],
        [new CylinderGeometry(0.28, 0.28, 1.7, 16).rotateZ(Math.PI / 2).rotateY(turn).translate(x, 0.25, z), '#fff3e0'],
        [new ConeGeometry(0.22, 0.5, 16).rotateZ(-Math.PI / 2).translate(1.5, 0, 0).rotateY(turn).translate(x, 0.25, z), colour],
      ]
      add(join([...crayon('#c2272d', 7.4, 4.2, 0.25), ...crayon('#2a7145', 8.7, -3.4, 1.2)]), solid, 'cast')
    },
    steam: [0.1, 1.6], kitchen: 1.03,
  },
}
