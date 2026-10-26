import React from 'react';
import {
  Award,
  Sparkles,
  Trash2,
  CheckCircle,
  BookOpen,
  CheckSquare,
  Square,
  Flame,
  MapPin,
  Star,
  Clock,
  ChevronDown
} from 'lucide-react';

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
  const now = new Date();
  const reviewDate = topic.nextReviewDate ? new Date(topic.nextReviewDate) : new Date();
  const isDueToday = reviewDate <= now;

  // Format relative days until next review (warm library tags)
  const getDueLabel = () => {
    if (isDueToday) return { text: 'Due Today', color: 'bg-[#F7C8D3]/35 text-[#B46A72] border-[#B46A72]/30 font-semibold' };
    const diffDays = Math.ceil((reviewDate - now) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) return { text: 'Due Tomorrow', color: 'bg-[#FFF7E6]/70 text-[#B46A72] border-[#B46A72]/25 font-medium' };
    return { text: `In ${diffDays} days`, color: 'glass-block text-[#6E7C8A] border-white/35 font-medium' };
  };

  const dueInfo = getDueLabel();

  // Review level labels with warm study sanctuary chips
  const getLevelBadge = (level) => {
    if (level === 0) return { label: 'L0 · New', bg: 'glass-block text-[#82919F] border-white/35' };
    if (level <= 2) return { label: `L${level} · Learning`, bg: 'bg-[#F7C8D3]/30 text-[#B46A72] border-[#B46A72]/25 font-semibold' };
    if (level <= 4) return { label: `L${level} · Retaining`, bg: 'bg-[#FFF7E6]/70 text-[#B46A72] border-[#B46A72]/30 font-semibold' };
    return { label: `L${level} · Mastered`, bg: 'bg-[#A8B58A]/25 text-[#486b36] border-[#A8B58A]/40 font-bold' };
  };

  const levelInfo = getLevelBadge(topic.reviewLevel || 0);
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

  // Translucent Card Border & Background (Warm Library Frosted Glass UI)
  const getBorderAccent = () => {
    if (isSelected) return 'ring-2 ring-[#B46A72] border-[#B46A72] shadow-md';
    if (topic.isWeakArea) return 'border-[#B46A72]/50 hover:border-[#B46A72]';
    if (isDueToday) return 'border-[#B46A72]/45 hover:border-[#B46A72]';
    if ((topic.reviewLevel || 0) >= 5) return 'border-[#A8B58A]/55 hover:border-[#A8B58A]';
    return 'border-white/40 hover:border-[#B46A72]/40';
  };

  // Star rating calculation (1 to 5 stars)
  const starCount = Math.max(1, Math.min(5, Math.ceil(((topic.reviewLevel || 0) + 1) * (5 / 7))));

  return (
    <div
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect(topic._id);
        }
      }}
      className={`glass-card rounded-2xl p-5 relative overflow-hidden group flex flex-col justify-between transition-all duration-300 backdrop-blur-xl shadow-[0_4px_24px_rgba(45,58,71,0.06)] cursor-default ${getBorderAccent()}`}
    >
      {/* Top Header Row with Course Code & Status Badges */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Bulk select checkbox */}
            {selectionMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleSelect) onToggleSelect(topic._id);
                }}
                className="text-[#B46A72] hover:text-[#9e535b] p-0.5 rounded transition"
              >
                {isSelected ? (
                  <CheckSquare className="w-4 h-4 text-[#B46A72]" />
                ) : (
                  <Square className="w-4 h-4 text-slate-300" />
                )}
              </button>
            )}

            {/* Course / Handout Tag */}
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full glass-block text-[#2D3A47] flex items-center gap-1.5 max-w-[200px] truncate shadow-2xs"
              title={topic.course || 'General'}
            >
              <MapPin className="w-3 h-3 text-[#B46A72] flex-shrink-0" />
              <span className="truncate">{topic.course || 'General Course'}</span>
            </span>

            {/* Weak Area badge */}
            {topic.isWeakArea && (
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F7C8D3]/35 text-[#B46A72] border border-[#B46A72]/25 flex items-center gap-1 shadow-2xs">
                <Flame className="w-3 h-3 text-[#B46A72] flex-shrink-0" />
                <span>Weak Area</span>
              </span>
            )}

            {/* Due badge */}
            <span className={`text-[10px] px-2.5 py-0.5 rounded-full border shadow-2xs ${dueInfo.color}`}>
              {dueInfo.text}
            </span>
          </div>

          {/* Delete button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(topic._id, topic.name);
            }}
            title="Delete Topic"
            className="text-slate-400 hover:text-[#B46A72] p-1.5 rounded-full hover:bg-white/50 transition opacity-60 group-hover:opacity-100"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Topic Name */}
        <h3 className="text-base font-bold text-[#2D3A47] leading-snug tracking-tight mb-3">
          {topic.name}
        </h3>
      </div>

      {/* 3 Translucent Metric Vignettes (Warm Frosted Glass UI Blocks) */}
      <div className="space-y-3 my-1">
        <div className="grid grid-cols-3 gap-2">
          
          {/* Box 1: Marks / Weightage */}
          <div className="h-16 rounded-xl glass-block p-2 flex flex-col items-center justify-between text-center shadow-xs overflow-hidden">
            <span className="text-[9px] uppercase font-bold text-[#6E7C8A] tracking-wider">Marks</span>
            <span className="text-sm font-extrabold text-[#2D3A47]">{topic.marks}m</span>
          </div>

          {/* Box 2: Difficulty Selector */}
          <div className="h-16 rounded-xl glass-block p-2 flex flex-col items-center justify-between text-center shadow-xs overflow-hidden">
            <span className="text-[9px] uppercase font-bold text-[#6E7C8A] tracking-wider">Diff (1-5)</span>
            <div className="w-full relative flex items-center justify-center">
              <select
                value={topic.difficulty || 3}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onDifficultyChange(topic._id, Number(e.target.value))}
                className="w-full max-w-[84px] h-5 glass-block text-[10px] font-bold text-[#2D3A47] text-center rounded-md border border-white/40 focus:outline-none focus:ring-1 focus:ring-[#B46A72] cursor-pointer transition shadow-2xs appearance-none px-1"
              >
                <option value="1">1 · Easy</option>
                <option value="2">2 · Fair</option>
                <option value="3">3 · Med</option>
                <option value="4">4 · Hard</option>
                <option value="5">5 · Max</option>
              </select>
              <ChevronDown className="w-2.5 h-2.5 text-[#6E7C8A] absolute right-1.5 pointer-events-none opacity-60" />
            </div>
          </div>

          {/* Box 3: Priority Score */}
          <div className="h-16 rounded-xl border border-[#B46A72]/25 bg-[#F7C8D3]/30 backdrop-blur-md p-2 flex flex-col items-center justify-between text-center shadow-xs overflow-hidden">
            <span className="text-[9px] uppercase font-bold text-[#B46A72] tracking-wider">Priority</span>
            <span className="text-sm font-extrabold text-[#B46A72]">
              {Number(topic.priorityScore || (topic.marks / (topic.difficulty || 3))).toFixed(2)}
            </span>
          </div>

        </div>

        {/* Rating and Reviews Row */}
        <div className="flex items-center justify-between text-xs px-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#2D3A47]">{topic.reviewLevel || 0}.0</span>
            <div className="flex text-amber-500">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-3.5 h-3.5 ${s <= starCount ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                />
              ))}
            </div>
            <span className="text-[11px] text-[#6E7C8A] font-medium">({topic.repetition || 0} reviews)</span>
          </div>

          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shadow-2xs ${levelInfo.bg}`}>
            {levelInfo.label}
          </span>
        </div>

        {/* Refined SM-2 Retention Widget */}
        <div className="glass-block p-2.5 rounded-xl space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[#6E7C8A] font-semibold flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#B46A72]" />
              SM-2 Retention:
            </span>
            <span className="font-bold text-[#2D3A47]">
              {topic.reviewLevel || 0}/6 ({masteryPercentage}%)
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {[1, 2, 3, 4, 5, 6].map((step) => {
              const isReached = (topic.reviewLevel || 0) >= step;
              return (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isReached
                      ? step <= 2
                        ? 'bg-[#F7C8D3]'
                        : step <= 4
                        ? 'bg-[#B46A72]'
                        : 'bg-[#486b36]'
                      : 'bg-stone-200/80'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[9px] text-[#82919F] pt-0.5">
            <span>Ease: <strong className="text-[#2D3A47]">{(topic.easeFactor || 2.5).toFixed(2)}</strong></span>
            <span className="truncate max-w-[140px]">{getLastReviewedText()}</span>
          </div>
        </div>
      </div>

      {/* Pill-Shaped Action Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onReview(topic);
          }}
          className="flex items-center justify-center gap-1.5 py-2 px-3 pill-btn-secondary text-xs font-semibold text-[#2D3A47] hover:text-[#B46A72] transition"
        >
          <CheckCircle className="w-3.5 h-3.5 text-[#B46A72]" />
          Review Quiz
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenTutor(topic);
          }}
          className="flex items-center justify-center gap-1.5 py-2 px-3 pill-btn-primary text-xs font-semibold text-[#FFF7E6] transition"
          title="Open AI Tutor"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#FFF7E6]" />
          AI Tutor
        </button>
      </div>

    </div>
  );
}
