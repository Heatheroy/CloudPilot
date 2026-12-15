import { Identity } from './lib/Identity.jsx'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AppProvider } from './store/AppContext.jsx'
import './styles.css'
import './workspace.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Identity><AppProvider>
      <App />
    </AppProvider></Identity>
  </React.StrictMode>,
)
