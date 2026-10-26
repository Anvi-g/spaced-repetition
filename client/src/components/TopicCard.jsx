import React from 'react';
import { Brain, Calendar, Award, Sparkles, Trash2, Clock, CheckCircle, BookOpen, RotateCcw, CheckSquare, Square } from 'lucide-react';

export default function TopicCard({
  topic,
  onReview,
  onOpenTutor,
  onDifficultyChange,
  onDelete,
  selectionMode = false,
  isSelected = false,
  onToggleSelect = null
}) {
  // Determine if topic review is due today or overdue
  const now = new Date();
  const reviewDate = topic.nextReviewDate ? new Date(topic.nextReviewDate) : new Date();
  const isDueToday = reviewDate <= now;

  // Format relative days until next review
  const getDueLabel = () => {
    if (isDueToday) return { text: 'Due Today', color: 'bg-rose-500/15 text-rose-400 border-rose-500/30 font-bold' };
    const diffDays = Math.ceil((reviewDate - now) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) return { text: 'Due Tomorrow', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    return { text: `In ${diffDays} days`, color: 'bg-slate-800 text-slate-400 border-slate-700/60' };
  };

  const dueInfo = getDueLabel();

  // Review Level color mappings
  const getLevelBadge = (level) => {
    if (level === 0) return { label: 'L0 · New', bg: 'bg-slate-800 text-slate-400 border-slate-700' };
    if (level <= 2) return { label: `L${level} · Learning`, bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30 font-semibold' };
    if (level <= 4) return { label: `L${level} · Retaining`, bg: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30 font-semibold' };
    return { label: `L${level} · Mastered`, bg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 font-bold' };
  };

  const levelInfo = getLevelBadge(topic.reviewLevel || 0);

  // Calculate percentage of SM-2 Level (0 to 6)
  const masteryPercentage = Math.round(((topic.reviewLevel || 0) / 6) * 100);

  // Relative last reviewed time
  const getLastReviewedText = () => {
    if (!topic.lastReviewedAt) return 'Never reviewed';
    const diffHours = Math.round((now - new Date(topic.lastReviewedAt)) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Reviewed recently';
    if (diffHours < 24) return `Reviewed ${diffHours}h ago`;
    const diffDays = Math.round(diffHours / 24);
    return `Reviewed ${diffDays}d ago`;
  };

  return (
    <div
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect(topic._id);
        }
      }}
      className={`glass-card rounded-2xl p-5 relative overflow-hidden group flex flex-col justify-between transition-all duration-200 cursor-default ${
        isSelected
          ? 'border-indigo-500/80 bg-indigo-950/20 shadow-lg shadow-indigo-500/10'
          : 'border border-white/5'
      }`}
    >
      
      {/* Top Bar: Selection Checkbox (if in selectionMode), Course / CHO Tag, Module Tag, Level Badge & Delete */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Selection Checkbox */}
            {selectionMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleSelect) onToggleSelect(topic._id);
                }}
                className="text-indigo-400 hover:text-indigo-300 p-0.5 rounded transition"
              >
                {isSelected ? (
                  <CheckSquare className="w-4 h-4 text-indigo-400 fill-indigo-500/20" />
                ) : (
                  <Square className="w-4 h-4 text-slate-500" />
                )}
              </button>
            )}

            {/* CHO / Course Identifier Tag */}
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-950/80 text-indigo-300 border border-indigo-700/50 flex items-center gap-1 max-w-[170px] truncate" title={topic.course || 'General'}>
              <BookOpen className="w-2.5 h-2.5 text-indigo-400 flex-shrink-0" />
              <span className="truncate">{topic.course || 'General Course'}</span>
            </span>

            {/* Level Badge */}
            <span className={`text-[10px] px-2 py-0.5 rounded-md border ${levelInfo.bg}`}>
              {levelInfo.label}
            </span>

            {/* Due Badge */}
            <span className={`text-[10px] px-2 py-0.5 rounded-md border ${dueInfo.color}`}>
              {dueInfo.text}
            </span>
          </div>

          {/* Delete Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(topic._id, topic.name);
            }}
            title="Delete Topic"
            className="text-slate-500 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-800/80 transition opacity-60 group-hover:opacity-100"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Topic Title */}
        <h3 className="text-base font-semibold text-white leading-snug tracking-tight mb-3">
          {topic.name}
        </h3>
      </div>

      {/* Middle: Metrics & Individual Progress Accountability */}
      <div>
        {/* Metrics Row: Marks, Difficulty Select, Priority Score */}
        <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-900/60 border border-slate-800/80 rounded-xl mb-3 text-center">
          
          {/* Weightage (Marks) */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold text-slate-400">Marks</span>
            <span className="text-sm font-bold text-white mt-0.5">{topic.marks}m</span>
          </div>

          {/* Difficulty Dropdown */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold text-slate-400">Diff (1-5)</span>
            <select
              value={topic.difficulty || 3}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onDifficultyChange(topic._id, Number(e.target.value))}
              className="bg-slate-850 hover:bg-slate-800 text-xs text-indigo-300 font-semibold px-2 py-0.5 rounded-lg border border-slate-700/60 focus:outline-none focus:border-indigo-500 cursor-pointer mt-0.5 transition"
            >
              <option value="1">1 - Easy</option>
              <option value="2">2 - Fair</option>
              <option value="3">3 - Med</option>
              <option value="4">4 - Hard</option>
              <option value="5">5 - Hardest</option>
            </select>
          </div>

          {/* Priority Score */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold text-indigo-400">Priority</span>
            <span className="text-sm font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 mt-0.5">
              {Number(topic.priorityScore || (topic.marks / (topic.difficulty || 3))).toFixed(2)}
            </span>
          </div>

        </div>

        {/* Individual Topic Progress Accountability Meter */}
        <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-850 mb-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400 font-semibold flex items-center gap-1">
              <Award className="w-3 h-3 text-indigo-400" />
              SM-2 Retention:
            </span>
            <span className="font-bold text-slate-200">
              {topic.reviewLevel || 0}/6 ({masteryPercentage}%)
            </span>
          </div>

          {/* 6-segment SM-2 track */}
          <div className="grid grid-cols-6 gap-1">
            {[1, 2, 3, 4, 5, 6].map((step) => {
              const isReached = (topic.reviewLevel || 0) >= step;
              return (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isReached
                      ? step <= 2
                        ? 'bg-amber-400'
                        : step <= 4
                        ? 'bg-indigo-400'
                        : 'bg-emerald-400 shadow-sm shadow-emerald-500/40'
                      : 'bg-slate-800/80'
                  }`}
                />
              );
            })}
          </div>

          {/* Accountability metadata */}
          <div className="flex items-center justify-between text-[9px] text-slate-500 pt-0.5">
            <span>Reviewed: <strong className="text-slate-300">{topic.repetition || 0}x</strong></span>
            <span>Ease: <strong className="text-slate-300">{(topic.easeFactor || 2.5).toFixed(2)}</strong></span>
            <span className="truncate max-w-[120px]">{getLastReviewedText()}</span>
          </div>
        </div>

        {/* Action Buttons: Review & AI Tutor */}
        <div className="grid grid-cols-2 gap-2">
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              onReview(topic);
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800/90 hover:bg-indigo-600/30 text-indigo-300 hover:text-white border border-slate-700/60 hover:border-indigo-500/40 text-xs font-semibold shadow-sm transition duration-200"
          >
            <CheckCircle className="w-3.5 h-3.5 text-indigo-400" />
            Review (SM-2)
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenTutor(topic);
            }}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition duration-200"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            AI Tutor
          </button>

        </div>
      </div>

    </div>
  );
}
