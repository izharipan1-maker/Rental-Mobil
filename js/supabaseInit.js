const SUPABASE_URL = 'https://spfhxpjirfzgwjmixnbm.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwZmh4cGppcmZ6Z3dqbWl4bmJtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0MDAwNTYsImV4cCI6MjA5Nzk3NjA1Nn0.4xf06lEEoW7CLpPvThbnd8yApzjoPUdYC8m3xnxx9WQ';

const { createClient } = window.supabase;
window.supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper global untuk menerjemahkan error koneksi / cold-start Supabase
window.formatSupabaseError = function (err) {
    const msg = err?.message || String(err);
    if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('networkerror')) {
        return 'Server database sedang bersiap (bangun dari mode hemat) atau koneksi terputus. Tunggu sekitar 15 detik lalu coba lagi.';
    }
    if (msg.toLowerCase().includes('invalid login credentials')) {
        return 'Email atau kata sandi yang Anda masukkan salah.';
    }
    if (msg.toLowerCase().includes('user already registered')) {
        return 'Email ini sudah terdaftar. Silakan langsung masuk melalui tab Login.';
    }
    return msg;
};