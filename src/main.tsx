import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/dm-sans'
import './design/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import { startAutosave } from './storage/autosave.ts'

const root = document.getElementById('root')
if (!root) throw new Error('DrawAir: the #root element is missing from index.html.')

// Brings back the drawing and text from the last visit, then keeps them saved.
startAutosave()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
