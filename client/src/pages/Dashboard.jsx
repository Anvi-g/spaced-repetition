import React, { useState, useEffect, useMemo, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getCookie, setCookie } from '../utils/cookieStorage';
import Navbar from '../components/Navbar';
import TopicCard from '../components/TopicCard';
import ReviewModal from '../components/ReviewModal';
import HandoutUploader from '../components/HandoutUploader';
import LocalTutorDrawer from '../components/LocalTutorDrawer';
import AddTopicModal from '../components/AddTopicModal';
import SanctuaryBackground from '../components/SanctuaryBackground';
import AdminModal from '../components/AdminModal';
import {
  Brain,
  Calendar,
  BookOpen,
  Search,
  CheckCircle2,
  Clock,
  FileUp,
  Plus,
  Mail,
  Loader2,
  X,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  BarChart3,
  Trash2,
  CheckSquare,
  Square,
  ListOrdered,
  LayoutGrid,
  ArrowRight,
  Coffee,
  SlidersHorizontal,
  Sparkles,
  AlertCircle,
  RotateCcw,
  Flame
} from 'lucide-react';

const GRID_PAGE_SIZE = 8;

function buildDefaultAcademicDates() {
  const today = new Date();
  const fa = new Date(today);
  fa.setDate(fa.getDate() + 7);
  const mid = new Date(today);
  mid.setDate(mid.getDate() + 21);
  const comp = new Date(today);
  comp.setDate(comp.getDate() + 45);
  return {
    fa: fa.toISOString().split('T')[0],
    midsem: mid.toISOString().split('T')[0],
    compre: comp.toISOString().split('T')[0],
    reminderDays: 3,
    selectedMilestone: 'fa'
  };
}

export default function Dashboard() {
  const { user } = useAuth();
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all' | 'due' | 'weak' | 'mastered' | 'new'
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [visibleGridCount, setVisibleGridCount] = useState(GRID_PAGE_SIZE);

  const userDatesKey = user?.id || user?._id ? `study_matrix_academic_dates_${user.id || user._id}` : 'study_matrix_academic_dates';

  // Academic Calendar Exam Dates State - synced with server profile & browser cookies
  const [academicDates, setAcademicDates] = useState(() => {
    const defaults = buildDefaultAcademicDates();
    const serverCal = user?.academicCalendar;
    if (serverCal && (serverCal.fa || serverCal.midsem || serverCal.compre)) {
      return {
        fa: serverCal.fa || defaults.fa,
        midsem: serverCal.midsem || defaults.midsem,
        compre: serverCal.compre || defaults.compre,
        reminderDays: serverCal.reminderDays || 3,
        selectedMilestone: serverCal.selectedMilestone || 'fa'
      };
    }
    const saved = getCookie(userDatesKey) || getCookie('study_matrix_academic_dates');
    if (saved) {
      try {
        return { ...defaults, ...(typeof saved === 'object' ? saved : JSON.parse(saved)) };
      } catch (_) {}
    }
    return defaults;
  });

  // Load synced academic calendar from backend whenever user session loads
  useEffect(() => {
    if (!user?.id && !user?._id) return;
    let active = true;
    const defaults = buildDefaultAcademicDates();
    const userKey = `study_matrix_academic_dates_${user.id || user._id}`;

    const savedUserDates = getCookie(userKey);
    if (savedUserDates) {
      try {
        setAcademicDates({ ...defaults, ...(typeof savedUserDates === 'object' ? savedUserDates : JSON.parse(savedUserDates)) });
      } catch (_) {}
    }

    api.get('/auth/calendar')
      .then((res) => {
        if (!active) return;
        const cal = res.data?.academicCalendar;
        if (cal && (cal.fa || cal.midsem || cal.compre)) {
          const merged = {
            fa: cal.fa || defaults.fa,
            midsem: cal.midsem || defaults.midsem,
            compre: cal.compre || defaults.compre,
            reminderDays: cal.reminderDays || 3,
            selectedMilestone: cal.selectedMilestone || 'fa'
          };
          setAcademicDates(merged);
          setCookie(userKey, merged);
        }
      })
      .catch(() => {
        // Ignore offline/network fallback; cookie state stays intact
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?._id]);

  const [showCalendarEdit, setShowCalendarEdit] = useState(false);

  // Mini Calendar grid computation
  const miniCalendar = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const monthName = today.toLocaleString('default', { month: 'long' }).toUpperCase();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return { year, month, monthName, todayDate: today.getDate(), cells };
  }, []);

  // Square cards view mode: 'grid' or 'sequence'
  const [cardViewMode, setCardViewMode] = useState('grid');

  // Independent Sequence State per Subject (e.g. BEE vs DNN)
  const [activeSequenceCourse, setActiveSequenceCourse] = useState('all');
  const [courseSequenceIndexes, setCourseSequenceIndexes] = useState({});

  // Modal and Drawer States
  const [reviewingTopic, setReviewingTopic] = useState(null);
  const [tutorTopic, setTutorTopic] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailToast, setEmailToast] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');

  // Bulk Selection and Delete Modal States
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTopicIds, setSelectedTopicIds] = useState([]);
  const [topicToDelete, setTopicToDelete] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  // Section references for smooth scrolling
  const queueRef = useRef(null);
  const calendarRef = useRef(null);
  const statsRef = useRef(null);
  const calendarSyncTimerRef = useRef(null);

  useEffect(() => {
    setVisibleGridCount(GRID_PAGE_SIZE);
  }, [searchQuery, selectedFilter, selectedCourse, cardViewMode]);

  useEffect(() => {
    return () => {
      if (calendarSyncTimerRef.current) clearTimeout(calendarSyncTimerRef.current);
    };
  }, []);

  // Load topics from server
  const fetchTopics = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const res = await api.get('/topics');
      setTopics(res.data.topics || []);
    } catch (err) {
      console.error('Failed to fetch topics:', err);
      setFetchError(err.response?.data?.message || 'Unable to load your syllabus topics. Please check that the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  // Update Academic Calendar milestone dates - saved to cookies & synced to backend profile
  const updateAcademicDate = (field, value) => {
    setAcademicDates((prev) => {
      const updated = { ...prev, [field]: value };
      setCookie(userDatesKey, updated);

      if (calendarSyncTimerRef.current) clearTimeout(calendarSyncTimerRef.current);
      calendarSyncTimerRef.current = setTimeout(() => {
        api.put('/auth/calendar', {
          fa: updated.fa || '',
          midsem: updated.midsem || '',
          compre: updated.compre || '',
          reminderDays: Math.min(30, Math.max(1, Number(updated.reminderDays) || 3)),
          selectedMilestone: ['fa', 'midsem', 'compre'].includes(updated.selectedMilestone)
            ? updated.selectedMilestone
            : 'fa'
        }).catch(() => {});
      }, 350);

      return updated;
    });
  };

  // Helper to calculate days remaining
  const calculateDaysRemaining = (dateStr) => {
    if (!dateStr) return 0;
    const target = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  };

  // Live countdowns for Academic Calendar milestones
  const daysUntilFa = useMemo(() => calculateDaysRemaining(academicDates.fa), [academicDates.fa]);
  const daysUntilMidsem = useMemo(() => calculateDaysRemaining(academicDates.midsem), [academicDates.midsem]);
  const daysUntilCompre = useMemo(() => calculateDaysRemaining(academicDates.compre), [academicDates.compre]);

  const activeMilestoneDays = useMemo(() => {
    if (academicDates.selectedMilestone === 'midsem') return daysUntilMidsem;
    if (academicDates.selectedMilestone === 'compre') return daysUntilCompre;
    return daysUntilFa;
  }, [academicDates.selectedMilestone, daysUntilFa, daysUntilMidsem, daysUntilCompre]);

  const activeMilestoneName = useMemo(() => {
    if (academicDates.selectedMilestone === 'midsem') return 'Mid-Semester Exam';
    if (academicDates.selectedMilestone === 'compre') return 'Comprehensive Exam (Compre)';
    return 'Formative Assessment (FA / Quiz)';
  }, [academicDates.selectedMilestone]);

  // Unique Subjects/Courses Available in Syllabus
  const availableCourses = useMemo(() => {
    const list = Array.from(new Set(topics.map((t) => t.course || 'General'))).filter(Boolean);
    return list.length > 0 ? list : ['General Course'];
  }, [topics]);

  // Subject sequence selection logic
  const currentSequenceSubject = useMemo(() => {
    if (activeSequenceCourse !== 'all' && availableCourses.includes(activeSequenceCourse)) {
      return activeSequenceCourse;
    }
    if (selectedCourse !== 'all' && availableCourses.includes(selectedCourse)) {
      return selectedCourse;
    }
    return availableCourses[0] || 'General Course';
  }, [activeSequenceCourse, selectedCourse, availableCourses]);

  // Topics filtered for the active sequence subject
  const subjectSequenceTopics = useMemo(() => {
    return topics.filter((t) => (t.course || 'General Course') === currentSequenceSubject);
  }, [topics, currentSequenceSubject]);

  // Clamped sequence index for this subject
  const currentSubjectIndex = courseSequenceIndexes[currentSequenceSubject] || 0;
  const clampedSubjectIndex = Math.min(
    Math.max(0, currentSubjectIndex),
    Math.max(0, subjectSequenceTopics.length - 1)
  );

  const handleNextInSubjectSequence = () => {
    if (clampedSubjectIndex < subjectSequenceTopics.length - 1) {
      setCourseSequenceIndexes((prev) => ({
        ...prev,
        [currentSequenceSubject]: clampedSubjectIndex + 1
      }));
    }
  };

  const handlePrevInSubjectSequence = () => {
    if (clampedSubjectIndex > 0) {
      setCourseSequenceIndexes((prev) => ({
        ...prev,
        [currentSequenceSubject]: clampedSubjectIndex - 1
      }));
    }
  };

  const handleSelectSequenceSubject = (courseName) => {
    setActiveSequenceCourse(courseName);
    if (courseSequenceIndexes[courseName] === undefined) {
      setCourseSequenceIndexes((prev) => ({
        ...prev,
        [courseName]: 0
      }));
    }
  };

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

  // Toggle Weak Area handler
  const handleToggleWeak = async (id) => {
    try {
      const res = await api.put(`/topics/${id}/weak`);
      if (res.data?.topic) {
        setTopics((prev) =>
          prev
            .map((t) => (t._id === id ? res.data.topic : t))
            .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))
        );
      }
    } catch (err) {
      console.error('Failed to toggle weak area:', err);
    }
  };

  // Batch mark selected topics as weak areas via /topics/weak-batch
  const handleBulkMarkWeak = async () => {
    if (selectedTopicIds.length === 0) return;
    try {
      const existingWeakIds = topics.filter((t) => t.isWeakArea).map((t) => t._id);
      const allSelectedAlreadyWeak = selectedTopicIds.every((id) => existingWeakIds.includes(id));
      const nextWeakIds = allSelectedAlreadyWeak
        ? existingWeakIds.filter((id) => !selectedTopicIds.includes(id))
        : Array.from(new Set([...existingWeakIds, ...selectedTopicIds]));

      const res = await api.put('/topics/weak-batch', { weakTopicIds: nextWeakIds });
      if (Array.isArray(res.data?.topics)) {
        setTopics(res.data.topics);
      }
      setEmailToast(
        allSelectedAlreadyWeak
          ? `Removed Weak Area flag from ${selectedTopicIds.length} topic(s).`
          : `Marked ${selectedTopicIds.length} topic(s) as Weak Areas.`
      );
      setTimeout(() => setEmailToast(null), 4000);
      setSelectedTopicIds([]);
      setSelectionMode(false);
    } catch (err) {
      console.error('Failed to batch update weak areas:', err);
    }
  };

  // Delete topic handler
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

  // Delete all topics from a course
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

  // Course Handout (CHO) Grouping & Accountability Breakdown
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

  // Statistics Computations
  const stats = useMemo(() => {
    const activeList = selectedCourse === 'all'
      ? topics
      : topics.filter((t) => (t.course || 'General') === selectedCourse);

    const total = activeList.length;
    const now = new Date();
    const dueToday = activeList.filter((t) => !t.nextReviewDate || new Date(t.nextReviewDate) <= now).length;
    const weakCount = activeList.filter((t) => t.isWeakArea).length;
    const mastered = activeList.filter((t) => t.reviewLevel >= 5).length;
    const totalWeightage = activeList.reduce((acc, curr) => acc + (curr.marks || 0), 0);
    const reviewedCount = activeList.filter((t) => t.repetition > 0).length;
    const coveragePct = total > 0 ? Math.round((reviewedCount / total) * 100) : 0;

    const retentionBuckets = {
      new: activeList.filter((t) => (t.reviewLevel || 0) === 0).length,
      learning: activeList.filter((t) => (t.reviewLevel || 0) >= 1 && (t.reviewLevel || 0) <= 2).length,
      retaining: activeList.filter((t) => (t.reviewLevel || 0) >= 3 && (t.reviewLevel || 0) <= 4).length,
      mastered: activeList.filter((t) => (t.reviewLevel || 0) >= 5).length,
    };

    return { total, dueToday, weakCount, mastered, totalWeightage, reviewedCount, coveragePct, retentionBuckets };
  }, [topics, selectedCourse]);

  // Filtered Topics
  const filteredTopics = useMemo(() => {
    const now = new Date();
    return topics
      .filter((t) => {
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
        if (selectedFilter === 'weak') {
          return Boolean(t.isWeakArea);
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

  const visibleGridTopics = useMemo(
    () => filteredTopics.slice(0, visibleGridCount),
    [filteredTopics, visibleGridCount]
  );

  // High priority due topics for today
  const dueTodayTopics = useMemo(() => {
    const now = new Date();
    return topics.filter((t) => !t.nextReviewDate || new Date(t.nextReviewDate) <= now);
  }, [topics]);

  // Dynamic Email Generation tailored to Academic Calendar milestone
  // Strictly uses the currently logged-in user's email (never falls back to another address)
  const recipientEmail = user?.email || '';
  const recipientName = user?.name || 'Student';

  const emailSubject = `[Study Matrix] Academic Calendar: ${activeMilestoneName} Revision Plan (${activeMilestoneDays} Days Remaining)`;

  const emailBody = useMemo(() => {
    const topTopics = topics.slice(0, 7);
    const listStr = topTopics.length > 0
      ? topTopics.map((t, i) => `${i + 1}. [${t.course || 'General'}] ${t.name}\n   - Priority: ${Number(t.priorityScore).toFixed(2)} (Marks: ${t.marks}m, Diff: ${t.difficulty}/5)\n   - SM-2 Level: L${t.reviewLevel || 0} (${t.repetition || 0} reviews completed)\n   - Next Scheduled Review: ${t.nextReviewDate ? new Date(t.nextReviewDate).toLocaleDateString() : 'Due Today'}`).join('\n\n')
      : 'No syllabus topics currently queued.';

    const targetDateStr = academicDates[academicDates.selectedMilestone] || academicDates.fa;

    return `Hi ${recipientName},

This is your automated revision reminder based on your University Academic Calendar.

📅 Upcoming Exam Milestone: ${activeMilestoneName}
🗓️ Academic Calendar Date: ${new Date(targetDateStr).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} (in ${activeMilestoneDays} days)
⏰ Reminder Lead Time: ${academicDates.reminderDays} days early
📊 Total Syllabus Topics: ${stats.total} | Mastered (L5+): ${stats.mastered} | Reviews Due Today: ${stats.dueToday}

⚡ TOP HIGH-YIELD TOPICS TO REVISE FIRST (Ordered by Priority Score = Marks / Difficulty):
${listStr}

💡 High-Retention Study Strategy:
1. Revise high-priority topics with Priority Score >= 4.0 first.
2. Complete the comprehensive multi-question active recall quiz before checking explanations.
3. SuperMemo SM-2 adjusts repetition intervals automatically based on your quiz accuracy.

Best of luck with your revision!
— Study Matrix Academic Calendar Planner
App: ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}`;
  }, [recipientName, academicDates, activeMilestoneName, activeMilestoneDays, stats, topics]);

  const handleOpenMailApp = () => {
    if (!recipientEmail) {
      setEmailError('No email address is associated with your logged-in account.');
      return;
    }
    const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    window.location.href = mailtoUrl;
    setIsEmailModalOpen(false);
    setEmailError('');
    setEmailToast(`Mail app opened with Academic Calendar reminder for ${recipientEmail}!`);
    setTimeout(() => setEmailToast(null), 5000);
  };

  const handleSendReminderEmail = async () => {
    if (!recipientEmail) {
      setEmailError('No email address is associated with your logged-in account.');
      return;
    }
    setSendingEmail(true);
    setEmailError('');
    try {
      const res = await api.post('/reminders/send', {
        subject: emailSubject,
        text: emailBody
      });
      setIsEmailModalOpen(false);
      setEmailToast(res.data?.message || `Reminder email sent to ${recipientEmail}!`);
      setTimeout(() => setEmailToast(null), 5000);
    } catch (err) {
      setEmailError(err.response?.data?.message || 'Failed to send reminder email.');
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2D3A47] relative overflow-x-hidden font-sans">
      
      {/* Animated Studio Ghibli Study Sanctuary Background (Ken Burns drift + sunbeams + floating dust motes) */}
      <SanctuaryBackground />

      {/* Top Navbar */}
      <Navbar
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenAddTopic={() => setIsAddOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 z-10">
        
        {/* Bento Grid: Left Column (Stats & Milestones) + Right Column (Hero & Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT COLUMN: Stats, Academic Calendar Milestones, CHO Handouts (4 Cols) */}
          <aside className="lg:col-span-4 space-y-6">
            
            {/* Main Study Statistics Bento Widget */}
            <div ref={statsRef} className="glass-panel glass-panel-hover rounded-[32px] p-6 relative">
              
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-extrabold tracking-wider text-[#2D3A47] uppercase flex items-center gap-1.5 truncate">
                  <BarChart3 className="w-4 h-4 text-[#8B2C35] flex-shrink-0" />
                  <span className="truncate">
                    {selectedCourse === 'all' ? 'All Syllabi Stats' : `${selectedCourse}`}
                  </span>
                </h3>
                <span className="text-[#8B2C35] font-mono text-[11px] font-extrabold flex-shrink-0">
                  {stats.coveragePct}% Covered
                </span>
              </div>

              {/* Course Filter Dropdown inside stats */}
              {choBreakdown.length > 1 && (
                <div className="mb-4">
                  <select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="w-full glass-block glass-block-hover border border-white/60 text-[#2D3A47] rounded-2xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#B46A72] cursor-pointer transition truncate shadow-xs"
                  >
                    <option value="all">📚 All Syllabi ({topics.length} topics)</option>
                    {choBreakdown.map((g) => (
                      <option key={g.course} value={g.course}>
                        📘 {g.course} ({g.total} topics • {g.coveragePct}% reviewed)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Delicate Syllabus Coverage Progress Bar */}
              <div className="space-y-1.5 mb-5">
                <div className="w-full delicate-progress-track h-2.5">
                  <div
                    className="delicate-progress-bar h-2.5"
                    style={{ width: `${stats.coveragePct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[#384A5A] font-semibold pt-0.5">
                  <span>{stats.reviewedCount} reviewed</span>
                  <span>{stats.total} total syllabus topics</span>
                </div>
              </div>

              {/* 4-Box Bento Metrics Grid - Translucent Glass UI Blocks */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="glass-block glass-block-hover rounded-2xl p-3.5 text-center">
                  <span className="block text-2xl font-serif font-extrabold text-[#2D3A47]">{stats.total}</span>
                  <span className="text-[10px] text-[#384A5A] uppercase font-bold">Total Topics</span>
                </div>

                <div className="glass-block glass-block-hover rounded-2xl p-3.5 text-center">
                  <span className="block text-2xl font-serif font-extrabold text-[#8B2C35]">{stats.dueToday}</span>
                  <span className="text-[10px] text-[#384A5A] uppercase font-bold">Due Today</span>
                </div>

                <div className="glass-block glass-block-hover rounded-2xl p-3.5 text-center">
                  <span className="block text-2xl font-serif font-extrabold text-[#375825]">{stats.mastered}</span>
                  <span className="text-[10px] text-[#384A5A] uppercase font-bold">Mastered (L5+)</span>
                </div>

                <div className="glass-block glass-block-hover rounded-2xl p-3.5 text-center">
                  <span className="block text-2xl font-serif font-extrabold text-[#2D3A47]">{stats.totalWeightage}m</span>
                  <span className="text-[10px] text-[#384A5A] uppercase font-bold">Exam Weight</span>
                </div>
              </div>

              {/* Retention Distribution Bar - Translucent Glass UI Block */}
              <div className="glass-block rounded-2xl p-3.5 space-y-2 mb-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2D3A47] block">
                  SM-2 Knowledge Retention Distribution
                </span>

                <div className="w-full h-2 rounded-full overflow-hidden bg-[#2D3A47]/10 flex">
                  <div
                    style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.new / stats.total) * 100 : 0}%` }}
                    className="bg-[#A9B7C6] transition-all duration-300"
                    title={`New: ${stats.retentionBuckets.new}`}
                  />
                  <div
                    style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.learning / stats.total) * 100 : 0}%` }}
                    className="bg-[#F7C8D3] transition-all duration-300"
                    title={`Learning: ${stats.retentionBuckets.learning}`}
                  />
                  <div
                    style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.retaining / stats.total) * 100 : 0}%` }}
                    className="bg-[#B46A72] transition-all duration-300"
                    title={`Retaining: ${stats.retentionBuckets.retaining}`}
                  />
                  <div
                    style={{ width: `${stats.total > 0 ? (stats.retentionBuckets.mastered / stats.total) * 100 : 0}%` }}
                    className="bg-[#A8B58A] transition-all duration-300"
                    title={`Mastered: ${stats.retentionBuckets.mastered}`}
                  />
                </div>

                <div className="grid grid-cols-4 gap-1 text-center text-[10px] pt-1 font-bold">
                  <div className="text-[#384A5A]">
                    <span className="block text-xs font-extrabold text-[#2D3A47]">{stats.retentionBuckets.new}</span>
                    <span>New</span>
                  </div>
                  <div className="text-[#8B2C35]">
                    <span className="block text-xs font-extrabold text-[#8B2C35]">{stats.retentionBuckets.learning}</span>
                    <span>Learning</span>
                  </div>
                  <div className="text-[#8A525A]">
                    <span className="block text-xs font-extrabold text-[#8A525A]">{stats.retentionBuckets.retaining}</span>
                    <span>Retaining</span>
                  </div>
                  <div className="text-[#375825]">
                    <span className="block text-xs font-extrabold text-[#375825]">{stats.retentionBuckets.mastered}</span>
                    <span>Mastered</span>
                  </div>
                </div>
              </div>

              <div className="glass-block rounded-2xl p-3 flex items-center justify-between text-xs">
                <span className="text-[#384A5A] font-bold flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-[#8B2C35]" />
                  Algorithm:
                </span>
                <span className="font-extrabold text-[#2D3A47]">SuperMemo SM-2</span>
              </div>
            </div>

            {/* Academic Calendar Exam Dates & Milestones Widget (Zero Green, Soft Lavender & Peach Pastels) */}
            {/* Academic Calendar Exam Dates & Milestones Bento Widget */}
            <div ref={calendarRef} className="glass-panel glass-panel-hover rounded-[32px] p-6 relative overflow-hidden">
              
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold tracking-wider text-[#2D3A47] uppercase flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#8B2C35]" />
                  <span>Academic Calendar</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCalendarEdit(!showCalendarEdit)}
                  className="text-[10px] px-2.5 py-0.5 rounded-full glass-block glass-block-hover text-[#8B2C35] border border-white/40 font-bold flex items-center gap-1 transition shadow-xs"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{showCalendarEdit ? 'Hide Edit' : 'Edit Dates'}</span>
                </button>
              </div>

              {/* Academic Mini Calendar - Sleek Frosted Glass Card with Warm Accents */}
              <div className="glass-block rounded-2xl p-3.5 shadow-xs mb-3.5">
                <div className="flex items-center justify-between mb-2.5 px-0.5">
                  <span className="font-extrabold text-xs tracking-wider text-[#2D3A47]">
                    {miniCalendar.monthName} {miniCalendar.year}
                  </span>
                  <span className="text-[11px] text-[#8B2C35] font-bold px-2 py-0.5 rounded-full bg-[#F7C8D3]/40 border border-[#B46A72]/25">
                    Term 2026
                  </span>
                </div>

                {/* Days of Week Header */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold text-[#384A5A] mb-1">
                  <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                </div>

                {/* 30/31 Days Grid */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                  {miniCalendar.cells.map((d, i) => {
                    if (!d) return <div key={i} className="h-6" />;
                    const isToday = d === miniCalendar.todayDate;
                    return (
                      <div
                        key={i}
                        className={`h-6 flex items-center justify-center rounded-lg transition font-semibold ${
                          isToday
                            ? 'bg-[#B46A72] text-[#FFF7E6] font-extrabold shadow-sm scale-105'
                            : 'text-[#384A5A] hover:bg-white/30'
                        }`}
                      >
                        {d}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3 Live Milestone Countdown Cards (Translucent Glass UI Blocks) */}
              <div className="grid grid-cols-3 gap-2 mb-3.5">
                <button
                  type="button"
                  onClick={() => updateAcademicDate('selectedMilestone', 'fa')}
                  className={`p-2.5 rounded-2xl border text-center transition ${
                    academicDates.selectedMilestone === 'fa'
                      ? 'bg-[#B46A72]/25 border-[#B46A72] shadow-xs backdrop-blur-md'
                      : 'glass-block glass-block-hover hover:border-[#B46A72]/40'
                  }`}
                >
                  <span className="block text-[10px] font-bold text-[#384A5A] uppercase truncate">FA / Quiz</span>
                  <span className="block text-lg font-serif font-extrabold text-[#8B2C35]">{daysUntilFa}d</span>
                  <span className="text-[9px] text-[#384A5A] font-semibold block">remaining</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateAcademicDate('selectedMilestone', 'midsem')}
                  className={`p-2.5 rounded-2xl border text-center transition ${
                    academicDates.selectedMilestone === 'midsem'
                      ? 'bg-[#A8B58A]/35 border-[#A8B58A] shadow-xs backdrop-blur-md'
                      : 'glass-block glass-block-hover hover:border-[#A8B58A]/50'
                  }`}
                >
                  <span className="block text-[10px] font-bold text-[#384A5A] uppercase truncate">Midsem</span>
                  <span className="block text-lg font-serif font-extrabold text-[#375825]">{daysUntilMidsem}d</span>
                  <span className="text-[9px] text-[#384A5A] font-semibold block">remaining</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateAcademicDate('selectedMilestone', 'compre')}
                  className={`p-2.5 rounded-2xl border text-center transition ${
                    academicDates.selectedMilestone === 'compre'
                      ? 'bg-[#2D3A47]/25 border-[#2D3A47] shadow-xs backdrop-blur-md'
                      : 'glass-block glass-block-hover hover:border-[#2D3A47]/40'
                  }`}
                >
                  <span className="block text-[10px] font-bold text-[#384A5A] uppercase truncate">Compre</span>
                  <span className="block text-lg font-serif font-extrabold text-[#2D3A47]">{daysUntilCompre}d</span>
                  <span className="text-[9px] text-[#384A5A] font-semibold block">remaining</span>
                </button>
              </div>

              {/* Quick Action Links */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2D3A47]/10">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="px-3 py-1.5 rounded-xl glass-block glass-block-hover text-[#2D3A47] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition border border-white/40 shadow-xs"
                >
                  <Clock className="w-3.5 h-3.5 text-[#8B2C35]" /> Focus Timer
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEmailError('');
                    setIsEmailModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl glass-block glass-block-hover text-[#8B2C35] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition border border-white/40 shadow-xs"
                >
                  <Mail className="w-3.5 h-3.5 text-[#8B2C35]" /> Email Plan
                </button>
              </div>

              {/* Editable Calendar Inputs (Expandable on demand) */}
              {showCalendarEdit && (
                <div className="space-y-3 mb-4 p-3.5 glass-block rounded-2xl border border-white/40 animate-in fade-in duration-200 shadow-xs">
                  <div>
                    <label className="block text-[10px] font-extrabold text-[#384A5A] uppercase tracking-wider mb-1">
                      FA / Quiz Date
                    </label>
                    <input
                      type="date"
                      value={academicDates.fa}
                      onChange={(e) => updateAcademicDate('fa', e.target.value)}
                      className="w-full glass-block border border-white/40 rounded-xl px-3 py-1.5 text-xs text-[#2D3A47] font-semibold focus:outline-none focus:border-[#B46A72] cursor-pointer transition"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-extrabold text-[#384A5A] uppercase tracking-wider mb-1">
                        Midsem Date
                      </label>
                      <input
                        type="date"
                        value={academicDates.midsem}
                        onChange={(e) => updateAcademicDate('midsem', e.target.value)}
                        className="w-full glass-block border border-white/40 rounded-xl px-3 py-1.5 text-xs text-[#2D3A47] font-semibold focus:outline-none focus:border-[#B46A72] cursor-pointer transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-extrabold text-[#384A5A] uppercase tracking-wider mb-1">
                        Compre Date
                      </label>
                      <input
                        type="date"
                        value={academicDates.compre}
                        onChange={(e) => updateAcademicDate('compre', e.target.value)}
                        className="w-full glass-block border border-white/40 rounded-xl px-3 py-1.5 text-xs text-[#2D3A47] font-semibold focus:outline-none focus:border-[#B46A72] cursor-pointer transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold text-[#384A5A] uppercase tracking-wider mb-1">
                      Early Reminder Offset (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={academicDates.reminderDays}
                      onChange={(e) => updateAcademicDate('reminderDays', e.target.value)}
                      className="w-full glass-block border border-white/40 rounded-xl px-3 py-1.5 text-xs text-[#2D3A47] focus:outline-none focus:border-[#B46A72] transition"
                    />
                  </div>
                </div>
              )}

              {/* Pill-Shaped Trigger Email Modal Button */}
              <button
                onClick={() => {
                  setEmailError('');
                  setIsEmailModalOpen(true);
                }}
                className="w-full pill-btn-primary py-2.5 text-xs flex items-center justify-center gap-2 mt-3"
              >
                <Mail className="w-3.5 h-3.5 text-[#FFF7E6]" />
                Preview & Send {activeMilestoneName.split(' ')[0]} Reminder
              </button>
            </div>

            {/* Course Handout (CHO) Syllabus Accountability List */}
            {choBreakdown.length > 0 && (
              <div className="glass-panel glass-panel-hover rounded-[32px] p-6 relative">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-extrabold tracking-wider text-[#2D3A47] uppercase flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#8B2C35]" />
                    CHO Handout Accountability
                  </h3>
                  {selectedCourse !== 'all' && (
                    <button
                      onClick={() => setSelectedCourse('all')}
                      className="text-[10px] text-[#8B2C35] hover:underline font-bold"
                    >
                      View All
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-[#384A5A] font-semibold mb-3 leading-relaxed">
                  Filter your syllabus cards and review metrics by course handout:
                </p>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {choBreakdown.map((g) => {
                    const isSelected = selectedCourse === g.course;
                    return (
                      <div
                        key={g.course}
                        onClick={() => setSelectedCourse(isSelected ? 'all' : g.course)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#F7C8D3]/45 border-[#B46A72]/60 shadow-xs backdrop-blur-md'
                            : 'glass-block glass-block-hover hover:border-[#B46A72]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                          <span className="font-editorial text-sm text-[#2D3A47] truncate max-w-[170px]" title={g.course}>
                            {g.course}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[#8B2C35] font-mono text-[11px] font-bold">
                              {g.coveragePct}%
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCourseToDelete(g);
                              }}
                              title={`Delete all ${g.total} topics in "${g.course}"`}
                              className="text-[#384A5A] hover:text-[#8B2C35] p-1 rounded-full hover:bg-white/50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="w-full bg-[#2D3A47]/15 rounded-full h-1.5 overflow-hidden mb-1.5">
                          <div
                            className="bg-gradient-to-r from-[#B46A72] to-[#A8B58A] h-1.5 rounded-full"
                            style={{ width: `${g.coveragePct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[#384A5A] font-semibold">
                          <span>{g.reviewed} of {g.total} reviewed</span>
                          <span className="text-[#8B2C35] font-bold">{g.dueToday} due</span>
                          <span className="text-[#375825] font-extrabold">{g.totalMarks}m</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </aside>

          {/* RIGHT COLUMN: Soft UI Hero, Feed & Sequence Mode (8 Cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Modern High-Fidelity Study Cafe Hero Showcase (Inspired by I Miss My Cafe + Ghibli) */}
            <div className="glass-panel rounded-[36px] p-6 sm:p-8 relative overflow-hidden shadow-xl border border-white/90">
              <div
                className="absolute inset-0 bg-cover bg-center opacity-55 mix-blend-multiply pointer-events-none"
                style={{ backgroundImage: `url('/study-sanctuary-bg.jpg')` }}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/80 to-transparent pointer-events-none" />

              <div className="relative z-10 max-w-xl space-y-3.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full glass-block border border-white/60 text-[#2D3A47] text-xs font-semibold backdrop-blur-md">
                  <Coffee className="w-3.5 h-3.5 text-[#8B2C35]" />
                  <span>Take a seat, sip your coffee, and stay awhile.</span>
                </div>

                <h2 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#2D3A47] leading-tight">
                  Your Spaced Repetition Study Sanctuary
                </h2>

                <p className="text-xs sm:text-sm text-[#384A5A] font-semibold leading-relaxed">
                  Master your syllabus with SuperMemo SM-2 repetition, official university exam milestone countdowns, and topic active recall quizzes.
                </p>

                {/* Pill-Shaped Hero Action Buttons */}
                <div className="flex items-center gap-3 pt-1 flex-wrap">
                  {dueTodayTopics.length > 0 ? (
                    <button
                      onClick={() => {
                        setSelectedFilter('due');
                        if (queueRef.current) queueRef.current.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="pill-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 shadow-md"
                    >
                      <Clock className="w-4 h-4 text-[#FFF7E6]" />
                      <span>Review Due Today ({dueTodayTopics.length})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsUploadOpen(true)}
                      className="pill-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 shadow-md"
                    >
                      <FileUp className="w-4 h-4 text-[#FFF7E6]" />
                      <span>Import Course Handout</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      if (calendarRef.current) calendarRef.current.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="pill-btn-secondary px-4 py-2.5 text-xs flex items-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#486b36]" />
                    <span>{activeMilestoneName.split(' ')[0]} in {activeMilestoneDays}d</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Due Today Banner */}
            {dueTodayTopics.length > 0 && (
              <div className="glass-panel rounded-[28px] p-5 shadow-lg relative overflow-hidden border border-[#B46A72]/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#B46A72]/15 border border-[#B46A72]/30 text-[#8B2C35] flex items-center justify-center font-bold">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-editorial text-base font-bold text-[#2D3A47] leading-tight">
                        {dueTodayTopics.length} Review{dueTodayTopics.length > 1 ? 's' : ''} Due Today!
                      </h4>
                      <p className="text-xs text-[#475569] font-medium">
                        SuperMemo SM-2 algorithm scheduled these topics to consolidate your long-term memory.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedFilter('due')}
                    className="pill-btn-primary px-4 py-2 text-xs self-start sm:self-auto"
                  >
                    View Due Deck
                  </button>
                </div>
              </div>
            )}

            {/* Active Course Filter Pill Banner */}
            {selectedCourse !== 'all' && (
              <div className="glass-panel rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#2D3A47] border border-[#2D3A47]/10">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#8B2C35]" />
                  <span>
                    Filtering by CHO Handout: <strong className="text-[#2D3A47]">{selectedCourse}</strong> ({filteredTopics.length} topics)
                  </span>
                </div>
                <button
                  onClick={() => setSelectedCourse('all')}
                  className="text-xs font-semibold text-[#8B2C35] hover:underline flex items-center gap-1 transition"
                >
                  Clear Filter <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Square Cards Toolbar: Search, Filters, Sequence Mode Toggle & Bulk Select */}
            <div ref={queueRef} className="glass-panel rounded-[32px] p-4 shadow-lg">
              <div className="flex flex-col gap-3">
                {/* Search Bar (full width so placeholder and queries stay readable) */}
                <div className="relative w-full">
                  <Search className="w-4 h-4 text-[#384A5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search topics, modules, or courses..."
                    className="w-full glass-block border border-white/60 rounded-2xl pl-9 pr-9 py-2.5 text-xs text-[#2D3A47] placeholder-[#384A5A]/85 font-medium focus:outline-none focus:border-[#B46A72] transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#384A5A] hover:text-[#8B2C35] hover:bg-white/60 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Pills, Sequence Mode Toggle & Bulk Select */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  
                  {/* Status Filter Pills */}
                  <div className="flex items-center gap-1 glass-block p-1 rounded-full border border-white/60 flex-wrap">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'due', label: `Due (${stats.dueToday})` },
                      { id: 'weak', label: `Weak (${stats.weakCount})` },
                      { id: 'mastered', label: `Mastered (${stats.mastered})` },
                      { id: 'new', label: 'New' }
                    ].map((pill) => (
                      <button
                        key={pill.id}
                        onClick={() => setSelectedFilter(pill.id)}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition whitespace-nowrap ${
                          selectedFilter === pill.id
                            ? 'bg-[#B46A72] text-[#FFF7E6] shadow-xs'
                            : 'text-[#384A5A] hover:text-[#2D3A47]'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>

                  {/* View Mode Toggle & Select */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center rounded-full glass-block border border-white/60 p-1">
                      <button
                        type="button"
                        onClick={() => setCardViewMode('grid')}
                        title="Grid View (All Square Cards)"
                        className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                          cardViewMode === 'grid'
                            ? 'bg-[#B46A72] text-[#FFF7E6] shadow-xs'
                            : 'text-[#384A5A] hover:text-[#2D3A47]'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Grid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardViewMode('sequence')}
                        title="Sequence Mode (Step through square cards by Subject)"
                        className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                          cardViewMode === 'sequence'
                            ? 'bg-[#B46A72] text-[#FFF7E6] shadow-xs'
                            : 'text-[#384A5A] hover:text-[#2D3A47]'
                        }`}
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                        <span>Sequence</span>
                      </button>
                    </div>

                    {/* Bulk Selection Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectionMode(!selectionMode);
                        if (selectionMode) setSelectedTopicIds([]);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
                        selectionMode
                          ? 'bg-[#F7C8D3]/40 text-[#8B2C35] border border-[#B46A72]/40 shadow-xs'
                          : 'pill-btn-secondary text-[#2D3A47]'
                      }`}
                      title={selectionMode ? 'Exit selection mode' : 'Select multiple topics to update or delete'}
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#8B2C35]" />
                      <span>{selectionMode ? 'Done' : 'Select'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Content Area */}
            {loading ? (
              <div className="py-24 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-[#8B2C35] animate-spin mx-auto" />
                <p className="text-xs text-[#475569] font-medium">Loading your syllabus queue...</p>
              </div>
            ) : fetchError ? (
              <div className="glass-panel rounded-3xl p-8 text-center space-y-3 border border-[#FCA5A5] bg-[#FEF2F2]/80">
                <AlertCircle className="w-7 h-7 text-[#DC2626] mx-auto" />
                <p className="text-xs font-semibold text-[#991B1B]">{fetchError}</p>
                <button
                  type="button"
                  onClick={fetchTopics}
                  className="inline-flex items-center gap-1.5 pill-btn-primary px-4 py-2 text-xs font-semibold text-[#FFF7E6] shadow-sm transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : cardViewMode === 'sequence' ? (
              /* Sequence Mode View: SEPARATE SEQUENCE FOR EACH SUBJECT (BEE, DNN, etc.) */
              <div className="space-y-4">
                
                {/* Subject Selector Tabs for Independent Sequences */}
                <div className="glass-panel p-4 sm:p-5 rounded-2xl space-y-3 border border-white/90">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#8B2C35] flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#8B2C35]" />
                      Subject Sequence (Separate per Subject)
                    </span>
                    <span className="text-xs text-[#2D3A47] font-semibold">
                      {availableCourses.length} Subject{availableCourses.length > 1 ? 's' : ''} Configured
                    </span>
                  </div>

                  {/* Subject Selector Pills (e.g. BEE, DNN, Database Systems) */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
                    {availableCourses.map((cName) => {
                      const count = topics.filter((t) => (t.course || 'General Course') === cName).length;
                      const isCurrent = cName === currentSequenceSubject;
                      const cIdx = courseSequenceIndexes[cName] || 0;
                      return (
                        <button
                          key={cName}
                          type="button"
                          onClick={() => handleSelectSequenceSubject(cName)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition flex items-center gap-2 ${
                            isCurrent
                              ? 'pill-btn-primary shadow-sm text-white'
                              : 'glass-block glass-block-hover text-[#2D3A47] border border-white/40 shadow-xs'
                          }`}
                        >
                          <span className="truncate max-w-[200px]">{cName}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isCurrent ? 'bg-white/20 text-white' : 'glass-block text-[#8B2C35]'
                          }`}>
                            {Math.min(cIdx + 1, count)}/{count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subject Sequence Stepper Bar */}
                <div className="glass-panel p-3 sm:p-3.5 rounded-xl flex items-center justify-between shadow-xs border border-white/45">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F7C8D3]/30 text-[#8B2C35] font-bold text-xs border border-[#B46A72]/20 shadow-xs">
                      Topic {clampedSubjectIndex + 1} of {subjectSequenceTopics.length}
                    </span>
                    <span className="text-xs font-semibold text-[#2D3A47] hidden sm:inline">
                      in <strong className="text-[#8B2C35]">{currentSequenceSubject}</strong> Sequence
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      disabled={clampedSubjectIndex === 0}
                      onClick={handlePrevInSubjectSequence}
                      className="pill-btn-secondary px-3.5 py-1 text-xs font-semibold disabled:opacity-40 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>

                    <button
                      disabled={clampedSubjectIndex >= subjectSequenceTopics.length - 1}
                      onClick={handleNextInSubjectSequence}
                      className="pill-btn-primary px-3.5 py-1 text-xs font-semibold text-white disabled:opacity-40 flex items-center gap-1 shadow-xs"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* The Active Focused Square Topic Card in this Subject's Sequence */}
                {subjectSequenceTopics.length === 0 ? (
                  <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
                    <BookOpen className="w-8 h-8 text-[#8B2C35] mx-auto" />
                    <p className="text-xs text-[#475569] font-medium">
                      No topics currently queued for <strong className="text-[#2D3A47] font-semibold">{currentSequenceSubject}</strong>.
                    </p>
                  </div>
                ) : subjectSequenceTopics[clampedSubjectIndex] ? (
                  <div className="max-w-xl mx-auto">
                    <TopicCard
                      topic={subjectSequenceTopics[clampedSubjectIndex]}
                      selectionMode={selectionMode}
                      isSelected={selectedTopicIds.includes(subjectSequenceTopics[clampedSubjectIndex]._id)}
                      onToggleSelect={handleToggleSelectTopic}
                      onReview={(t) => setReviewingTopic(t)}
                      onOpenTutor={(t) => setTutorTopic(t)}
                      onDifficultyChange={handleDifficultyChange}
                      onToggleWeak={handleToggleWeak}
                      onDelete={handleDeleteTopic}
                    />
                  </div>
                ) : null}

              </div>
            ) : filteredTopics.length === 0 ? (
              <div className="glass-panel rounded-[32px] p-12 text-center space-y-4 border-dashed border-[#2D3A47]/15">
                <div className="w-14 h-14 rounded-2xl bg-[#F7C8D3]/30 border border-[#B46A72]/30 text-[#8B2C35] mx-auto flex items-center justify-center shadow-xs">
                  <BookOpen className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="font-editorial text-lg font-bold text-[#2D3A47]">Your Study Queue is Empty</h4>
                  <p className="text-xs text-[#475569] font-medium max-w-sm mx-auto mt-1">
                    {selectedCourse !== 'all'
                      ? `No topics found in "${selectedCourse}". Try switching courses or clearing filters.`
                      : 'Import a course handout PDF or add custom topics to schedule them based on your priority score.'}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => setIsUploadOpen(true)}
                    className="pill-btn-primary px-5 py-2.5 text-xs flex items-center gap-1.5 text-white shadow-md"
                  >
                    <FileUp className="w-4 h-4" />
                    Import Handout PDF
                  </button>
                  <button
                    onClick={() => setIsAddOpen(true)}
                    className="pill-btn-secondary px-5 py-2.5 text-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 text-[#8B2C35]" />
                    Add Custom Topic
                  </button>
                </div>
              </div>
            ) : (
              /* Grid Mode View: Paginated cards with Show More / Show All / Show Less */
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleGridTopics.map((topic) => (
                    <TopicCard
                      key={topic._id}
                      topic={topic}
                      selectionMode={selectionMode}
                      isSelected={selectedTopicIds.includes(topic._id)}
                      onToggleSelect={handleToggleSelectTopic}
                      onReview={(t) => setReviewingTopic(t)}
                      onOpenTutor={(t) => setTutorTopic(t)}
                      onDifficultyChange={handleDifficultyChange}
                      onToggleWeak={handleToggleWeak}
                      onDelete={handleDeleteTopic}
                    />
                  ))}
                </div>

                {filteredTopics.length > GRID_PAGE_SIZE && (
                  <div className="glass-panel rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#384A5A]">
                      Showing <strong className="text-[#2D3A47]">{visibleGridTopics.length}</strong> of{' '}
                      <strong className="text-[#2D3A47]">{filteredTopics.length}</strong> topics
                    </span>

                    <div className="flex items-center gap-2 flex-wrap">
                      {visibleGridCount < filteredTopics.length && (
                        <>
                          <button
                            type="button"
                            onClick={() => setVisibleGridCount((c) => Math.min(filteredTopics.length, c + GRID_PAGE_SIZE))}
                            className="pill-btn-primary px-4 py-1.5 text-xs font-semibold whitespace-nowrap"
                          >
                            Show {Math.min(GRID_PAGE_SIZE, filteredTopics.length - visibleGridCount)} More ({filteredTopics.length - visibleGridCount} remaining)
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisibleGridCount(filteredTopics.length)}
                            className="pill-btn-secondary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                          >
                            Show All
                          </button>
                        </>
                      )}

                      {visibleGridCount > GRID_PAGE_SIZE && (
                        <button
                          type="button"
                          onClick={() => {
                            setVisibleGridCount(GRID_PAGE_SIZE);
                            if (queueRef.current) queueRef.current.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="pill-btn-secondary px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                        >
                          Show Less
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>

        </div>

      </main>

      {/* Review Modal: Multi-Question Active Recall Quiz */}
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

      {/* Restricted Admin Console Modal */}
      {isAdminOpen && (
        <AdminModal
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
        />
      )}

      {/* Local AI Tutor Drawer */}
      {tutorTopic && (
        <LocalTutorDrawer
          topic={tutorTopic}
          isOpen={!!tutorTopic}
          onClose={() => setTutorTopic(null)}
          onTopicUpdated={handleTopicUpdated}
        />
      )}

      {/* Academic Calendar Milestone Email Preview Modal */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto">
          <div className="fixed inset-0" onClick={() => setIsEmailModalOpen(false)} />

          <div className="glass-panel border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-lg max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto text-[#2D3A47] bg-white/28 backdrop-blur-2xl">
            <div className="px-6 py-4 bg-white/18 backdrop-blur-md border-b border-white/35 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#8B2C35]" />
                <h3 className="text-base font-serif font-bold text-[#2D3A47]">Academic Calendar Revision Plan</h3>
              </div>
              <button
                onClick={() => setIsEmailModalOpen(false)}
                className="text-[#475569] hover:text-[#1E293B] p-1.5 rounded-full hover:bg-white/30 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
              <div>
                <label className="block text-[10px] font-bold text-[#475569] uppercase mb-1">To</label>
                <div className="glass-block rounded-xl px-3.5 py-2 text-xs text-[#8B2C35] font-semibold">
                  {recipientEmail || 'Logged-in account email unavailable'}
                </div>
              </div>

              {emailError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium">
                  {emailError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-[#475569] uppercase mb-1">Subject</label>
                <div className="glass-block rounded-xl px-3.5 py-2 text-xs text-[#2D3A47] font-medium truncate">
                  {emailSubject}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#475569] uppercase mb-1">Message Preview</label>
                <pre className="glass-block rounded-xl p-4 text-xs text-[#2D3A47] whitespace-pre-wrap leading-relaxed max-h-44 sm:max-h-56 overflow-y-auto">
{emailBody}
                </pre>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2.5 border-t border-[#2D3A47]/10 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="w-full sm:w-auto pill-btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleOpenMailApp}
                  disabled={!recipientEmail || sendingEmail}
                  className="w-full sm:w-auto pill-btn-secondary px-4 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Mail App
                </button>
                <button
                  type="button"
                  onClick={handleSendReminderEmail}
                  disabled={!recipientEmail || sendingEmail}
                  className="w-full sm:w-auto pill-btn-primary px-5 py-2 text-xs text-white flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {sendingEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5 text-white" />
                      Send Reminder
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Topic Delete Confirmation Modal */}
      {topicToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto">
          <div className="fixed inset-0" onClick={() => setTopicToDelete(null)} />

          <div className="glass-panel border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-150 my-auto text-[#2D3A47] bg-white/28 backdrop-blur-2xl">
            <div className="px-6 py-4 bg-white/18 backdrop-blur-md border-b border-white/35 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2 text-[#991B1B]">
                <Trash2 className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-base font-serif font-bold text-[#991B1B]">Delete Study Topic</h3>
              </div>
              <button onClick={() => setTopicToDelete(null)} className="text-[#475569] hover:text-[#1E293B] p-1.5 rounded-full hover:bg-white/30 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <p className="text-xs text-[#2D3A47] leading-relaxed">
                Are you sure you want to remove <strong className="text-[#991B1B]">"{topicToDelete.name}"</strong> from your spaced repetition schedule?
              </p>
              <div className="p-3 glass-block rounded-xl text-[11px] text-[#475569] font-medium">
                Course: <span className="text-[#2D3A47] font-semibold">{topicToDelete.course || 'General'}</span> • Weight: <span className="text-[#8B2C35] font-bold">{topicToDelete.marks}m</span>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setTopicToDelete(null)}
                  className="pill-btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteTopic}
                  className="pill-btn-primary px-4 py-2 text-xs font-bold text-white flex items-center gap-1.5 shadow-md"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto">
          <div className="fixed inset-0" onClick={() => setCourseToDelete(null)} />

          <div className="glass-panel border border-white/45 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-150 my-auto text-[#2D3A47] bg-white/28 backdrop-blur-2xl">
            <div className="px-6 py-4 bg-white/18 backdrop-blur-md border-b border-white/35 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2 text-[#991B1B]">
                <Trash2 className="w-4 h-4 text-[#DC2626]" />
                <h3 className="text-base font-serif font-bold text-[#991B1B]">Clear Course Handout</h3>
              </div>
              <button onClick={() => setCourseToDelete(null)} className="text-[#475569] hover:text-[#1E293B] p-1.5 rounded-full hover:bg-white/30 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 overflow-y-auto flex-1 overscroll-contain">
              <p className="text-xs text-[#2D3A47] leading-relaxed">
                Are you sure you want to delete all <strong className="text-[#991B1B]">{courseToDelete.total} topics</strong> belonging to <strong className="text-[#2D3A47]">"{courseToDelete.course}"</strong>?
              </p>
              <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] p-3 rounded-xl border border-[#FCA5A5] font-semibold">
                ⚠️ This will completely remove all syllabus topics imported from this CHO handout.
              </p>
              <div className="pt-2 flex items-center justify-end gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setCourseToDelete(null)}
                  className="pill-btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteCourse}
                  className="pill-btn-primary px-4 py-2 text-xs font-bold text-white flex items-center gap-1.5 shadow-md"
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
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-white/25 backdrop-blur-2xl border border-white/45 shadow-2xl rounded-full px-6 py-3 flex items-center gap-4 animate-in slide-in-from-bottom duration-200">
          <div className="text-xs text-[#2D3A47] font-semibold flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#B46A72]/20 text-[#8B2C35] flex items-center justify-center font-bold">
              {selectedTopicIds.length}
            </span>
            <span>selected</span>
          </div>

          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="text-xs text-[#8B2C35] hover:underline font-medium px-2 py-1 transition"
          >
            {selectedTopicIds.length === filteredTopics.length ? 'Deselect All' : 'Select All in View'}
          </button>

          <div className="h-4 w-px bg-[#2D3A47]/15" />

          <button
            type="button"
            onClick={() => {
              setSelectionMode(false);
              setSelectedTopicIds([]);
            }}
            className="text-xs text-[#475569] hover:text-[#2D3A47] px-2 py-1 transition font-medium"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={selectedTopicIds.length === 0}
            onClick={handleBulkMarkWeak}
            className="pill-btn-secondary px-3.5 py-1.5 text-xs flex items-center gap-1.5 text-[#8B2C35] disabled:opacity-40 whitespace-nowrap"
          >
            <Flame className="w-3.5 h-3.5 text-[#8B2C35]" />
            Toggle Weak
          </button>

          <button
            type="button"
            disabled={selectedTopicIds.length === 0}
            onClick={handleConfirmBulkDelete}
            className="pill-btn-primary px-4 py-1.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Selected ({selectedTopicIds.length})
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {emailToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#A8B58A] text-[#1c2e14] px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-bold animate-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-4 h-4 text-[#1c2e14]" />
          <span>{emailToast}</span>
        </div>
      )}

    </div>
  );
}
