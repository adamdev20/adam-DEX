import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, signIn, signUp } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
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
      className="fixed inset-0 z-50 bg-[#111111]/60 flex items-center justify-center p-4"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#F6F6F4] border-[1.5px] border-[#111111] shadow-brutal p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-[1.5px] border-[#111111] pb-3 mb-5">
          <h2 className="font-sans text-xl font-bold tracking-tight">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h2>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="font-mono text-xs px-2 py-1 border border-[#111111] hover:bg-[#FFE600]"
          >
            CLOSE
          </button>
        </div>

        {/* Account Perks Summary */}
        <div className="bg-white border border-[#111111]/25 p-3.5 mb-5 text-xs space-y-1">
          <div className="font-mono font-bold uppercase text-[#111111]">
            Benefit Akun Gratis:
          </div>
          <ul className="font-sans text-[#666666] list-disc pl-4 space-y-0.5">
            <li>Cloud sync bookmark & posisi scroll lintas perangkat</li>
            <li>Bookmark tanpa batas + filter status baca</li>
            <li>Custom @username, avatar profil, & masuk papan Leaderboard</li>
          </ul>
        </div>

        {!isSupabaseConfigured ? (
          <div className="p-3 border border-[#111111] bg-[#FFE600] font-mono text-xs">
            Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env terlebih dahulu.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block font-mono text-xs uppercase mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  placeholder="adam_reader"
                  pattern="[a-z0-9_]{3,20}"
                  className="w-full bg-white border-[1.5px] border-[#111111] px-3 py-2 font-mono text-sm focus:outline-none focus:bg-[#FFE600]/20"
                />
                <span className="font-mono text-[11px] text-[#666666]">
                  3–20 karakter: huruf kecil, angka, atau underscore.
                </span>
              </div>
            )}

            <div>
              <label className="block font-mono text-xs uppercase mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full bg-white border-[1.5px] border-[#111111] px-3 py-2 font-mono text-sm focus:outline-none focus:bg-[#FFE600]/20"
              />
            </div>

            <div>
              <label className="block font-mono text-xs uppercase mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full bg-white border-[1.5px] border-[#111111] px-3 py-2 font-mono text-sm focus:outline-none focus:bg-[#FFE600]/20"
              />
            </div>

            {errorMsg && (
              <div className="p-2.5 border border-[#111111] bg-[#FFE600] font-mono text-xs text-[#111111]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#111111] text-[#F6F6F4] hover:bg-[#FFE600] hover:text-[#111111] border-[1.5px] border-[#111111] font-mono text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Processing...'
                : mode === 'login'
                ? 'Sign In →'
                : 'Create Account →'}
            </button>
          </form>
        )}

        <div className="mt-5 pt-4 border-t border-[#111111]/15 flex items-center justify-between font-mono text-xs">
          <span className="text-[#666666]">
            {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setErrorMsg('');
            }}
            className="underline underline-offset-4 font-bold hover:bg-[#FFE600] px-1"
          >
            {mode === 'login' ? 'Daftar sekarang' : 'Login di sini'}
          </button>
        </div>
      </div>
    </div>
  );
}
