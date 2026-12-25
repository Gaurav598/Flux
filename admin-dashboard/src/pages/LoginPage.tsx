import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginAdmin, isAuthenticated } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  Lock,
  User,
  AlertCircle,
  Loader2,
  Shield,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react';
import FluxLogo from '../components/FluxLogo';
import ThemeToggle from '../components/ThemeToggle';

const PRIVACY_POLICY_URL = 'https://gaurav598.github.io/PrivacyPolicy/';

export default function LoginPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await loginAdmin(username.trim(), password);
      showToast({
        variant: 'success',
        title: 'Welcome back to Flux OS',
        description: 'Authenticated to the live command center.',
      });
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Login failed. Please check your credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-950 relative overflow-hidden px-4">
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle />
      </div>
      {/* Precision grid background */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Ambient Kinetic Glows */}
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[620px] h-[340px] bg-brand-400/15 rounded-full blur-[130px] pointer-events-none animate-float" />
      <div className="absolute -bottom-32 right-1/4 w-[420px] h-[280px] bg-sky-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Card */}
      <div className="relative z-10 w-full max-w-md animate-fade-up">
        {/* Brand header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center rounded-2xl mb-4 shadow-glow">
            <FluxLogo size={64} />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            FLUX <span className="text-brand-400">OS</span>
          </h1>
          <p className="text-zinc-500 text-xs mt-1.5 font-semibold uppercase tracking-[0.22em]">
            Mobility Command Center
          </p>
        </div>

        {/* Glass Login Card */}
        <div className="glass-card p-8 shadow-modal">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-brand-400" />
              <h2 className="text-xs font-bold text-zinc-300 uppercase tracking-[0.16em]">
                Operator Sign In
              </h2>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-400 border border-white/10">
              JWT Secured
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-[0.14em] mb-2">
                Username
              </label>
              <div className="relative group">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 group-focus-within:text-brand-400 transition-colors" />
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full bg-ink-950/80 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400/60 transition-all text-sm"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-[0.14em] mb-2">
                Password
              </label>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 group-focus-within:text-brand-400 transition-colors" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-ink-950/80 border border-white/10 rounded-xl pl-10 pr-11 py-3 text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400/60 transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3.5 animate-scale-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <p className="text-rose-300 text-xs font-medium leading-relaxed">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              id="admin-login-btn"
              type="submit"
              disabled={loading}
              className="group w-full flex items-center justify-center gap-2 bg-gradient-to-r from-brand-400 via-brand-400 to-brand-300 text-ink-950 font-extrabold py-3.5 rounded-xl shadow-glow hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-2 text-sm tracking-wide"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating…
                </>
              ) : (
                <>
                  Sign In to Console
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-zinc-600 text-xs mt-6">
          Flux Mobility Platform · Admin Console
        </p>
        <p className="text-center text-xs mt-2.5">
          <a
            href={PRIVACY_POLICY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-400 hover:text-brand-300 underline underline-offset-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400"
          >
            Privacy Policy
          </a>
        </p>
      </div>
    </div>
  );
}
