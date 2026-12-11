import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, signIn, signUp } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(email, password, username);
      }
      setEmail('');
      setPassword('');
      setUsername('');
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#111114] border border-white/[0.08] rounded-2xl p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-white/[0.06]">
          <div>
            <h2 className="font-sans text-lg font-bold text-white">
              {mode === 'login' ? 'Masuk ke adamDEX' : 'Buat Akun adamDEX'}
            </h2>
            <p className="font-sans text-xs text-[#8E8E98] mt-0.5">
              Sinkronisasi library, komentar & progres baca
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="font-mono text-xs px-2.5 py-1 rounded-lg bg-white/[0.06] text-[#8E8E98] hover:text-white"
          >
            ✕
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div className="p-3.5 rounded-xl bg-amber-500/10 font-mono text-xs text-amber-200">
            Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di Cloudflare Build Variables lalu redeploy.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block font-sans text-xs font-medium text-white/80 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  placeholder="adam"
                  pattern="[a-z0-9_]{3,20}"
                  className="w-full bg-[#09090B] rounded-xl px-3.5 py-2.5 font-mono text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/30"
                />
                <span className="font-sans text-[11px] text-[#6E6E78] mt-1 block">
                  3–20 karakter: huruf kecil, angka, atau underscore.
                </span>
              </div>
            )}

            <div>
              <label className="block font-sans text-xs font-medium text-white/80 mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@domain.com"
                className="w-full bg-[#09090B] rounded-xl px-3.5 py-2.5 font-sans text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/30"
              />
            </div>

            <div>
              <label className="block font-sans text-xs font-medium text-white/80 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full bg-[#09090B] rounded-xl px-3.5 py-2.5 font-sans text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/30"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 font-sans text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Memproses...'
                : mode === 'login'
                ? 'Sign In'
                : 'Daftar Sekarang'}
            </button>
          </form>
        )}

        <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between font-sans text-xs">
          <span className="text-[#8E8E98]">
            {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setErrorMsg('');
            }}
            className="text-white font-semibold hover:underline underline-offset-4"
          >
            {mode === 'login' ? 'Daftar gratis' : 'Login di sini'}
          </button>
        </div>
      </div>
    </div>
  );
}
