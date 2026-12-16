import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { KeyRound, AlertCircle, CheckCircle2, Loader2, ArrowLeft } from 'lucide-react';
import SanctuaryBackground from '../components/SanctuaryBackground';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!token.trim()) {
      setError('Reset token is missing. Please open the link from your reset email.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        token: token.trim(),
        password
      });
      setSuccessMsg(res.data?.message || 'Password reset successful!');
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to reset password. Your link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#FAF7F2] font-sans">
      <SanctuaryBackground />

      <div className="w-full max-w-md z-10">
        <div className="glass-panel rounded-3xl p-8 sm:p-10 flex flex-col items-center border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] bg-white/28 backdrop-blur-2xl">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#B46A72] to-[#9e535b] flex items-center justify-center text-2xl font-bold text-[#FFF7E6] shadow-lg shadow-[#B46A72]/25 mb-4 ring-2 ring-white/80">
            Ω
          </div>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D3A47] tracking-tight text-center">
            Set New Password
          </h1>
          <p className="text-xs text-[#475569] font-medium text-center mt-1 mb-6">
            Choose a new password for your Study Sanctuary account
          </p>

          {error && (
            <div className="w-full p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium flex items-center gap-2 mb-4 font-sans">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="w-full p-3.5 rounded-2xl bg-[#A8B58A]/25 border border-[#A8B58A]/60 text-[#2d4a1e] text-xs font-medium flex items-center gap-2 mb-4 font-sans">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[#375825]" />
              <span>{successMsg} Redirecting to Sign In...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="w-full space-y-4">
            {!initialToken && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                  Reset Token
                </label>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste token from email"
                  required
                  className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs text-[#1E293B] font-semibold placeholder-[#2D3A47]/75 placeholder:font-medium font-sans focus:outline-none focus:border-[#8B2C35] focus:ring-2 focus:ring-[#8B2C35]/20 shadow-xs transition"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                New Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                required
                className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs text-[#1E293B] font-semibold placeholder-[#2D3A47]/75 placeholder:font-medium font-sans focus:outline-none focus:border-[#8B2C35] focus:ring-2 focus:ring-[#8B2C35]/20 shadow-xs transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2D3A47] mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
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
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 text-white" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#475569] font-medium font-sans">
            <Link to="/login" className="inline-flex items-center gap-1 text-[#8B2C35] hover:text-[#6e1e26] font-semibold">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
