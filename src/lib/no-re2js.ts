/*
 * Firestore ships a regular expression library for its "pipeline" queries, which this app doesn't use.
 * vite.config.ts swaps it for this, saving about 50 KB compressed. test/build.test.ts fails if a
 * Firebase update starts using it for anything else.
 */
export const RE2JS = {
  compile(_: string): never {
    throw new Error('re2js is left out of this build. See vite.config.ts.')
  },
}
