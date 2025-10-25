// src/supabaseClient.js
import { createClient } from '@supabase/supabase-js'

// Ambil URL dan Key dari Environment Variables (Vercel/Netlify/dll)
// Jika tidak ada (saat jalan di lokal), pakai nilai fallback (opsional)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://iabwuxtchkghrlvoleij.supabase.co'; 
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhYnd1eHRjaGtnaHJsdm9sZWlqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjExMDE4NzEsImV4cCI6MjA3NjY3Nzg3MX0.Sk8NzkurX86QpEPQn9ijK9MO3ZolT0YqanBmY-FPdHo';

// Anda bisa hapus nilai fallback jika mau lebih aman, tapi nanti harus set env var di lokal juga
// const supabaseUrl = import.meta.env.VITE_SUPABASE_URL; 
// const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Supabase URL and Anon Key are required.");
}

export const supabase = createClient(supabaseUrl, supabaseKey);