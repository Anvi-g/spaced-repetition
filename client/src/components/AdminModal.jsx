import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  ShieldAlert,
  Users,
  Cpu,
  BookOpen,
  Award,
  RefreshCw,
  X,
  CheckCircle,
  AlertTriangle,
  UserCheck,
  Activity
} from 'lucide-react';

export default function AdminModal({ isOpen, onClose }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users')
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users || []);
    } catch (err) {
      console.error('Failed to load admin telemetry:', err);
      setError(
        err.response?.data?.message ||
        'Unable to load restricted admin console. Access requires admin credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAdminData();
    }
  }, [isOpen]);

  const handleRoleToggle = async (userId, currentRole) => {
    const nextRole = currentRole === 'admin' ? 'student' : 'admin';
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await api.patch(`/admin/users/${userId}/role`, { role: nextRole });
      setFeedback({ type: 'success', message: res.data.message });
      // Update local roster
      setUsers(prev =>
        prev.map(u => (u.id === userId ? { ...u, role: nextRole } : u))
      );
      // Refresh stats
      const statsRes = await api.get('/admin/stats');
      setStats(statsRes.data);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update user role'
      });
    } finally {
      setActionLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white/78 backdrop-blur-2xl border border-white/65 rounded-3xl shadow-[0_25px_60px_-15px_rgba(45,58,71,0.25)] overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-white/40 bg-white/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#B46A72] to-[#8C4F56] flex items-center justify-center text-white shadow-md shadow-[#B46A72]/30">
              <ShieldAlert className="w-5 h-5 text-[#FFF7E6]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-editorial text-xl font-bold text-[#2D3A47]">
                  Restricted Admin Console
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#B46A72]/15 text-[#B46A72] border border-[#B46A72]/20">
                  Role: Admin
                </span>
              </div>
              <p className="text-xs text-[#6E7C8A]">
                RBAC System Telemetry, AI Engine Status & Student Roster Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAdminData}
              disabled={loading}
              title="Refresh Telemetry"
              className="p-2 rounded-xl bg-white/40 hover:bg-white/70 border border-white/60 text-[#2D3A47] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#B46A72]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/40 hover:bg-white/70 border border-white/60 text-[#2D3A47] transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-900'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {error ? (
            <div className="p-6 rounded-3xl bg-rose-500/10 border border-rose-500/25 text-center space-y-2">
              <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
              <h3 className="font-editorial text-lg font-bold text-rose-900">Restricted Access Blocked</h3>
              <p className="text-xs text-rose-800 max-w-md mx-auto">{error}</p>
            </div>
          ) : loading && !stats ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-[#B46A72] animate-spin" />
              <p className="text-xs font-medium text-[#6E7C8A]">Querying secure admin cluster...</p>
            </div>
          ) : (
            <>
              {/* Telemetry KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                {/* Total Users */}
                <div className="p-4 rounded-2xl bg-white/40 backdrop-blur-md border border-white/60 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-[#82919F]">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Registered</span>
                    <Users className="w-4 h-4 text-[#B46A72]" />
                  </div>
                  <div className="text-2xl font-bold font-editorial text-[#2D3A47]">
                    {stats?.users?.total || 0}
                  </div>
                  <div className="text-[10px] text-[#6E7C8A]">
                    {stats?.users?.students || 0} Students · {stats?.users?.admins || 0} Admins
                  </div>
                </div>

                {/* Topics Matrix */}
                <div className="p-4 rounded-2xl bg-white/40 backdrop-blur-md border border-white/60 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-[#82919F]">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Topics</span>
                    <BookOpen className="w-4 h-4 text-[#C49A45]" />
                  </div>
                  <div className="text-2xl font-bold font-editorial text-[#2D3A47]">
                    {stats?.learning?.totalTopics || 0}
                  </div>
                  <div className="text-[10px] text-[#6E7C8A]">
                    {stats?.learning?.criticalDueTopics || 0} reviews pending today
                  </div>
                </div>

                {/* Avg SM-2 Ease */}
                <div className="p-4 rounded-2xl bg-white/40 backdrop-blur-md border border-white/60 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-[#82919F]">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Avg Ease</span>
                    <Award className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold font-editorial text-[#2D3A47]">
                    {stats?.learning?.avgEaseFactor || 2.5}
                  </div>
                  <div className="text-[10px] text-[#6E7C8A]">
                    {stats?.learning?.totalReviewsLogged || 0} reviews logged
                  </div>
                </div>

                {/* AI Tutor Status */}
                <div className="p-4 rounded-2xl bg-white/75 backdrop-blur-md border border-white/75 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-[#82919F]">
                    <span className="text-[11px] font-bold uppercase tracking-wider">
                      {stats?.ai?.endpoint?.includes('Gemini') ? 'Gemini AI' : 'AI Tutor'}
                    </span>
                    <Cpu className={`w-4 h-4 ${stats?.ai?.online ? 'text-emerald-600' : 'text-amber-500'}`} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${stats?.ai?.online ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    <span className="text-sm font-bold text-[#2D3A47]">
                      {stats?.ai?.online ? 'Online' : 'Standby'}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#6E7C8A] truncate" title={stats?.ai?.activeModel}>
                    Model: {stats?.ai?.activeModel || 'gemini-3.5-flash-lite'}
                  </div>
                </div>
              </div>

              {/* AI Models Telemetry */}
              {stats?.ai?.online && stats?.ai?.models?.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/70 backdrop-blur-md border border-white/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2D3A47] flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#B46A72]" />
                      AI Engine Inventory ({stats.ai.models.length} Active)
                    </span>
                    <span className="text-[10px] text-[#6E7C8A] font-mono">
                      {stats.ai.endpoint}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {stats.ai.models.map((m) => (
                      <span
                        key={m}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-medium border ${
                          m === stats.ai.activeModel
                            ? 'bg-[#B46A72]/20 text-[#B46A72] border-[#B46A72]/40 font-bold'
                            : 'bg-white/50 text-[#6E7C8A] border-white/60'
                        }`}
                      >
                        {m} {m === stats.ai.activeModel && '★ active'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* User Roster Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-base font-bold text-[#2D3A47] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#B46A72]" />
                    User Directory & Role Authorization
                  </h3>
                  <span className="text-xs text-[#6E7C8A]">
                    {users.length} registered {users.length === 1 ? 'account' : 'accounts'}
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/30 backdrop-blur-md">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/50 bg-white/40 text-[#82919F] uppercase tracking-wider text-[10px] font-bold">
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3 text-center">Topics</th>
                        <th className="px-4 py-3 text-center">Reviews</th>
                        <th className="px-4 py-3">Registered</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/40">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-white/40 transition">
                          <td className="px-4 py-3 font-medium text-[#2D3A47]">
                            <div>{u.name}</div>
                            <div className="text-[10px] text-[#6E7C8A] font-mono">{u.email}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                u.role === 'admin'
                                  ? 'bg-[#B46A72]/20 text-[#B46A72] border-[#B46A72]/30'
                                  : 'bg-[#6E7C8A]/15 text-[#6E7C8A] border-[#6E7C8A]/25'
                              }`}
                            >
                              {u.role || 'student'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-[#2D3A47]">
                            {u.topicCount}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-[#2D3A47]">
                            {u.reviewsCount}
                          </td>
                          <td className="px-4 py-3 text-[#6E7C8A] text-[11px]">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleRoleToggle(u.id, u.role)}
                              disabled={actionLoading}
                              className={`px-3 py-1 rounded-xl text-[10px] font-bold tracking-wide transition border shadow-2xs ${
                                u.role === 'admin'
                                  ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 border-amber-500/30'
                                  : 'bg-[#B46A72]/15 hover:bg-[#B46A72]/25 text-[#B46A72] border-[#B46A72]/30'
                              }`}
                            >
                              {u.role === 'admin' ? 'Demote to Student' : 'Promote to Admin'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/40 bg-white/20 flex items-center justify-between text-xs text-[#6E7C8A]">
          <span className="font-mono text-[10px]">
            Express v4 · RBAC Guard · JWT Bearer / HTTP Cookie
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/60 hover:bg-white text-[#2D3A47] font-semibold border border-white/80 transition shadow-2xs"
          >
            Close Console
          </button>
        </div>

      </div>
    </div>
  );
}
