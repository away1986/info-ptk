// src/supabaseClient.js
import { createClient } from '@supabase/supabase-js'

// Ganti dengan URL dan Kunci Anon PUBLIK Anda
const supabaseUrl = 'https://iabwuxtchkghrlvoleij.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlhYnd1eHRjaGtnaHJsdm9sZWlqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjExMDE4NzEsImV4cCI6MjA3NjY3Nzg3MX0.Sk8NzkurX86QpEPQn9ijK9MO3ZolT0YqanBmY-FPdHo'

export const supabase = createClient(supabaseUrl, supabaseKey)