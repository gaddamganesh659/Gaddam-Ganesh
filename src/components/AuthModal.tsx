import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import type { AuthUser } from '../types/circuit';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        setSubmitting(false);
        return;
      }
      onAuthenticated(data.user, data.token);
      setName('');
      setEmail('');
      setPassword('');
      onClose();
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={mode === 'login' ? 'Sign in to CircuitCraft' : 'Create CircuitCraft account'}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-elevated w-full max-w-md rounded-2xl p-6 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-xl font-bold text-[var(--cc-text)]">
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </h2>
                <p className="text-xs text-[var(--cc-text-secondary)] mt-1">
                  Save circuits, sketches, and workspace preferences to the server.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[var(--cc-text-secondary)] hover:text-[var(--cc-text)] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex p-1 rounded-xl border border-[var(--cc-border)] bg-black/5 dark:bg-white/[0.04] mb-5">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  mode === 'login' ? 'bg-[var(--cc-accent)] text-white' : 'text-[var(--cc-text-secondary)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  mode === 'register' ? 'bg-[var(--cc-accent)] text-white' : 'text-[var(--cc-text-secondary)]'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[var(--cc-text-secondary)] mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none focus:border-[var(--cc-accent)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--cc-text-secondary)] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@example.com"
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none focus:border-[var(--cc-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--cc-text-secondary)] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-black/5 dark:bg-white/[0.05] border border-[var(--cc-border)] text-[var(--cc-text)] outline-none focus:border-[var(--cc-accent)]"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
