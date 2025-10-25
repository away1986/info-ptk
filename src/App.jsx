// src/App.jsx
import React from 'react';
import { Routes, Route } from 'react-router-dom';
import DashboardPertumbuhan from './DashboardPertumbuhan'; // Halaman dashboard
import LoginPage from './LoginPage'; // Halaman login
import AdminDashboard from './AdminDashboard'; // Halaman admin BARU
import ProtectedRoute from './ProtectedRoute'; // Penjaga BARU
import './App.css'; 

function App() {
  return (
    <div className="dashboard-app">
      <Routes>
        
        {/* Rute 1: Halaman Utama (Publik) */}
        <Route 
          path="/" 
          element={<DashboardPertumbuhan />} 
        />
        
        {/* Rute 2: Halaman Login (Publik) */}
        <Route 
          path="/login" 
          element={<LoginPage />} 
        />
        
        {/* Rute 3: Halaman Admin (Dilindungi) */}
        <Route 
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

      </Routes>
    </div>
  );
}

export default App;