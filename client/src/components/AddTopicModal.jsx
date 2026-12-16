import React, { useState } from 'react';
import api from '../api/client';
import { PlusCircle, AlertCircle, X, Loader2, Flame } from 'lucide-react';

export default function AddTopicModal({ isOpen, onClose, onTopicAdded }) {
  const [name, setName] = useState('');
  const [module, setModule] = useState('');
  const [marks, setMarks] = useState(15);
  const [difficulty, setDifficulty] = useState(3);
  const [isWeakArea, setIsWeakArea] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Topic name is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await api.post('/topics', {
        name: name.trim(),
        module: module.trim() || 'General',
        marks: Number(marks) || 10,
        difficulty: Number(difficulty) || 3,
        isWeakArea
      });

      if (onTopicAdded) {
        onTopicAdded(res.data.topic);
      }
      onClose();
    } catch (err) {
      console.error('Failed to create topic:', err);
      setError(err.response?.data?.message || 'Failed to add topic.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto font-sans">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="glass-panel border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-md max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto text-[#2D3A47] bg-white/28 backdrop-blur-2xl">
        
        {/* Header */}
        <div className="px-6 py-4 bg-white/18 backdrop-blur-md border-b border-white/35 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#F7C8D3]/35 border border-[#B46A72]/20 text-[#8B2C35] flex items-center justify-center shadow-xs">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-serif font-bold text-[#2D3A47]">Add Custom Topic</h3>
              <p className="text-xs text-[#475569] font-medium">Insert custom syllabus topic to queue</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#475569] hover:text-[#2D3A47] p-1.5 rounded-full hover:bg-white/30 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
          
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8B2C35] mb-1.5">
              Topic Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Distributed Database Sharding"
              className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs font-semibold text-[#1E293B] placeholder-[#2D3A47]/75 placeholder:font-medium focus:outline-none focus:border-[#8B2C35] transition shadow-xs"
              required
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8B2C35] mb-1.5">
              Module / Subject Area
            </label>
            <input
              type="text"
              value={module}
              onChange={(e) => setModule(e.target.value)}
              placeholder="e.g. Storage Engines"
              className="w-full glass-block border border-white/70 rounded-2xl px-4 py-2.5 text-xs font-semibold text-[#1E293B] placeholder-[#2D3A47]/75 placeholder:font-medium focus:outline-none focus:border-[#8B2C35] transition shadow-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8B2C35] mb-1.5">
                Weightage (Marks)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                className="w-full glass-block border border-white/60 rounded-2xl px-4 py-2.5 text-xs text-[#2D3A47] focus:outline-none focus:border-[#B46A72] transition shadow-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8B2C35] mb-1.5">
                Difficulty (1 - 5)
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full glass-block border border-white/60 rounded-2xl px-3 py-2.5 text-xs text-[#2D3A47] focus:outline-none focus:border-[#B46A72] cursor-pointer transition shadow-xs"
              >
                <option value="1">1 - Very Easy</option>
                <option value="2">2 - Easy</option>
                <option value="3">3 - Medium</option>
                <option value="4">4 - Hard</option>
                <option value="5">5 - Hardest</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 glass-block rounded-2xl border border-white/60 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isWeakArea}
              onChange={(e) => setIsWeakArea(e.target.checked)}
              className="accent-[#8B2C35] w-4 h-4 rounded cursor-pointer"
            />
            <Flame className="w-3.5 h-3.5 text-[#8B2C35] flex-shrink-0" />
            <span className="text-xs font-semibold text-[#2D3A47]">
              Mark as Weak Area (prioritizes review)
            </span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#2D3A47]/10">
            <button
              type="button"
              onClick={onClose}
              className="pill-btn-secondary px-5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="pill-btn-primary px-6 py-2 text-xs font-semibold text-[#FFF7E6] shadow-md flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />}
              Save Topic
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
