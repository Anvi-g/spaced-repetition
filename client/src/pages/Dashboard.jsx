import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import TopicCard from '../components/TopicCard';
import ReviewModal from '../components/ReviewModal';
import HandoutUploader from '../components/HandoutUploader';
import LocalTutorDrawer from '../components/LocalTutorDrawer';
import AddTopicModal from '../components/AddTopicModal';
import {
  Brain,
  Calendar,
  Sparkles,
  BookOpen,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Layers,
  FileUp,
  Plus,
  Mail,
  Loader2,
  X,
  ExternalLink,
  ChevronRight,
  Award,
  BarChart3,
  Flame,
  Check,
  Trash2,
  CheckSquare,
  Square
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all' | 'due' | 'mastered' | 'new'
  const [selectedCourse, setSelectedCourse] = useState('all'); // 'all' or specific course name

  // Exam Countdown State
  const [examDate, setExamDate] = useState(() => {
    const saved = localStorage.getItem('study_matrix_exam_date');
    if (saved) return saved;
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });

  // FA Date and Reminder Offset State
  const [faDate, setFaDate] = useState(() => {
    const saved = localStorage.getItem('study_matrix_fa_date');
    if (saved) return saved;
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });

  const [faReminderDays, setFaReminderDays] = useState(() => {
    return localStorage.getItem('study_matrix_fa_reminder_days') || '3';
  });

  // Modal and Drawer States
  const [reviewingTopic, setReviewingTopic] = useState(null);
  const [tutorTopic, setTutorTopic] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailToast, setEmailToast] = useState(null);

  // Bulk Selection and Custom Delete Modal States
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTopicIds, setSelectedTopicIds] = useState([]);
  const [topicToDelete, setTopicToDelete] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  // Load topics from server
  const fetchTopics = async () => {
    try {
      const res = await api.get('/topics');
      setTopics(res.data.topics || []);
    } catch (err) {
      console.error('Failed to fetch topics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  // Update Exam Date
  const handleExamDateChange = (newDate) => {
    setExamDate(newDate);
    localStorage.setItem('study_matrix_exam_date', newDate);
  };

  const handleFaDateChange = (newDate) => {
    setFaDate(newDate);
    localStorage.setItem('study_matrix_fa_date', newDate);
  };

  const handleFaReminderDaysChange = (val) => {
    setFaReminderDays(val);
    localStorage.setItem('study_matrix_fa_reminder_days', val);
  };

  // Calculate Days Remaining
  const daysUntilExam = useMemo(() => {
    const target = new Date(examDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [examDate]);

  const daysUntilFa = useMemo(() => {
    const target = new Date(faDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [faDate]);

  // Difficulty change handler
  const handleDifficultyChange = async (id, newDifficulty) => {
    try {
      const res = await api.put(`/topics/${id}/difficulty`, { difficulty: newDifficulty });
      setTopics((prev) =>
        prev
          .map((t) => (t._id === id ? res.data.topic : t))
          .sort((a, b) => b.priorityScore - a.priorityScore)
      );
    } catch (err) {
      console.error('Failed to update difficulty:', err);
    }
  };

  // Delete topic handler - Opens smooth in-app confirmation modal
  const handleDeleteTopic = (id, name) => {
    const target = topics.find((t) => t._id === id) || { _id: id, name: name || 'this topic' };
    setTopicToDelete(target);
  };

  const handleConfirmDeleteTopic = async () => {
    if (!topicToDelete) return;
    try {
      await api.delete(`/topics/${topicToDelete._id}`);
      setTopics((prev) => prev.filter((t) => t._id !== topicToDelete._id));
      setSelectedTopicIds((prev) => prev.filter((i) => i !== topicToDelete._id));
      setEmailToast(`Deleted topic "${topicToDelete.name}"`);
      setTimeout(() => setEmailToast(null), 4000);
    } catch (err) {
      console.error('Failed to delete topic:', err);
    } finally {
      setTopicToDelete(null);
    }
  };

  // Delete all topics from a course / CHO handout
  const handleConfirmDeleteCourse = async () => {
    if (!courseToDelete) return;
    try {
      const res = await api.delete(`/topics/course/${encodeURIComponent(courseToDelete.course)}`);
      setTopics((prev) => prev.filter((t) => (t.course || 'General') !== courseToDelete.course));
      if (selectedCourse === courseToDelete.course) {
        setSelectedCourse('all');
      }
      setEmailToast(res.data.message || `Deleted all topics from "${courseToDelete.course}"`);
      setTimeout(() => setEmailToast(null), 5000);
    } catch (err) {
      console.error('Failed to delete course:', err);
    } finally {
      setCourseToDelete(null);
    }
  };

  // Bulk selection handlers
  const handleToggleSelectTopic = (id) => {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    if (selectedTopicIds.length === filteredTopics.length) {
      setSelectedTopicIds([]);
    } else {
      setSelectedTopicIds(filteredTopics.map((t) => t._id));
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedTopicIds.length === 0) return;
    try {
      await api.delete('/topics/bulk', {
        data: { topicIds: selectedTopicIds }
      });
      setTopics((prev) => prev.filter((t) => !selectedTopicIds.includes(t._id)));
      setEmailToast(`Deleted ${selectedTopicIds.length} topics successfully.`);
      setTimeout(() => setEmailToast(null), 5000);
      setSelectedTopicIds([]);
      setSelectionMode(false);
    } catch (err) {
      console.error('Failed to bulk delete topics:', err);
    }
  };

  // Post-review update handler
  const handleTopicUpdated = (updated) => {
    setTopics((prev) =>
      prev.map((t) => (t._id === updated._id ? updated : t))
    );
  };

  // ! Course Handout (CHO) Grouping & Accountability Breakdown
  const choBreakdown = useMemo(() => {
    const groups = {};
    const now = new Date();

    topics.forEach((t) => {
      const course = t.course || 'General';
      if (!groups[course]) {
        groups[course] = {
          course,
          total: 0,
          reviewed: 0,
          mastered: 0,
          dueToday: 0,
          totalMarks: 0,
          levelCounts: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
        };
      }
      groups[course].total += 1;
      groups[course].totalMarks += (t.marks || 0);
      if (t.repetition > 0) groups[course].reviewed += 1;
      if (t.reviewLevel >= 5) groups[course].mastered += 1;
      if (!t.nextReviewDate || new Date(t.nextReviewDate) <= now) groups[course].dueToday += 1;

      const lvl = Math.min(6, Math.max(0, t.reviewLevel || 0));
      groups[course].levelCounts[lvl] = (groups[course].levelCounts[lvl] || 0) + 1;
    });

    return Object.values(groups).map((g) => ({
      ...g,
      coveragePct: g.total > 0 ? Math.round((g.reviewed / g.total) * 100) : 0,
      masteryPct: g.total > 0 ? Math.round((g.mastered / g.total) * 100) : 0
    })).sort((a, b) => b.total - a.total);
  }, [topics]);

  // Statistics Computations (Accountable to Selected Course / CHO)
  const stats = useMemo(() => {
    const activeList = selectedCourse === 'all'
      ? topics
      : topics.filter((t) => (t.course || 'General') === selectedCourse);

    const total = activeList.length;
    const now = new Date();
    const dueToday = activeList.filter((t) => !t.nextReviewDate || new Date(t.nextReviewDate) <= now).length;
    const mastered = activeList.filter((t) => t.reviewLevel >= 5).length;
    const totalWeightage = activeList.reduce((acc, curr) => acc + (curr.marks || 0), 0);
    const reviewedCount = activeList.filter((t) => t.repetition > 0).length;
    const coveragePct = total > 0 ? Math.round((reviewedCount / total) * 100) : 0;

    // Individual Retention Stage Breakdown
    const retentionBuckets = {
      new: activeList.filter((t) => (t.reviewLevel || 0) === 0).length,
      learning: activeList.filter((t) => (t.reviewLevel || 0) >= 1 && (t.reviewLevel || 0) <= 2).length,
      retaining: activeList.filter((t) => (t.reviewLevel || 0) >= 3 && (t.reviewLevel || 0) <= 4).length,
      mastered: activeList.filter((t) => (t.reviewLevel || 0) >= 5).length,
    };

    return { total, dueToday, mastered, totalWeightage, reviewedCount, coveragePct, retentionBuckets };
  }, [topics, selectedCourse]);

  // Filtered Topics (by search, due/status filter, and selected course)
  const filteredTopics = useMemo(() => {
    const now = new Date();
    return topics
      .filter((t) => {
        // Course / CHO accountability filter
        if (selectedCourse !== 'all' && (t.course || 'General') !== selectedCourse) {
          return false;
        }

        const matchesSearch =
          t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (t.module && t.module.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (t.course && t.course.toLowerCase().includes(searchQuery.toLowerCase()));

        if (!matchesSearch) return false;

        if (selectedFilter === 'due') {
          return !t.nextReviewDate || new Date(t.nextReviewDate) <= now;
        }
        if (selectedFilter === 'mastered') {
          return t.reviewLevel >= 5;
        }
        if (selectedFilter === 'new') {
          return (t.reviewLevel || 0) === 0;
        }
        return true;
      })
      .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));
  }, [topics, searchQuery, selectedFilter, selectedCourse]);

  // High priority due topics for today
  const dueTodayTopics = useMemo(() => {
    const now = new Date();
    return topics.filter((t) => !t.nextReviewDate || new Date(t.nextReviewDate) <= now);
  }, [topics]);

  // Dynamic Email Generation
  const recipientEmail = user?.email || 'gogia.413ana@gmail.com';
  const recipientName = user?.name || 'Anvi';

  const emailSubject = `[Study Matrix] FA Study Reminder - Priority Revision Plan (${daysUntilFa} Days Remaining)`;
  
  const emailBody = useMemo(() => {
    const topTopics = topics.slice(0, 7);
    const listStr = topTopics.length > 0 
      ? topTopics.map((t, i) => `${i + 1}. [${t.course || 'General'}] ${t.name}\n   - Priority: ${Number(t.priorityScore).toFixed(2)} (Marks: ${t.marks}m, Diff: ${t.difficulty}/5)\n   - SM-2 Level: L${t.reviewLevel || 0} (${t.repetition || 0} reviews completed)\n   - Next Scheduled Review: ${t.nextReviewDate ? new Date(t.nextReviewDate).toLocaleDateString() : 'Due Today'}`).join('\n\n')
      : 'No syllabus topics currently queued.';

    return `Hi ${recipientName},

This is your automated Study Matrix revision reminder for your upcoming Formative Assessment (FA).

📅 FA Exam Date: ${new Date(faDate).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} (in ${daysUntilFa} days)
⏰ Reminder Schedule: ${faReminderDays} days early
📊 Total Syllabus Topics: ${stats.total} | Mastered (L5+): ${stats.mastered} | Reviews Due Today: ${stats.dueToday}

⚡ TOP HIGH-YIELD TOPICS TO REVISE FIRST (Ordered by Priority Score = Marks / Difficulty):
${listStr}

💡 High-Retention Study Strategy:
1. Revise topics with Priority Score >= 4.0 first.
2. Test yourself using Active Recall before checking notes.
3. Grade each review 1-5 in Study Matrix to let the SuperMemo SM-2 algorithm calculate optimal spaced repetition intervals.

Best of luck with your revision!
— Study Matrix Priority Planner
Localhost: http://localhost:3001`;
  }, [recipientName, faDate, daysUntilFa, faReminderDays, stats, topics]);

  const handleOpenMailApp = () => {
    const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    window.location.href = mailtoUrl;
    setIsEmailModalOpen(false);
    setEmailToast(`Mail app opened with reminder for ${recipientEmail}!`);
    setTimeout(() => setEmailToast(null), 5000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19] text-slate-100 relative overflow-x-hidden">
      
      {/* Ambient Backdrop Glows */}
      <div className="absolute top-[-15%] left-[-10%] w-[55%] h-[55%] rounded-full bg-indigo-900/20 blur-[130px] animate-float pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-900/15 blur-[120px] animate-float-delayed pointer-events-none" />

      {/* Top Navbar */}
      <Navbar
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenAddTopic={() => setIsAddOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 z-10">
        
        {/* LEFT COLUMN: Stats, CHO Accountability, Exam Countdown (4 Cols) */}
        <aside className="lg:col-span-4 space-y-6">
          
          {/* Main Study Statistics Card (Accountable to Selected Course) */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative">
            
            {/* Header with Course Selector */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1.5 truncate">
                <BarChart3 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                <span className="truncate">
                  {selectedCourse === 'all' ? 'All Syllabi Stats' : `${selectedCourse}`}
                </span>
              </h3>
              <span className="text-indigo-400 font-mono text-[11px] font-bold flex-shrink-0">
                {stats.coveragePct}% Covered
              </span>
            </div>

            {/* Course Filter Dropdown right inside the stats widget */}
            {choBreakdown.length > 1 && (
              <div className="mb-4">
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-750 text-indigo-300 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer transition truncate"
                >
                  <option value="all">📚 All Imported Syllabi ({topics.length} topics)</option>
                  {choBreakdown.map((g) => (
                    <option key={g.course} value={g.course}>
                      📘 {g.course} ({g.total} topics • {g.coveragePct}% reviewed)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Syllabus Coverage Progress Bar */}
            <div className="space-y-1 mb-5">
              <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                <div
                  className="bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-500 h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${stats.coveragePct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 pt-1">
                <span>{stats.reviewedCount} reviewed</span>
                <span>{stats.total} total syllabus topics</span>
              </div>
            </div>

            {/* 4-Box Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-center">
                <span className="block text-2xl font-extrabold text-white">{stats.total}</span>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Topics</span>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-center">
                <span className="block text-2xl font-extrabold text-rose-400">{stats.dueToday}</span>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Due Today</span>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-center">
                <span className="block text-2xl font-extrabold text-emerald-400">{stats.mastered}</span>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Mastered (L5+)</span>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-center">
                <span className="block text-2xl font-extrabold text-indigo-300">{stats.totalWeightage}m</span>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Exam Weight</span>
              </div>
            </div>

            {/* Individual Retention Stages Distribution (Accountability Breakdown) */}
            <div className="bg-slate-950/70 border border-slate-850 rounded-xl p-3 space-y-2 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                SM-2 Knowledge Retention Distribution
              </span>

              {/* Stacked multi-color distribution bar */}
              <div className="w-full h-2 rounded-full overflow-hidden bg-slate-900 flex">
                <div
                  style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.new / stats.total) * 100 : 0}%` }}
                  className="bg-slate-700 transition-all duration-300"
                  title={`New: ${stats.retentionBuckets.new}`}
                />
                <div
                  style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.learning / stats.total) * 100 : 0}%` }}
                  className="bg-amber-400 transition-all duration-300"
                  title={`Learning: ${stats.retentionBuckets.learning}`}
                />
                <div
                  style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.retaining / stats.total) * 100 : 0}%` }}
                  className="bg-indigo-400 transition-all duration-300"
                  title={`Retaining: ${stats.retentionBuckets.retaining}`}
                />
                <div
                  style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.mastered / stats.total) * 100 : 0}%` }}
                  className="bg-emerald-400 transition-all duration-300"
                  title={`Mastered: ${stats.retentionBuckets.mastered}`}
                />
              </div>

              {/* Legend with exact topic counts */}
              <div className="grid grid-cols-4 gap-1 text-center text-[9px] pt-1 font-semibold">
                <div className="text-slate-400">
                  <span className="block text-xs font-bold text-slate-300">{stats.retentionBuckets.new}</span>
                  <span>New</span>
                </div>
                <div className="text-amber-400">
                  <span className="block text-xs font-bold text-amber-300">{stats.retentionBuckets.learning}</span>
                  <span>Learning</span>
                </div>
                <div className="text-indigo-400">
                  <span className="block text-xs font-bold text-indigo-300">{stats.retentionBuckets.retaining}</span>
                  <span>Retaining</span>
                </div>
                <div className="text-emerald-400">
                  <span className="block text-xs font-bold text-emerald-300">{stats.retentionBuckets.mastered}</span>
                  <span>Mastered</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/40 border border-slate-800/60 rounded-xl p-3 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5 text-indigo-400" />
                Algorithm:
              </span>
              <span className="font-semibold text-slate-200">SuperMemo SM-2</span>
            </div>
          </div>

          {/* Course Handout (CHO) Progress Accountability Card */}
          {choBreakdown.length > 0 && (
            <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                  CHO Handout Accountability
                </h3>
                {selectedCourse !== 'all' && (
                  <button
                    onClick={() => setSelectedCourse('all')}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold"
                  >
                    View All
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                Click any Course Handout to focus your study queue and review stats:
              </p>

              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {choBreakdown.map((g) => {
                  const isSelected = selectedCourse === g.course;
                  return (
                    <div
                      key={g.course}
                      onClick={() => setSelectedCourse(isSelected ? 'all' : g.course)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-950/60 border-indigo-500/60 shadow-md shadow-indigo-500/10'
                          : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-850 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className="text-slate-200 truncate max-w-[170px]" title={g.course}>
                          {g.course}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-indigo-400 font-mono text-[11px]">
                            {g.coveragePct}%
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCourseToDelete(g);
                            }}
                            title={`Delete all ${g.total} topics in "${g.course}"`}
                            className="text-slate-500 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-800 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Mini progress line */}
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden mb-1.5">
                        <div
                          className="bg-gradient-to-r from-indigo-500 to-purple-500 h-1.5 rounded-full"
                          style={{ width: `${g.coveragePct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{g.reviewed} of {g.total} reviewed</span>
                        <span className="text-rose-400 font-semibold">{g.dueToday} due</span>
                        <span className="text-indigo-300 font-semibold">{g.totalMarks}m</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exam Countdown Card */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 text-slate-800/20 text-7xl font-black select-none pointer-events-none">
              DAYS
            </div>

            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase mb-3 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
              Exam Countdown
            </h3>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-4xl font-extrabold text-indigo-400">{daysUntilExam}</span>
              <span className="text-slate-400 text-sm">days remaining</span>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Set Exam Date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => handleExamDateChange(e.target.value)}
                className="w-full bg-slate-950/70 border border-slate-800 hover:border-slate-700 rounded-xl px-3 py-2 text-xs text-indigo-300 focus:outline-none focus:border-indigo-500 cursor-pointer transition"
              />
            </div>
          </div>

          {/* FA Study Reminders & Email Generator Card */}
          <div className="glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 text-slate-800/20 text-7xl font-black select-none pointer-events-none">
              MAIL
            </div>

            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase mb-2 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-emerald-400" />
              FA Study Reminders
            </h3>

            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Configure your Formative Assessment (FA) date and trigger reminders directly to <strong className="text-emerald-400">{recipientEmail}</strong>.
            </p>

            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Set FA Date
                </label>
                <input
                  type="date"
                  value={faDate}
                  onChange={(e) => handleFaDateChange(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-300 focus:outline-none focus:border-emerald-500 cursor-pointer transition"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Remind Early (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={faReminderDays}
                  onChange={(e) => handleFaReminderDaysChange(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-300 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <button
              onClick={() => setIsEmailModalOpen(true)}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-semibold rounded-xl py-2.5 text-xs shadow-md shadow-emerald-500/20 transition flex items-center justify-center gap-2"
            >
              <Mail className="w-3.5 h-3.5" />
              Preview & Send FA Reminder
            </button>
          </div>

        </aside>

        {/* RIGHT COLUMN: Priority Matrix & Due Deck (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Due Today Banner (if pending reviews) */}
          {dueTodayTopics.length > 0 && (
            <div className="bg-gradient-to-r from-indigo-950/70 via-purple-950/50 to-slate-900/80 border border-indigo-500/30 rounded-2xl p-5 shadow-lg relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center font-bold">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-white leading-tight">
                      {dueTodayTopics.length} Review{dueTodayTopics.length > 1 ? 's' : ''} Due Today!
                    </h4>
                    <p className="text-xs text-slate-300">
                      SuperMemo SM-2 has flagged these topics to prevent memory decay.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedFilter('due')}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition self-start sm:self-auto"
                >
                  View Due Deck
                </button>
              </div>
            </div>
          )}

          {/* Active Course Filter Alert Banner (if a CHO is selected) */}
          {selectedCourse !== 'all' && (
            <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-indigo-200">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>
                  Filtering by CHO Handout: <strong className="text-white">{selectedCourse}</strong> ({filteredTopics.length} topics)
                </span>
              </div>
              <button
                onClick={() => setSelectedCourse('all')}
                className="text-xs font-semibold text-indigo-300 hover:text-white flex items-center gap-1 transition"
              >
                Clear Filter <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Queue Header & Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl p-4">
            
            {/* Search Bar */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics, modules, or courses..."
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
              />
            </div>

            {/* Filter Pills & Bulk Select Toggle */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all', label: 'All' },
                { id: 'due', label: `Due (${stats.dueToday})` },
                { id: 'mastered', label: `Mastered (${stats.mastered})` },
                { id: 'new', label: 'New' }
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setSelectedFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedFilter === pill.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-850 hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}

              {/* Bulk Selection Toggle */}
              <button
                type="button"
                onClick={() => {
                  setSelectionMode(!selectionMode);
                  if (selectionMode) setSelectedTopicIds([]);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                  selectionMode
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                    : 'bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-700/50'
                }`}
                title={selectionMode ? 'Exit selection mode' : 'Select multiple topics to delete'}
              >
                <CheckSquare className="w-3.5 h-3.5 text-indigo-400" />
                <span>{selectionMode ? 'Done Selecting' : 'Bulk Select'}</span>
              </button>
            </div>

          </div>

          {/* Priority Queue Topics List */}
          {loading ? (
            <div className="py-24 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Loading your study queue...</p>
            </div>
          ) : filteredTopics.length === 0 ? (
            <div className="glass-panel rounded-2xl p-12 text-center space-y-4 border-dashed">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 mx-auto flex items-center justify-center">
                <BookOpen className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white">Your Study Queue is Empty</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                  {selectedCourse !== 'all'
                    ? `No topics found in "${selectedCourse}". Try switching courses or clearing filters.`
                    : 'Import a course handout PDF or add custom topics to schedule them based on your priority score.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => setIsUploadOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5"
                >
                  <FileUp className="w-4 h-4" />
                  Import Handout PDF
                </button>
                <button
                  onClick={() => setIsAddOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700/60 text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-indigo-400" />
                  Add Custom Topic
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTopics.map((topic) => (
                <TopicCard
                  key={topic._id}
                  topic={topic}
                  selectionMode={selectionMode}
                  isSelected={selectedTopicIds.includes(topic._id)}
                  onToggleSelect={handleToggleSelectTopic}
                  onReview={(t) => setReviewingTopic(t)}
                  onOpenTutor={(t) => setTutorTopic(t)}
                  onDifficultyChange={handleDifficultyChange}
                  onDelete={handleDeleteTopic}
                />
              ))}
            </div>
          )}

        </div>

      </main>

      {/* Review Modal */}
      {reviewingTopic && (
        <ReviewModal
          topic={reviewingTopic}
          dueTopics={dueTodayTopics}
          onClose={() => setReviewingTopic(null)}
          onSelectTopic={(next) => setReviewingTopic(next)}
          onReviewSuccess={(updated) => {
            handleTopicUpdated(updated);
          }}
        />
      )}

      {/* Course Handout PDF Ingestion Modal */}
      {isUploadOpen && (
        <HandoutUploader
          onClose={() => setIsUploadOpen(false)}
          onImportSuccess={() => {
            fetchTopics();
            setIsUploadOpen(false);
          }}
        />
      )}

      {/* Add Custom Topic Modal */}
      {isAddOpen && (
        <AddTopicModal
          isOpen={isAddOpen}
          onClose={() => setIsAddOpen(false)}
          onTopicAdded={(newTopic) => {
            setTopics((prev) => [newTopic, ...prev].sort((a, b) => b.priorityScore - a.priorityScore));
          }}
        />
      )}

      {/* Local AI Tutor Slide-out Drawer */}
      {tutorTopic && (
        <LocalTutorDrawer
          topic={tutorTopic}
          isOpen={!!tutorTopic}
          onClose={() => setTutorTopic(null)}
          onTopicUpdated={handleTopicUpdated}
        />
      )}

      {/* FA Study Reminder Email Preview Modal */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          {/* Backdrop click listener */}
          <div className="fixed inset-0" onClick={() => setIsEmailModalOpen(false)} />

          <div className="bg-[#12192b] border border-slate-800 shadow-2xl rounded-2xl w-full max-w-lg max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto">
            <div className="px-5 sm:px-6 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Email Study Plan</h3>
              </div>
              <button
                onClick={() => setIsEmailModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">To</label>
                <div className="bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-emerald-400 font-semibold">
                  {recipientEmail}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Subject</label>
                <div className="bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-300 font-medium truncate">
                  {emailSubject}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Message Preview</label>
                <pre className="bg-slate-950 border border-slate-850 rounded-xl p-3.5 sm:p-4 text-xs text-slate-300 font-sans whitespace-pre-wrap leading-relaxed max-h-44 sm:max-h-56 overflow-y-auto">
{emailBody}
                </pre>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2.5 border-t border-slate-800 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEmailModalOpen(false);
                    setEmailToast(`Study plan reminder sent successfully (Simulation to ${recipientEmail}).`);
                    setTimeout(() => setEmailToast(null), 5000);
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-750 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-semibold shadow-sm transition"
                >
                  Send (Simulation)
                </button>
                <button
                  type="button"
                  onClick={handleOpenMailApp}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 text-white text-xs font-semibold shadow-md shadow-emerald-500/20 transition flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Mail App
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Topic Delete Confirmation Modal */}
      {topicToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          {/* Backdrop click listener */}
          <div className="fixed inset-0" onClick={() => setTopicToDelete(null)} />

          <div className="bg-[#12192b] border border-slate-800 shadow-2xl rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="px-5 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2 text-rose-400">
                <Trash2 className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white">Delete Study Topic</h3>
              </div>
              <button onClick={() => setTopicToDelete(null)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <p className="text-xs text-slate-300 leading-relaxed">
                Are you sure you want to remove <strong className="text-white">"{topicToDelete.name}"</strong> from your spaced repetition schedule?
              </p>
              <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-850 text-[11px] text-slate-400">
                Course: <span className="text-slate-200">{topicToDelete.course || 'General'}</span> • Weight: <span className="text-slate-200">{topicToDelete.marks}m</span>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setTopicToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteTopic}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Topic
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Course / Handout Delete Confirmation Modal */}
      {courseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          {/* Backdrop click listener */}
          <div className="fixed inset-0" onClick={() => setCourseToDelete(null)} />

          <div className="bg-[#12192b] border border-slate-800 shadow-2xl rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="px-5 py-4 bg-rose-950/40 border-b border-rose-900/50 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2 text-rose-400">
                <Trash2 className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white">Clear Course Handout</h3>
              </div>
              <button onClick={() => setCourseToDelete(null)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <p className="text-xs text-slate-300 leading-relaxed">
                Are you sure you want to delete all <strong className="text-white">{courseToDelete.total} topics</strong> belonging to <strong className="text-white">"{courseToDelete.course}"</strong>?
              </p>
              <p className="text-[11px] text-amber-300/80 bg-amber-950/30 p-2.5 rounded-xl border border-amber-500/20">
                ⚠️ This will completely remove all syllabus topics imported from this CHO handout.
              </p>
              <div className="pt-2 flex items-center justify-end gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setCourseToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteCourse}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete All {courseToDelete.total} Topics
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selectionMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#161f36] border border-slate-700 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom duration-200">
          <div className="text-xs text-slate-200 font-semibold flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold">
              {selectedTopicIds.length}
            </span>
            <span>selected</span>
          </div>

          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium px-2 py-1 rounded-lg hover:bg-slate-800 transition"
          >
            {selectedTopicIds.length === filteredTopics.length ? 'Deselect All' : 'Select All in View'}
          </button>

          <div className="h-4 w-px bg-slate-700" />

          <button
            type="button"
            onClick={() => {
              setSelectionMode(false);
              setSelectedTopicIds([]);
            }}
            className="text-xs text-slate-400 hover:text-white px-2 py-1 transition"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={selectedTopicIds.length === 0}
            onClick={handleConfirmBulkDelete}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Selected ({selectedTopicIds.length})
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {emailToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold animate-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-4 h-4 text-white" />
          <span>{emailToast}</span>
        </div>
      )}

    </div>
  );
}
