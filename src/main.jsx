// src/main.jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom' // <-- IMPORT INI
import App from './App.jsx'
import './index.css' // Pastikan index.css sudah Anda perbaiki

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter> {/* <-- BUNGKUS APP DENGAN INI */}
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)