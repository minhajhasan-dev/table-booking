import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// vite.config.ts leaves re2js out of the website. These fail if that stops being safe.
const dist = 'node_modules/@firebase/firestore/dist'

test('Firestore still only needs re2js for pipeline text matching', () => {
  const file = readdirSync(dist).find((f) => /^common-.*\.esm\.js$/.test(f))!
  const code = readFileSync(`${dist}/${file}`, 'utf8')
  expect(code.match(/RE2JS\.\w+/g)).toEqual(['RE2JS.compile', 'RE2JS.compile', 'RE2JS.compile'])
})

test('the app doesn’t use pipelines', () => {
  const sources = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f))
  for (const f of sources) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/firestore\/pipelines|\.pipeline\(/)
})
