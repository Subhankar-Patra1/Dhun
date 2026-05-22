import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LoginPage from './LoginPage';
import SignupPage from './SignupPage';

interface Props {
  children: React.ReactNode;
}

export default function AuthGate({ children }: Props) {
  const { isAuthenticated, isLoading } = useAuth();
  const [view, setView] = useState<'login' | 'signup'>('login');

  // While checking stored session on mount
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-[#1DB954] rounded-full flex items-center justify-center text-black font-black text-xl">
            S
          </div>
          <Loader2 size={24} className="animate-spin text-[#1DB954]" />
        </div>
      </div>
    );
  }

  // Authenticated — render the app
  if (isAuthenticated) {
    return <>{children}</>;
  }

  // Not authenticated — show login or signup
  return (
    <AnimatePresence mode="wait">
      {view === 'login' ? (
        <motion.div
          key="login"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.25 }}
        >
          <LoginPage onSwitchToSignup={() => setView('signup')} />
        </motion.div>
      ) : (
        <motion.div
          key="signup"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.25 }}
        >
          <SignupPage onSwitchToLogin={() => setView('login')} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
