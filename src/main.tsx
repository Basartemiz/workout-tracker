import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import App from './App'
import { SettingsProvider } from './settings'
import './styles.css'

// Ask the browser not to clear our IndexedDB data when the device is low on storage.
navigator.storage?.persist?.()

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
