import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Loader2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// Preset avatar colors
const AVATAR_COLORS = [
  '#1DB954', '#E91429', '#509BF5', '#F59B23',
  '#BC5900', '#8D67AB', '#27856A', '#E8115B',
  '#148A08', '#1E3264', '#E13300', '#477D95',
];

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function AccountModal({ open, onClose }: Props) {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [selectedColor, setSelectedColor] = useState(user?.avatar ?? '#1DB954');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    setLoading(true);
    try {
      await updateUser({ name, avatar: selectedColor });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err: any) {
      setError(err.message ?? 'Failed to save');
    } finally {
      setLoading(false);
    }
  }

  const initials = name
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 z-[300] backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed inset-0 z-[301] flex items-center justify-center px-4 pointer-events-none"
          >
            <div className="bg-[#1A1A1A] rounded-2xl w-full max-w-md shadow-2xl border border-white/10 pointer-events-auto">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
                <h2 className="text-lg font-black text-white">Edit Profile</h2>
                <button
                  onClick={onClose}
                  className="text-[#B3B3B3] hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Body */}
              <div className="px-6 py-6 flex flex-col gap-6">
                {/* Avatar preview */}
                <div className="flex items-center gap-5">
                  <div
                    className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-black text-black flex-shrink-0 shadow-lg transition-colors duration-200"
                    style={{ backgroundColor: selectedColor }}
                  >
                    {initials || 'SC'}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white mb-1">Avatar Color</p>
                    <p className="text-xs text-[#B3B3B3]">Pick a color for your avatar</p>
                  </div>
                </div>

                {/* Color picker */}
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      className="w-9 h-9 rounded-full transition-transform hover:scale-110 relative"
                      style={{ backgroundColor: color }}
                    >
                      {selectedColor === color && (
                        <Check size={14} className="absolute inset-0 m-auto text-black font-black" strokeWidth={3} />
                      )}
                    </button>
                  ))}
                </div>

                {/* Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#B3B3B3] uppercase tracking-wider">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    minLength={2}
                    maxLength={50}
                    className="w-full bg-[#2A2A2A] border border-white/10 focus:border-[#1DB954] rounded-xl py-3 px-4 text-sm text-white outline-none transition-colors"
                  />
                </div>

                {/* Email (read-only) */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#B3B3B3] uppercase tracking-wider">
                    Email
                  </label>
                  <input
                    type="email"
                    value={user?.email ?? ''}
                    readOnly
                    className="w-full bg-[#1A1A1A] border border-white/5 rounded-xl py-3 px-4 text-sm text-[#B3B3B3] outline-none cursor-not-allowed"
                  />
                  <p className="text-xs text-[#555]">Email cannot be changed</p>
                </div>

                {/* Error */}
                {error && (
                  <p className="text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-4 py-2">
                    {error}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 pb-6 flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 border border-white/20 hover:border-white/40 text-white font-bold rounded-full py-2.5 text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={loading || name.length < 2}
                  className="flex-1 bg-[#1DB954] hover:bg-[#1ed760] disabled:opacity-60 disabled:cursor-not-allowed text-black font-black rounded-full py-2.5 text-sm transition-all flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : saved ? (
                    <><Check size={16} /> Saved!</>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
