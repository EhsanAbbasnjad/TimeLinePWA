import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/vazirmatn'
import './styles/studio.css'
import { App } from './pages/App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
