// src/LoginPage.jsx
import React, { useState } from 'react';
import { supabase } from './supabaseClient';
import { useNavigate } from 'react-router-dom';
import logoImage from './assets/logo-info-ptk2.png'; // <-- Pastikan path ini benar

// --- Style untuk Halaman Login (Tema Gelap) ---
const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: '#242424', // <-- Latar Belakang Gelap
  },
  formWrapper: {
    padding: '40px',
    background: '#3f3f3f', // <-- Box Form Sedikit Lebih Terang
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)', // Shadow lebih gelap
    width: '100%',
    maxWidth: '400px',
    textAlign: 'center', // <-- Rata tengah untuk logo
  },
  // Hapus style title, kita ganti logo
  logo: { // <-- Style untuk Logo
      maxWidth: '200px', // Atur lebar maksimum logo Anda
      height: 'auto',
      marginBottom: '25px', // Jarak ke bawah
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  input: {
    padding: '12px',
    fontSize: '16px',
    border: '1px solid #555', // <-- Border lebih terang
    borderRadius: '4px',
    background: '#505050', // <-- Background input
    color: '#eee', // <-- Warna teks input
  },
  inputPlaceholder: { // Placeholder butuh trik CSS tersendiri jika ingin diubah warnanya
    color: '#aaa',
  },
  button: {
    padding: '12px',
    fontSize: '16px',
    fontWeight: 'bold',
    color: 'white',
    background: '#007bff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  buttonDisabled: {
    background: '#6c757d', // Abu-abu Vercel
    cursor: 'not-allowed',
  },
  error: {
    color: '#ff4d4d', // Merah terang
    textAlign: 'center',
    fontSize: '14px',
    marginTop: '10px',
  },
  infoText: { // Style untuk teks di bawah logo
    textAlign: 'center',
    color: '#ccc', // Warna teks abu-abu terang
    marginBottom: '20px',
  }
};
// --- Akhir Style ---

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate('/admin'); // Redirect ke admin jika sukses
    } catch (error) {
      console.error('Error login:', error.message);
      setError('Email atau Password salah. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.formWrapper}>
        {/* === GANTI TULISAN DENGAN LOGO === */}
        <img src={logoImage} alt="Info PTK Logo" style={styles.logo} />
        <p style={styles.infoText}> {/* Tambahkan style untuk teks ini */}
          Masuk untuk mengelola data
        </p>
        {/* === AKHIR PERUBAHAN === */}

        {error && <p style={styles.error}>{error}</p>}

        <form onSubmit={handleLogin} style={styles.form}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            required
            // Note: styling placeholder directly via inline style is tricky
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            required
          />
          <button
            type="submit"
            style={{
              ...styles.button,
              ...(loading ? styles.buttonDisabled : {}),
            }}
            disabled={loading}
          >
            {loading ? 'Memproses...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;