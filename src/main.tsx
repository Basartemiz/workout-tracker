import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import App from './App'
import { translate } from './i18n'
import { loadSettings, SettingsProvider } from './settings'
import { saveSourceFromLink, syncFromSource } from './sync'
import './styles.css'

// Ask the browser not to clear our IndexedDB data when the device is low on storage.
navigator.storage?.persist?.()

// Follow the program source (see sync.ts): check it at every launch, and once a day while the app stays open.
saveSourceFromLink()
const checkSource = () =>
  syncFromSource()
    .then((applied) => applied && showToast(translate(loadSettings().language, 'programUpdated')))
    .catch(console.warn) // e.g. offline: it is checked again next time
checkSource()
setInterval(checkSource, 24 * 60 * 60 * 1000)

/** A short message at the bottom of the screen that goes away by itself. */
function showToast(text: string) {
  const toast = Object.assign(document.createElement('div'), { className: 'toast', textContent: text })
  document.body.append(toast)
  setTimeout(() => toast.remove(), 3000)
}

// HashRouter (#/weight, #/settings, ...) works on any static host, including GitHub Pages sub-folders.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </SettingsProvider>
  </StrictMode>,
)
