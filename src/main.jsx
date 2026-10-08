import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './lib/AuthContext.jsx'
import { registerSW } from 'virtual:pwa-register'

// Registra o PWA em segundo plano para não atrasar a primeira tela
if ('requestIdleCallback' in window) {
  requestIdleCallback(() => registerSW({ immediate: true }));
} else {
  setTimeout(() => registerSW({ immediate: true }), 1500);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)