import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider,
  GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type AuthError, type User,
} from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { eraseEverything } from './store'

const env = import.meta.env
const local = env.MODE === 'emulator'
// From .env. These values are public by design. firestore.rules does the protecting.
const app = initializeApp(
  local
    ? { apiKey: 'local', projectId: 'demo-table-booking', authDomain: 'localhost' }
    : {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      },
)

// App Check proves that requests come from this website. It has to start before Firestore and sign-in do.
export const guarded = !local && !!env.VITE_RECAPTCHA_SITE_KEY
if (guarded) {
  // reCAPTCHA doesn't accept localhost, so `npm run dev` uses a registered token from .env.development.local.
  if (import.meta.env.DEV) Object.assign(self, { FIREBASE_APPCHECK_DEBUG_TOKEN: import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN || true })
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true })
}

export const db = getFirestore(app)
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })

// `npm run dev:local` uses the local emulators and never touches the live project.
if (local) {
  const [host, port] = import.meta.env.VITE_FIRESTORE.split(':')
  connectFirestoreEmulator(db, host, Number(port))
  connectAuthEmulator(auth, `http://${import.meta.env.VITE_AUTH}`, { disableWarnings: true })
}

export type Person = { uid: string; name: string; email: string; password: boolean }
const person = (u: User): Person => ({
  uid: u.uid, name: u.displayName ?? '', email: u.email ?? '', password: !u.providerData.some((p) => p.providerId === 'google.com'),
})

// A new email account exists for a moment before its name is saved. Wait for the name.
let naming = false
let announce = (_: Person | null) => {}
export function watchPerson(onChange: (p: Person | null) => void) {
  announce = onChange
  return onAuthStateChanged(auth, (u) => { if (!naming) onChange(u && person(u)) })
}

const google = new GoogleAuthProvider()
google.setCustomParameters({ prompt: 'select_account' })
const backedOut = (e: unknown) => ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes((e as AuthError).code)

/** Signs in, or signs up if this Google account is new. */
export async function signInWithGoogle() {
  try {
    await signInWithPopup(auth, google, browserPopupRedirectResolver)
  } catch (e) {
    if (!backedOut(e)) throw e
  }
}
export async function signUp(name: string, email: string, password: string) {
  naming = true
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password)
    // The account works without a name, so a failure here shouldn't lose the sign-up.
    await updateProfile(user, { displayName: name.trim() }).catch(console.error)
    announce(person(user))
  } finally {
    naming = false
  }
}
export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password)
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)
export const leave = () => signOut(auth)

/** Firebase asks for a fresh sign-in before an account can be deleted. Returns false if the person backs out. */
export async function eraseAccount(started: () => void, password?: string) {
  const user = auth.currentUser!
  try {
    if (password) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password))
    else await reauthenticateWithPopup(user, google, browserPopupRedirectResolver)
  } catch (e) {
    if (backedOut(e)) return false
    throw e
  }
  started()
  await eraseEverything(db, user.uid)
  await deleteUser(user)
  return true
}
