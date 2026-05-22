import React, { useState } from 'react';
import { motion } from 'motion/react';
import { User, Mail, Lock, Eye, EyeOff, Loader2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Props {
  onSwitchToLogin: () => void;
}

const PASSWORD_RULES = [
  { label: '8+ chars', test: (p: string) => p.length >= 8 },
  { label: 'Uppercase', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'Number', test: (p: string) => /[0-9]/.test(p) },
];

export default function SignupPage({ onSwitchToLogin }: Props) {
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const allRulesPassed = PASSWORD_RULES.every(r => r.test(password));
  const passwordsMatch = password === confirmPassword && confirmPassword.length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!allRulesPassed) { setError('Password does not meet requirements'); return; }
    if (!passwordsMatch) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await signup(name, email, password);
    } catch (err: any) {
      setError(err.message ?? 'Signup failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#121212] flex items-center justify-center px-4">
      {/* Background blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#1DB954]/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-[#1DB954]/5 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative w-full max-w-md"
      >
        {/* Logo — compact inline */}
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div className="w-8 h-8 bg-[#1DB954] rounded-full flex items-center justify-center text-black font-black">
            S
          </div>
          <span className="text-xl font-black text-white">Sonic Curator</span>
        </div>

        {/* Card */}
        <div className="bg-[#1A1A1A] rounded-2xl px-7 py-6 shadow-2xl border border-white/5">
          <h1 className="text-xl font-black text-white mb-0.5">Create account</h1>
          <p className="text-xs text-[#B3B3B3] mb-5">Start listening for free today</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">

            {/* Name + Email — side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-[#B3B3B3] uppercase tracking-wider">Name</label>
                <div className="relative">
                  <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B3B3B3]" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Your name"
                    required
                    minLength={2}
                    maxLength={50}
                    className="w-full bg-[#2A2A2A] border border-white/10 focus:border-[#1DB954] rounded-lg py-2 pl-8 pr-3 text-sm text-white placeholder:text-[#555] outline-none transition-colors"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-[#B3B3B3] uppercase tracking-wider">Email</label>
                <div className="relative">
                  <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B3B3B3]" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    required
                    className="w-full bg-[#2A2A2A] border border-white/10 focus:border-[#1DB954] rounded-lg py-2 pl-8 pr-3 text-sm text-white placeholder:text-[#555] outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-[#B3B3B3] uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B3B3B3]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-[#2A2A2A] border border-white/10 focus:border-[#1DB954] rounded-lg py-2 pl-8 pr-9 text-sm text-white placeholder:text-[#555] outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              {/* Password rules — compact horizontal pills */}
              {password.length > 0 && (
                <div className="flex gap-2 mt-1">
                  {PASSWORD_RULES.map(rule => {
                    const passed = rule.test(password);
                    return (
                      <div
                        key={rule.label}
                        className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                          passed ? 'bg-[#1DB954]/15 text-[#1DB954]' : 'bg-white/5 text-[#555]'
                        }`}
                      >
                        {passed && <Check size={9} strokeWidth={3} />}
                        {rule.label}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-[#B3B3B3] uppercase tracking-wider">Confirm Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B3B3B3]" />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className={`w-full bg-[#2A2A2A] border rounded-lg py-2 pl-8 pr-9 text-sm text-white placeholder:text-[#555] outline-none transition-colors ${
                    confirmPassword.length > 0
                      ? passwordsMatch ? 'border-[#1DB954]' : 'border-red-500/60'
                      : 'border-white/10 focus:border-[#1DB954]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-white transition-colors"
                >
                  {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2"
              >
                {error}
              </motion.p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full bg-[#1DB954] hover:bg-[#1ed760] disabled:opacity-60 disabled:cursor-not-allowed text-black font-black rounded-full py-2.5 text-sm transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'Create Account'}
            </button>
          </form>

          {/* Switch to login */}
          <p className="text-center text-xs text-[#B3B3B3] mt-4">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-white font-bold hover:text-[#1DB954] transition-colors"
            >
              Log in
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
