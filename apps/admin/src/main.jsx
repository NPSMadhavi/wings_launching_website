import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.jsx'
import { installAuthenticatedFetch } from './lib/authenticatedFetch.js'

const restoreFetch = installAuthenticatedFetch((import.meta.env.VITE_API_URL || '').replace(/\/$/, ''))
if (import.meta.hot) import.meta.hot.dispose(restoreFetch)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
