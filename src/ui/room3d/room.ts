import {
  AdditiveBlending, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, LineBasicMaterial,
  LineLoop, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, Sprite,
  SpriteMaterial, Vector3, WebGLRenderer, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { starterPlan as tables, type Table } from '../../../shared/restaurant'
import { fontsReady, type LandingStyle } from '../theme'
import { ball, hull, join, looks, picture, soft, tube, type Look } from './looks'

/*
 * The landing page's restaurant as a small 3D model. It stands on the same coordinates as the flat floor plan,
 * at 40 plan units to one model unit, so the two can never disagree about where a table is.
 */
export type RoomGuest = { name: string; state: 'booked' | 'seated' }
export type Room = {
  /** Redraws the room in a style, with these tables taken. */
  show: (style: LandingStyle, guests: Map<number, RoomGuest>) => void
  /** Where the visitor is in the story, from 0 to 4. Moves the camera and the sun. */
  scroll: (progress: number) => void
  /** Ambient movement: the bobbing, the steam, the drifting camera. */
  play: (on: boolean) => void
  dispose: () => void
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const at = (t: Table) => [(t.x - 400) / 40, (t.y - 210) / 40] as const

// Camera stops, one per scene. `view` is half the width of the room that should fit in the picture.
const stops = [
  { turn: -0.42, tilt: 0.92, view: 11.6, x: 0.4, z: 0.2 },
  { turn: 0.42, tilt: 1.08, view: 5.2, x: 5.9, z: 0.2 },
  { turn: 0.72, tilt: 0.8, view: 10.6, x: 0.2, z: 0 },
  { turn: -0.62, tilt: 1.02, view: 8.4, x: -0.9, z: 0.5 },
  { turn: -0.25, tilt: 0.88, view: 11.6, x: 0.2, z: 0.2 },
]

/** Lets the page answer taps and scrolls between two pieces of work. */
const breathe = () => new Promise<void>((ok) => setTimeout(ok))

/** A value that chases its target like a weight on a spring. Everything that pops, drops or lights up uses one. */
class Spring {
  value = 0; speed = 0; to = 0; wait = 0
  constructor(private stiff = 150, private damp = 15) {}
  aim(to: number, wait = 0) { if (to !== this.to) { this.to = to; this.wait = wait } }
  jump(to: number) { this.value = this.to = to; this.speed = this.wait = 0 }
  step(dt: number) {
    if (this.wait > 0) { this.wait -= dt; return true }
    this.speed += ((this.to - this.value) * this.stiff - this.speed * this.damp) * dt
    this.value += this.speed * dt
    if (Math.abs(this.speed) + Math.abs(this.to - this.value) > 0.002) return true
    this.value = this.to; this.speed = 0
    return false
  }
}

type Place = {
  group: Group; rise: Spring; lamp: Spring; light: Mesh; halo: Sprite; pool: Mesh; furniture: MeshLambertMaterial
  card: Sprite; cardUp: Spring; name?: string; people: { body: Mesh; sit: Spring }[]
}

/** Throws if the browser can't draw 3D well, so the caller can show the flat plan. `onSlow` reports a device that can't keep up. */
export function openRoom(host: HTMLElement, calm: boolean, onReady: () => void, onSlow: () => void): Room {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' })
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  renderer.toneMapping = NoToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  let ratio = Math.min(devicePixelRatio, 2)

  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, 1, 120), model = new Group()
  scene.add(model)
  const sky = new HemisphereLight('#ffffff', '#c8b89c', 1.9), sun = new DirectionalLight('#fff4de', 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(innerWidth < 800 ? 1024 : 2048, innerWidth < 800 ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 50 })
  sun.shadow.normalBias = 0.05; sun.shadow.radius = 3
  scene.add(sky, sun)

  const glow = soft('rgba(255,205,120,1)', 'rgba(255,170,60,0)')
  const puff = soft('rgba(255,255,255,.75)', 'rgba(255,255,255,0)')
  const shade = new Mesh(new PlaneGeometry(30, 18).rotateX(-Math.PI / 2).translate(0, -1.9, 0.5), new MeshBasicMaterial({ map: soft('rgba(8,28,34,.5)', 'rgba(8,28,34,0)'), transparent: true, depthWrite: false }))
  scene.add(shade)
  const solid = new MeshLambertMaterial({ vertexColors: true })
  const steam = Array.from({ length: 5 }, () => { const s = new Sprite(new SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); model.add(s); return s })
  // Rings on the water, around the deck only.
  const outline = new BufferGeometry().setFromPoints(hull().getPoints(24).map((p) => new Vector3(p.x, 0, -p.y)))
  const ripples = [0, 1, 2].map(() => { const l = new LineLoop(outline, new LineBasicMaterial({ color: '#0d3444', transparent: true })); l.position.y = -1.6; scene.add(l); return l })

  /* Each look is built the first time it is shown, then kept. */
  type Built = { group: Group; places: Map<number, Place> }
  const built = new Map<LandingStyle, Promise<Built>>()
  const words = (look: Look, text: string, card: boolean): Texture => picture(card ? 384 : 128, 128, (c) => {
    if (card) { c.fillStyle = look.card; c.beginPath(); c.roundRect(4, 4, 376, 120, 26); c.fill(); c.lineWidth = 7; c.strokeStyle = look.ink; c.stroke() }
    c.fillStyle = look.ink; c.font = look.font; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(text, card ? 192 : 64, 70, card ? 340 : 120)
  })
  async function build(style: LandingStyle): Promise<Built> {
    const look = looks[style], group = new Group(), places = new Map<number, Place>()
    look.room((geometry, material, shadow = 'cast') => {
      const m = new Mesh(geometry, material)
      m.castShadow = shadow === 'cast'; m.receiveShadow = true
      group.add(m)
      return m
    }, solid)
    await breathe()
    const bodies = look.people.map((colour, i) => join([[new CapsuleGeometry(0.2, 0.34, 4, 14).translate(0, 0.86, 0), colour], [ball(0.19, 0, 1.36), ['#e9c3a0', '#a86f4b', '#f0d2b6', '#6f4630'][i]]]))
    for (const t of tables) {
      await breathe()
      const [x, z] = at(t), spot = new Group(), furniture = solid.clone(), chair = join(look.chair()), seats = look.seats(t.seats)
      furniture.emissive.set('#ffab45')
      const geometry = mergeGeometries([join(look.table(t.seats)), ...seats.map((s) => chair.clone().rotateY(s.turn).translate(s.x, 0, s.z))])!
      const body = new Mesh(geometry, furniture)
      body.castShadow = body.receiveShadow = true
      const number = new Mesh(new PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2).translate(0, 0.99, 0.05), new MeshBasicMaterial({ map: words(look, String(t.no), false), transparent: true, depthWrite: false }))
      // The lamp every booking switches on.
      const light = new Mesh(join([[tube(0.13, 0.17, 0.07, 0, 0.04), look.ink], [ball(0.19, 0, 0.27), '#ffcf70']]), new MeshBasicMaterial({ vertexColors: true }))
      light.position.set(style === 'deck' ? 0.72 : 0.42, 0.98, style === 'deck' ? -0.35 : -0.42)
      const halo = new Sprite(new SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending }))
      halo.position.copy(light.position).y += 0.27
      const pool = new Mesh(new CircleGeometry(1, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending }))
      pool.position.y = 0.03
      const card = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false }))
      card.center.set(0.5, 0); card.renderOrder = 5
      const people = seats.slice(0, t.seats > 4 ? 5 : t.seats).map((s, i) => {
        const person = new Mesh(bodies[(i + t.no) % bodies.length], solid)
        person.position.set(s.x * 0.97, 0, s.z * 0.97); person.castShadow = true
        spot.add(person)
        return { body: person, sit: new Spring(130, 13) }
      })
      spot.position.set(x, 0, z)
      spot.add(body, number, pool, light, halo, card)
      group.add(spot)
      places.set(t.no, { group: spot, rise: new Spring(130, 14), lamp: new Spring(200, 13), light, halo, pool, furniture, card, cardUp: new Spring(170, 15), people })
    }
    return { group, places }
  }

  /* ---------- What is on show ---------- */

  let current: Built | undefined, wantedStyle: LandingStyle | undefined, shownStyle: LandingStyle | undefined, guests = new Map<number, RoomGuest>()
  const land = new Spring(70, 10)
  function seat(quick = false) {
    if (!current || !shownStyle) return
    for (const [no, p] of current.places) {
      const g = guests.get(no), wait = quick ? 0.25 : 0
      if (g && p.name !== g.name) {
        p.name = g.name
        p.card.material.map?.dispose(); p.card.material.map = words(looks[shownStyle], g.name, true); p.card.material.needsUpdate = true
      }
      p.lamp.aim(g ? 1 : 0, wait); p.cardUp.aim(g ? 1 : 0, g ? wait + 0.12 : 0)
      p.people.forEach(({ sit }, i) => sit.aim(g?.state === 'seated' ? 1 : 0, wait + i * 0.09))
    }
    if (calm) settle()
    wake()
  }
  function settle() {
    land.jump(land.to)
    current?.places.forEach((p) => [p.rise, p.lamp, p.cardUp, ...p.people.map((x) => x.sit)].forEach((s) => s.jump(s.to)))
  }
  async function show(style: LandingStyle, next: Map<number, RoomGuest>) {
    guests = next
    if (style === shownStyle) { wantedStyle = style; return seat() }
    if (style === wantedStyle) return
    wantedStyle = style
    await fontsReady(style) // the names are drawn into pictures, so the font has to be there first
    if (gone || wantedStyle !== style) return
    if (!built.has(style)) built.set(style, build(style))
    const next3d = await built.get(style)!
    if (gone || wantedStyle !== style) return
    const first = !current
    if (first) {
      // Prepare the graphics card a piece at a time. Doing it all in the first frame would freeze a slow phone.
      eased = progress; model.add(next3d.group); aim()
      await renderer.compileAsync(scene, camera)
      const pictures = new Set<Texture>()
      scene.traverse((o) => { const map = ((o as Mesh).material as MeshBasicMaterial | undefined)?.map; if (map) pictures.add(map) })
      for (const p of pictures) { await breathe(); if (gone) return; renderer.initTexture(p) }
      if (gone || wantedStyle !== style) { model.remove(next3d.group); return }
    } else model.remove(current!.group)
    current = next3d; shownStyle = style
    model.add(current.group)
    land.jump(0); land.to = 1
    for (const [no, p] of current.places) {
      for (const s of [p.lamp, p.cardUp, ...p.people.map((x) => x.sit)]) s.jump(0)
      p.rise.jump(0); p.rise.aim(1, 0.1 + (at(tables.find((t) => t.no === no)!)[0] + 8) * 0.03)
    }
    seat(true)
    if (first) { time = 0; onReady() }
  }

  /* ---------- Camera and light ---------- */

  let progress = 0, eased = -1
  // Seconds since the room appeared. The camera swings down from above as it opens.
  let time = 0, ambient = 0, moving = !calm
  const pointer = { x: 0, y: 0, ex: 0, ey: 0 }
  const day = new Color('#fff4de'), dusk = new Color('#ffa35c'), night = new Color('#b4c6ea'), tint = new Color()
  const skyDay = new Color('#ffffff'), skyNight = new Color('#93a6c4')

  function aim() {
    const i = Math.min(3, Math.floor(eased)), f = ease((eased - i - 0.12) / 0.76), a = stops[i], b = stops[i + 1], up = calm ? 1 : ease(time / 1.8)
    const turn = (mix(a.turn, b.turn, f) + Math.sin(ambient * 0.28) * 0.07 + pointer.ex * 0.13) * up - (1 - up) * 1.1
    const tilt = mix(0.3, mix(a.tilt, b.tilt, f) + pointer.ey * 0.06, up)
    const view = mix(16, mix(a.view, b.view, f), up)
    const slope = Math.tan((camera.fov * Math.PI) / 360), away = Math.max(view / (slope * camera.aspect), (view * 0.62) / slope)
    const x = mix(a.x, b.x, f) * up, z = mix(a.z, b.z, f) * up
    camera.position.set(x + Math.sin(turn) * Math.sin(tilt) * away, 0.6 + Math.cos(tilt) * away, z + Math.cos(turn) * Math.sin(tilt) * away)
    camera.lookAt(x, 0.6, z)

    const evening = ease((eased - 1.2) / 1), dark = ease((eased - 2.1) / 0.8)
    tint.copy(day).lerp(dusk, evening).lerp(night, dark)
    sun.color.copy(tint); sun.intensity = mix(mix(2.1, 1.9, evening), 0.75, dark)
    sun.position.set(mix(-9, 13, eased / 4), mix(18, 9, evening), 9)
    sky.color.copy(skyDay).lerp(skyNight, dark); sky.intensity = mix(1.9, 1.05, dark)
    return dark
  }

  let slowFrames = 0, frames = 0, spent = 0
  function draw(dt: number) {
    const c = current!, dark = aim()
    let busy = land.step(dt)
    model.scale.setScalar(mix(0.86, 1, land.value)); model.position.y = (1 - land.value) * -1.2
    const afloat = shownStyle === 'deck'
    model.rotation.z = afloat ? Math.sin(ambient * 0.9) * 0.008 : 0; model.rotation.x = afloat ? Math.sin(ambient * 0.7 + 1) * 0.006 : 0
    for (const p of c.places.values()) {
      for (const s of [p.rise, p.lamp, p.cardUp]) busy = s.step(dt) || busy
      p.group.scale.setScalar(Math.max(0.001, p.rise.value)); p.group.position.y = (1 - p.rise.value) * 1.6
      const lamp = clamp(p.lamp.value, 0.001, 1.3)
      p.light.scale.setScalar(lamp)
      p.halo.scale.setScalar(lamp * mix(1.1, 2.6, dark)); p.halo.material.opacity = clamp(lamp) * mix(0.55, 0.95, dark)
      p.pool.scale.setScalar(Math.max(0.001, lamp * 2.5)); (p.pool.material as MeshBasicMaterial).opacity = clamp(lamp) * mix(0.16, 0.6, dark)
      p.furniture.emissiveIntensity = clamp(lamp) * dark * 0.09
      const card = Math.max(0.001, p.cardUp.value)
      p.card.visible = p.cardUp.value > 0.01
      p.card.scale.set(1.86 * card, 0.62 * card, 1); p.card.position.y = 1.55 + (p.people[0].sit.to ? 0.35 : 0) + card * 0.15
      for (const { body, sit } of p.people) {
        busy = sit.step(dt) || busy
        body.visible = sit.value > 0.01
        body.scale.setScalar(clamp(sit.value, 0.001, 1.15)); body.position.y = Math.abs(1 - sit.value) * 1.8
      }
    }
    const [sx, sy] = looks[shownStyle!].steam
    steam.forEach((s, i) => {
      const age = (ambient * 0.22 + i / steam.length) % 1
      s.position.set(sx + Math.sin(age * 5 + i) * 0.22, sy + age * 2.1, 0)
      s.scale.setScalar(0.35 + age * 1.1); s.material.opacity = Math.sin(age * Math.PI) * 0.5
    })
    ripples.forEach((r, i) => {
      const age = (ambient * 0.09 + i / 3) % 1
      r.visible = afloat && land.value > 0.5
      r.scale.set(1 + age * 0.16, 1, 1 + age * 0.3)
      r.material.opacity = Math.sin(age * Math.PI) * 0.4; r.material.color.set(dark > 0.5 ? '#9cc7d2' : '#0d3444')
    })
    renderer.render(scene, camera)
    return busy
  }

  let handle = 0, last = 0, visible = true, gone = false
  function frame(now: number) {
    handle = 0
    if (gone || !current) return
    const gap = last ? (now - last) / 1000 : 0.016, dt = Math.min(gap, 0.033)
    last = now; time += dt
    if (moving) ambient += dt
    const chase = calm ? 1 : 1 - Math.exp(-dt * 5)
    if (eased < 0 || calm) eased = progress
    eased += (progress - eased) * chase
    pointer.ex += (pointer.x - pointer.ex) * chase; pointer.ey += (pointer.y - pointer.ey) * chase
    const busy = draw(dt) || Math.abs(progress - eased) > 0.001 || Math.abs(pointer.x - pointer.ex) + Math.abs(pointer.y - pointer.ey) > 0.002 || (!calm && time < 2.4)
    // Watch the first seconds. A device that can't keep up gets a simpler picture, then the flat plan.
    if (time > 0.5 && gap < 0.5) { frames++; spent += gap }
    if (frames === 50) {
      if (spent / frames > 0.045) {
        if (++slowFrames > 1) return onSlow()
        ratio = 1; renderer.shadowMap.enabled = false; sun.castShadow = false; size()
      }
      frames = spent = 0
    }
    if (visible && (moving || busy)) handle = requestAnimationFrame(frame)
    else last = 0
  }
  const wake = () => { if (!handle && visible && !gone) handle = requestAnimationFrame(frame) }
  function size() {
    const width = host.clientWidth, height = host.clientHeight
    if (!width || !height) return
    camera.aspect = width / height; camera.updateProjectionMatrix()
    renderer.setPixelRatio(ratio); renderer.setSize(width, height)
    wake()
  }
  const resized = new ResizeObserver(size), seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() })
  resized.observe(host); seen.observe(host)
  const look = (e: PointerEvent) => { if (e.pointerType === 'mouse' && moving) { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; wake() } }
  addEventListener('pointermove', look, { passive: true })
  canvas.addEventListener('webglcontextlost', onSlow)
  size()

  return {
    show: (style, next) => void show(style, next).catch((e) => { if (!gone) { console.error(e); onSlow() } }),
    scroll: (p) => { progress = clamp(p, 0, 4); wake() },
    play: (on) => { moving = on && !calm; if (!moving) pointer.x = pointer.y = 0; wake() },
    dispose: () => {
      gone = true
      cancelAnimationFrame(handle); resized.disconnect(); seen.disconnect(); removeEventListener('pointermove', look)
      canvas.removeEventListener('webglcontextlost', onSlow)
      const drop = (o: object) => {
        const { geometry, material } = o as Partial<Mesh>
        geometry?.dispose()
        for (const m of [material ?? []].flat()) { (m as MeshBasicMaterial).map?.dispose(); m.dispose() }
      }
      scene.traverse(drop); built.forEach((b) => void b.then(({ group }) => group.traverse(drop)))
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
    },
  }
}
