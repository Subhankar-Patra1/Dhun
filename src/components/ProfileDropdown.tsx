import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, LogOut, User, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface Props {
  onOpenAccount: () => void;
}

export default function ProfileDropdown({ onOpenAccount }: Props) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Avatar: use stored color/image or generate initials
  const initials = user?.name
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) ?? 'SC';

  const avatarColor = user?.avatar ?? '#1DB954';

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 bg-[#1A1A1A] hover:bg-[#282828] rounded-full pl-1 pr-3 py-1 transition-colors group"
      >
        {/* Avatar */}
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black text-black flex-shrink-0"
          style={{ backgroundColor: avatarColor }}
        >
          {initials}
        </div>
        <span className="text-sm font-bold text-white max-w-[100px] truncate">
          {user?.name ?? 'Profile'}
        </span>
        <ChevronDown
          size={12}
          className={`text-white transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-52 bg-[#282828] rounded-lg shadow-2xl border border-white/10 overflow-hidden z-50"
          >
            {/* User info */}
            <div className="px-4 py-3 border-b border-white/10">
              <p className="text-sm font-bold text-white truncate">{user?.name}</p>
              <p className="text-xs text-[#B3B3B3] truncate">{user?.email}</p>
            </div>

            {/* Menu items */}
            <div className="py-1">
              <button
                onClick={() => { setOpen(false); onOpenAccount(); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
              >
                <User size={15} />
                Account
              </button>
              <button
                onClick={() => { setOpen(false); onOpenAccount(); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
              >
                <Settings size={15} />
                Settings
              </button>
            </div>

            <div className="border-t border-white/10 py-1">
              <button
                onClick={() => { setOpen(false); logout(); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:text-red-300 hover:bg-white/10 transition-colors"
              >
                <LogOut size={15} />
                Log out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
