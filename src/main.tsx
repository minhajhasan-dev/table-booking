import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/sofia-sans/400.css'
import '@fontsource/sofia-sans/700.css'
import '@fontsource/sofia-sans-extra-condensed/700.css'
import '@fontsource/gabarito/400.css'
import '@fontsource/gabarito/700.css'
import '@fontsource/caveat/700.css'
import '@fontsource/yeseva-one/400.css'
import '@fontsource/limelight/400.css'
import '@fontsource/bodoni-moda/700.css'
import '@fontsource/marcellus/400.css'
import '@fontsource/alfa-slab-one/400.css'
import '@fontsource/pacifico/400.css'
import './index.css'
import { Landing } from './pages/Landing'
import { usePath } from './ui/router'
import { fontsReady, landingStyles } from './ui/theme'

// Firebase is only downloaded once someone opens the app, which keeps the landing page quick.
const App = lazy(() => import('./pages/App'))

const Root = () =>
  usePath() === '/' ? <Landing /> : <Suspense fallback={<div className="min-h-[200vh]" />}><App /></Suspense>

// Draw the first screen in its real fonts, then fetch the other looks' fonts while nobody is waiting.
document.documentElement.dataset.style = location.pathname === '/' ? 'deck' : 'app'
await fontsReady(location.pathname === '/' ? 'deck' : 'app')
createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
if (location.pathname === '/') setTimeout(() => landingStyles.forEach((s) => void fontsReady(s)), 2500)
