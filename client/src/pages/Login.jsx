import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, AlertCircle, Loader2, Sparkles, BookOpen } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      console.error('Login failed:', err);
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#FAF7F2] font-sans">
      <div
        className="fixed inset-0 bg-cover bg-center pointer-events-none opacity-90"
        style={{ backgroundImage: `url('/study-sanctuary-bg.jpg')` }}
      />
      <div className="fixed inset-0 bg-stone-900/10 backdrop-blur-[1px] pointer-events-none" />

      {/* Ambient Warm Glows */}
      <div className="fixed top-[-10%] left-[-8%] w-[60%] h-[60%] rounded-full bg-[#F7C8D3]/15 blur-[160px] animate-float pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[55%] h-[55%] rounded-full bg-[#A8B58A]/15 blur-[160px] animate-float-delayed pointer-events-none" />
      <div className="fixed top-[40%] left-[20%] w-[45%] h-[45%] rounded-full bg-[#FFF7E6]/40 blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md z-10">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 flex flex-col items-center border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] bg-white/28 backdrop-blur-2xl">
          
          {/* Logo Badge in Rosewood Gradient */}
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#B46A72] to-[#9e535b] flex items-center justify-center text-2xl font-bold text-[#FFF7E6] shadow-lg shadow-[#B46A72]/25 mb-4 ring-2 ring-white/80">
            Ω
          </div>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D3A47] tracking-tight text-center">
            Welcome Back
          </h1>
          <p className="text-xs text-[#6E7C8A] text-center mt-1 mb-6">
            Sign in to your Spaced Repetition Study Sanctuary
          </p>

          {error && (
            <div className="w-full p-3.5 rounded-2xl bg-[#F7C8D3]/30 border border-[#B46A72]/30 text-[#B46A72] text-xs flex items-center gap-2 mb-4 font-sans">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="w-full space-y-4">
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
                className="w-full glass-block border border-white/60 rounded-2xl px-4 py-2.5 text-xs text-[#2D3A47] placeholder-slate-400 font-sans focus:outline-none focus:border-[#B46A72] focus:ring-2 focus:ring-[#B46A72]/20 shadow-xs transition"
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
                className="w-full glass-block border border-white/60 rounded-2xl px-4 py-2.5 text-xs text-[#2D3A47] placeholder-slate-400 font-sans focus:outline-none focus:border-[#B46A72] focus:ring-2 focus:ring-[#B46A72]/20 shadow-xs transition"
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
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-white" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#6E7C8A] font-sans">
            Don't have an account?{' '}
            <Link to="/signup" className="text-[#B46A72] hover:text-[#9e535b] font-semibold ml-1">
              Sign up
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
