// src/ProtectedRoute.jsx
import React, { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { Navigate } from 'react-router-dom';

function ProtectedRoute({ children }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Cek sesi yang sedang aktif
    const fetchSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      setLoading(false);
    };

    fetchSession();

    // Dengar perubahan status auth (jika user logout di tab lain)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      }
    );

    return () => subscription.unsubscribe(); // Cleanup
  }, []);

  if (loading) {
    return <div>Memeriksa status login...</div>; // Tampilkan loading
  }

  if (!session) {
    // Jika TIDAK ada sesi (belum login), lempar ke /login
    return <Navigate to="/login" replace />;
  }

  // Jika ADA sesi (sudah login), tampilkan 'children' (Halaman Admin)
  return children;
}

export default ProtectedRoute;