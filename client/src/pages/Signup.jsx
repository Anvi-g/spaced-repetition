import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserPlus, AlertCircle, Loader2 } from 'lucide-react';
import SanctuaryBackground from '../components/SanctuaryBackground';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      await register(name, email, password);
      navigate('/');
    } catch (err) {
      console.error('Registration failed:', err);
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#FAF7F2] font-sans">
      <SanctuaryBackground />

      <div className="w-full max-w-md z-10">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 flex flex-col items-center border border-white/75 shadow-[0_24px_64px_rgba(45,58,71,0.18)] bg-white/86 backdrop-blur-2xl">
          
          {/* Logo Badge in Rosewood Gradient */}
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#B46A72] to-[#9e535b] flex items-center justify-center text-2xl font-bold text-[#FFF7E6] shadow-lg shadow-[#B46A72]/25 mb-4 ring-2 ring-white/80">
            Ω
          </div>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D3A47] tracking-tight text-center">
            Create Account
          </h1>
          <p className="text-xs text-[#475569] font-medium text-center mt-1 mb-6">
            Join Study Sanctuary to optimize your revision schedule
          </p>

          {error && (
            <div className="w-full p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium flex items-center gap-2 mb-4 font-sans">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="w-full space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                required
                className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs text-[#1E293B] font-semibold placeholder-[#2D3A47]/75 placeholder:font-medium font-sans focus:outline-none focus:border-[#8B2C35] focus:ring-2 focus:ring-[#8B2C35]/20 shadow-xs transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                required
                className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs text-[#1E293B] font-semibold placeholder-[#2D3A47]/75 placeholder:font-medium font-sans focus:outline-none focus:border-[#8B2C35] focus:ring-2 focus:ring-[#8B2C35]/20 shadow-xs transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs text-[#1E293B] font-semibold placeholder-[#2D3A47]/75 placeholder:font-medium font-sans focus:outline-none focus:border-[#8B2C35] focus:ring-2 focus:ring-[#8B2C35]/20 shadow-xs transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 pill-btn-primary text-xs font-semibold text-[#FFF7E6] transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-md"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 text-white" />
                  <span>Get Started</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#475569] font-medium font-sans">
            Already have an account?{' '}
            <Link to="/login" className="text-[#8B2C35] hover:text-[#6e1e26] font-semibold ml-1">
              Sign in
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
