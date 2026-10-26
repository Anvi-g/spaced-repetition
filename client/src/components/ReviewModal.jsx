import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Brain,
  Sparkles,
  ArrowRight,
  Clock,
  Play,
  Pause,
  RotateCcw,
  HelpCircle,
  ChevronRight,
  Award,
  Check,
  RefreshCw,
  ExternalLink,
  Loader2,
  Lightbulb,
  BookOpen,
  Layers
} from 'lucide-react';

const TIMER_INITIAL_SECONDS = 15;

export default function ReviewModal({
  topic,
  dueTopics = [],
  onClose,
  onSelectTopic,
  onReviewSuccess
}) {
  // Mode: 'mcq' (Automated Multiple-Choice) | 'flip' (Interactive 3D Flip Card)
  const [quizMode, setQuizMode] = useState('mcq');

  // Timer states
  const [secondsLeft, setSecondsLeft] = useState(TIMER_INITIAL_SECONDS);
  const [timerStarted, setTimerStarted] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef(null);

  // Dynamic Question & Options State
  const [quizData, setQuizData] = useState(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);

  // MCQ Interaction States
  const [selectedOption, setSelectedOption] = useState(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  // Flip Card Interaction States
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // Submission & SM-2 Result States
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [automatedScore, setAutomatedScore] = useState(null);
  const [result, setResult] = useState(null);

  // Fetch unique, topic-specific dynamic MCQ question from backend Ollama model / CS knowledge bank
  const fetchDynamicQuestion = async (activeTopic) => {
    if (!activeTopic) return;
    setLoadingQuiz(true);
    setShowHint(false);
    setHintUsed(false);
    setTimerStarted(false);
    setTimerRunning(false);
    setSelectedOption(null);
    setHasAnswered(false);
    setIsCardFlipped(false);
    setResult(null);
    setError('');

    try {
      const res = await api.post('/tutor/quiz-question', {
        topicId: activeTopic._id,
        topicName: activeTopic.name,
        course: activeTopic.course,
        difficulty: activeTopic.difficulty
      });

      const data = res.data;
      // Ensure options array exists and has 4 items
      if (!Array.isArray(data.options) || data.options.length < 4) {
        data.options = [
          `Proper runtime execution flow, boundary validations, and error handling for ${activeTopic.name}`,
          `Ignoring exception boundaries and relying entirely on default global crash handlers`,
          `Storing state in unmanaged global process memory without concurrency synchronization`,
          `Executing all heavy I/O and database operations synchronously on the event loop`
        ];
        data.correctIndex = 0;
      }

      setQuizData(data);
    } catch (err) {
      console.warn('AI quiz question fetch failed, using topic fallback:', err);
      setQuizData({
        status: 'fallback',
        source: 'Curated CS Knowledge Engine',
        question: `When implementing ${activeTopic.name} in production, which architectural practice is required to ensure data integrity and system reliability?`,
        options: [
          `Enforcing strict boundary validation, atomic state operations, and proper error delegation`,
          `Relying on unhandled promise rejections without structured error middleware`,
          `Performing non-atomic read-modify-write updates concurrently without version checks`,
          `Executing blocking CPU tasks directly inside standard request handlers`
        ],
        correctIndex: 0,
        explanation: `Reliable execution of ${activeTopic.name} requires atomic state updates, explicit exception handling, and adhering to runtime lifecycle boundaries.`,
        keyPoints: [
          `Clear architectural flow and error boundaries for ${activeTopic.name}.`,
          `Preventing race conditions and unhandled runtime exceptions.`
        ],
        trap: `Assuming single-threaded event loops prevent concurrent race conditions.`,
        hint: `Focus on atomic execution and structured error handling.`,
        articleUrl: 'https://www.geeksforgeeks.org/'
      });
    } finally {
      setLoadingQuiz(false);
    }
  };

  // Reset state and fetch question whenever active topic changes
  useEffect(() => {
    if (topic) {
      setSecondsLeft(TIMER_INITIAL_SECONDS);
      setTimerStarted(false);
      setTimerRunning(false);
      setSelectedOption(null);
      setHasAnswered(false);
      setIsCardFlipped(false);
      setShowHint(false);
      setHintUsed(false);
      setError('');
      setResult(null);
      fetchDynamicQuestion(topic);
    }
  }, [topic?._id]);

  // Active Recall Countdown Timer
  useEffect(() => {
    if (timerStarted && timerRunning && secondsLeft > 0) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [timerStarted, timerRunning, secondsLeft]);

  if (!topic) return null;

  // Next due topic in the queue
  const remainingDue = dueTopics.filter(
    (t) => t._id !== topic._id && (!result || t._id !== result.topic?._id)
  );
  const nextTopic = remainingDue[0] || null;

  // Handle Automated MCQ Submission
  const handleVerifyMcq = async () => {
    if (selectedOption === null || hasAnswered || submitting || !quizData) return;

    const correctIdx = Number(quizData.correctIndex ?? 0);
    const correct = selectedOption === correctIdx;
    setIsCorrect(correct);
    setHasAnswered(true);

    // Objective automated SM-2 rating calculation:
    // - Correct with NO hint: Score 5 (Mastered / Flawless Recall)
    // - Correct with HINT: Score 3 (Passed with Effort)
    // - Incorrect: Score 1 (Total Blackout / Interval Reset to 1 Day)
    const score = correct ? (hintUsed ? 3 : 5) : 1;
    setAutomatedScore(score);
    setSubmitting(true);
    setError('');

    try {
      const res = await api.put(`/topics/${topic._id}/review`, {
        rating: score,
        quality: score
      });
      setResult(res.data);
      if (onReviewSuccess) {
        onReviewSuccess(res.data.topic);
      }
    } catch (err) {
      console.error('Automated review recording failed:', err);
      setError(err.response?.data?.message || 'Failed to record automated review');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Automated Flip Card Choice Submission
  const handleFlipCardRate = async (score) => {
    if (hasAnswered || submitting) return;

    setAutomatedScore(score);
    setIsCorrect(score >= 3);
    setHasAnswered(true);
    setSubmitting(true);
    setError('');

    try {
      const res = await api.put(`/topics/${topic._id}/review`, {
        rating: score,
        quality: score
      });
      setResult(res.data);
      if (onReviewSuccess) {
        onReviewSuccess(res.data.topic);
      }
    } catch (err) {
      console.error('Review recording failed:', err);
      setError(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoToNextTopic = () => {
    if (nextTopic && onSelectTopic) {
      onSelectTopic(nextTopic);
    } else {
      onClose();
    }
  };

  const timerProgress = Math.max(0, (secondsLeft / TIMER_INITIAL_SECONDS) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      {/* Backdrop click listener */}
      <div className="fixed inset-0" onClick={onClose} />

      <div className="bg-[#12192b] border border-slate-800 shadow-2xl rounded-2xl sm:rounded-3xl w-full max-w-xl max-h-[92vh] sm:max-h-[88vh] flex flex-col relative z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto">
        
        {/* Header with Mode Switcher & Close Button */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 flex-shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">Active Recall Automated Quiz</h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Auto SM-2
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Objective scoring based on verified answer correctness
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher Toggle */}
            <div className="hidden sm:flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setQuizMode('mcq')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  quizMode === 'mcq'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🎯 MCQ
              </button>
              <button
                type="button"
                onClick={() => setQuizMode('flip')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  quizMode === 'flip'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🎴 Flip Card
              </button>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Line */}
        <div className="w-full bg-slate-950 h-1 flex flex-shrink-0">
          <div
            className={`h-full transition-all duration-300 ${
              hasAnswered ? 'w-full bg-emerald-500' : 'w-1/2 bg-indigo-500'
            }`}
          />
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1 overscroll-contain">
          
          {/* Topic Banner */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3.5 sm:p-4 relative overflow-hidden flex-shrink-0">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span className="font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                <BookOpen className="w-3 h-3" />
                {topic.course || 'General Course'} • {topic.module || 'Core Syllabus'}
              </span>
              <span className="font-semibold text-slate-300">
                Weight: <strong className="text-white">{topic.marks}m</strong> • Streak: <strong className="text-white">L{topic.reviewLevel || 0}</strong>
              </span>
            </div>
            <h4 className="text-base font-bold text-white leading-snug">
              {topic.name}
            </h4>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ======================================================== */}
          {/* QUESTION CARD & OPTIONAL RETRIEVAL TIMER                  */}
          {/* ======================================================== */}
          <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-indigo-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {quizData?.source || 'Dynamic Question Generator'}:
              </span>
              <button
                onClick={() => fetchDynamicQuestion(topic)}
                disabled={loadingQuiz || hasAnswered}
                title="Generate a different question for this topic"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-400 hover:text-white px-2 py-0.5 rounded-lg bg-indigo-900/40 border border-indigo-700/50 hover:bg-indigo-800/60 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loadingQuiz ? 'animate-spin' : ''}`} />
                Different Question
              </button>
            </div>

            {loadingQuiz ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-indigo-300">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                <span>Generating active-recall challenge from AI model...</span>
              </div>
            ) : (
              <>
                <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-relaxed bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
                  {quizData?.question || `What is the core execution mechanism and 1 common edge-case trap of ${topic.name}?`}
                </p>

                {/* Collapsible Subtle Hint Toggle */}
                {quizData?.hint && (
                  <div className="pt-0.5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setShowHint(!showHint);
                        setHintUsed(true);
                      }}
                      className="text-[11px] font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1 transition"
                    >
                      <Lightbulb className="w-3 h-3 text-amber-400" />
                      {showHint ? `Hint: ${quizData.hint}` : 'Need a hint? (Click to reveal)'}
                    </button>
                    {hintUsed && !hasAnswered && (
                      <span className="text-[10px] text-amber-300/80 font-medium">
                        (Hint viewed: auto-grade capped at 3/5)
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Optional Retrieval Countdown Timer */}
          {!hasAnswered && !loadingQuiz && (
            <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
              {!timerStarted ? (
                <div className="flex items-center justify-between w-full">
                  <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Test mental retrieval speed:</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerStarted(true);
                      setTimerRunning(true);
                    }}
                    className="px-3 py-1 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-semibold transition flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-indigo-300" />
                    Start 15s Timer
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-8 h-8 flex items-center justify-center">
                      <svg className="w-8 h-8 transform -rotate-90">
                        <circle
                          cx="16"
                          cy="16"
                          r="13"
                          stroke="rgba(51, 65, 85, 0.4)"
                          strokeWidth="2.5"
                          fill="transparent"
                        />
                        <circle
                          cx="16"
                          cy="16"
                          r="13"
                          stroke="#6366f1"
                          strokeWidth="2.5"
                          fill="transparent"
                          strokeDasharray={82}
                          strokeDashoffset={82 - (82 * timerProgress) / 100}
                          className="transition-all duration-1000 ease-linear"
                        />
                      </svg>
                      <span className="absolute text-[10px] font-bold text-white">
                        {secondsLeft}s
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-300">
                      {secondsLeft > 0 ? 'Mental retrieval in progress...' : 'Time up! Select your answer.'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setTimerRunning(!timerRunning)}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition"
                    >
                      {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                    <button
                      onClick={() => {
                        setSecondsLeft(TIMER_INITIAL_SECONDS);
                        setTimerRunning(true);
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* MODE 1: AUTOMATED MCQ CHALLENGE (DEFAULT)                */}
          {/* ======================================================== */}
          {quizMode === 'mcq' && quizData?.options && (
            <div className="space-y-3">
              <span className="text-xs font-bold text-slate-300 block">
                Select the correct answer (System will automatically score your recall):
              </span>

              {/* 4 Interactive Option Cards */}
              <div className="space-y-2">
                {quizData.options.map((optionText, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx];
                  const isOptionCorrect = idx === quizData.correctIndex;
                  const isSelected = selectedOption === idx;

                  let borderClass = 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-700 hover:bg-slate-850';
                  let badgeClass = 'bg-slate-800 text-slate-300';

                  if (hasAnswered) {
                    if (isOptionCorrect) {
                      borderClass = 'border-emerald-500 bg-emerald-950/40 text-emerald-100 shadow-md shadow-emerald-500/10 ring-1 ring-emerald-500/50';
                      badgeClass = 'bg-emerald-500 text-slate-950 font-black';
                    } else if (isSelected) {
                      borderClass = 'border-rose-500 bg-rose-950/40 text-rose-200 ring-1 ring-rose-500/50';
                      badgeClass = 'bg-rose-500 text-white font-black';
                    } else {
                      borderClass = 'border-slate-850 bg-slate-950/40 text-slate-500 opacity-40';
                      badgeClass = 'bg-slate-850 text-slate-500';
                    }
                  } else if (isSelected) {
                    borderClass = 'border-indigo-500 bg-indigo-950/50 text-white shadow-md shadow-indigo-500/20 ring-1 ring-indigo-500/50';
                    badgeClass = 'bg-indigo-600 text-white';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasAnswered || submitting}
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full text-left p-3 sm:p-3.5 rounded-2xl border transition flex items-start gap-3 group relative cursor-pointer ${borderClass}`}
                    >
                      <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 transition mt-0.5 ${badgeClass}`}>
                        {letter}
                      </span>
                      <div className="flex-1 text-xs leading-relaxed font-medium pt-0.5">
                        {optionText}
                      </div>

                      {hasAnswered && isOptionCorrect && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-1 flex-shrink-0">
                          <Check className="w-3 h-3" /> Correct
                        </span>
                      )}

                      {hasAnswered && isSelected && !isOptionCorrect && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center gap-1 flex-shrink-0">
                          <X className="w-3 h-3" /> Missed
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Submit & Auto-Score Button */}
              {!hasAnswered && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={selectedOption === null || submitting}
                    onClick={handleVerifyMcq}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Evaluating & Auto-Updating SM-2 Schedule...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Verify Answer & Auto-Score Recall via SM-2</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* MODE 2: INTERACTIVE 3D FLIP CARD (ALTERNATE OPTION)       */}
          {/* ======================================================== */}
          {quizMode === 'flip' && (
            <div className="space-y-4">
              <div
                onClick={() => setIsCardFlipped(!isCardFlipped)}
                className="w-full p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-[#151f38] border border-slate-800 shadow-xl cursor-pointer hover:border-indigo-500/40 transition duration-300 min-h-[180px] flex flex-col justify-between"
              >
                {!isCardFlipped ? (
                  <div className="space-y-3 text-center my-auto">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">
                      Card Front · Question Challenge
                    </span>
                    <p className="text-sm font-semibold text-white">
                      {quizData?.question}
                    </p>
                    <span className="text-xs text-slate-400 block pt-2">
                      💡 Formulate your answer in your mind, then click to flip card
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 text-left">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                      Card Back · Model Answer & Mechanism
                    </span>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {quizData?.explanation || quizData?.options?.[quizData?.correctIndex || 0]}
                    </p>
                    {quizData?.trap && (
                      <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/20 text-[11px] text-amber-200">
                        ⚠️ <strong>Watch out for:</strong> {quizData.trap}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 text-center text-[10px] text-indigo-300 font-semibold">
                  Click to {isCardFlipped ? 'Flip Back to Question' : 'Reveal Answer Key'} ↻
                </div>
              </div>

              {/* Automated Flip Card Actions (only when flipped and not answered) */}
              {isCardFlipped && !hasAnswered && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <span className="text-xs font-bold text-slate-300 block">
                    How well did your mental recall match the card?
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFlipCardRate(1)}
                      className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 hover:bg-rose-900/40 text-rose-300 text-xs font-semibold text-center transition"
                    >
                      <span className="block font-bold">Missed It</span>
                      <span className="text-[10px] text-rose-400/80">Auto-Score 1 (Reset)</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFlipCardRate(3)}
                      className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/30 hover:bg-indigo-900/40 text-indigo-300 text-xs font-semibold text-center transition"
                    >
                      <span className="block font-bold">With Effort</span>
                      <span className="text-[10px] text-indigo-400/80">Auto-Score 3 (Pass)</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFlipCardRate(5)}
                      className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 hover:bg-emerald-900/40 text-emerald-300 text-xs font-semibold text-center transition"
                    >
                      <span className="block font-bold">Perfect Recall</span>
                      <span className="text-[10px] text-emerald-400/80">Auto-Score 5 (Boost)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* AUTOMATED RESULT, SM-2 UPDATE & EXPLANATION BANNER       */}
          {/* ======================================================== */}
          {hasAnswered && (
            <div className="space-y-4 pt-1 animate-in fade-in duration-200">
              
              {/* Automated Evaluation Card */}
              {isCorrect ? (
                <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">
                        {hintUsed ? 'Correct Recall (Score: 3/5)' : 'Flawless Active Recall! (Score: 5/5)'}
                      </span>
                      <span className="text-[10px] text-emerald-300 block mt-0.5">
                        {hintUsed
                          ? 'Answer verified after hint. SM-2 repetition streak advanced!'
                          : 'Correct answer verified on first attempt. SM-2 interval boosted!'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-xs font-extrabold text-emerald-400 block">
                      +{result?.sm2Calculations?.intervalDays ?? result?.topic?.interval ?? 1} Days
                    </span>
                    <span className="text-[10px] text-slate-400">Next Review</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center flex-shrink-0">
                      <XCircle className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Incorrect Answer (Automated Score: 1/5)
                      </span>
                      <span className="text-[10px] text-rose-300 block mt-0.5">
                        Memory decay detected. SM-2 has rescheduled this topic for tomorrow.
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-xs font-extrabold text-rose-400 block">
                      Tomorrow
                    </span>
                    <span className="text-[10px] text-slate-400">Reset Interval</span>
                  </div>
                </div>
              )}

              {/* Detailed Technical Explanation */}
              {quizData?.explanation && (
                <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-bold text-indigo-400 uppercase tracking-wider">
                    <span>Explanation & Mechanism:</span>
                    {quizData?.articleUrl && (
                      <a
                        href={quizData.articleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] text-emerald-400 hover:text-emerald-300 normal-case capitalize"
                      >
                        Read Verified Reference <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {quizData.explanation}
                  </p>
                  {quizData.trap && (
                    <div className="p-2 rounded-xl bg-amber-950/30 border border-amber-500/20 text-[11px] text-amber-200">
                      💡 <strong>Watch out for:</strong> {quizData.trap}
                    </div>
                  )}
                </div>
              )}

              {/* SM-2 Metrics Calculations Display */}
              {result && (
                <div className="grid grid-cols-3 gap-2 bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Next Review</span>
                    <span className="text-xs font-bold text-emerald-400 mt-0.5">
                      {result.topic?.nextReviewDate ? new Date(result.topic.nextReviewDate).toLocaleDateString() : 'Tomorrow'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Interval</span>
                    <span className="text-xs font-bold text-white mt-0.5">
                      +{result.sm2Calculations?.intervalDays ?? result.intervalDays ?? result.topic?.interval ?? 1} days
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">Ease Factor</span>
                    <span className="text-xs font-bold text-indigo-400 mt-0.5">
                      {(result.sm2Calculations?.newEaseFactor ?? result.topic?.easeFactor ?? 2.5).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Sequential Topic Advancer ("only they move next") */}
              <div className="space-y-2 pt-1">
                {nextTopic ? (
                  <button
                    type="button"
                    onClick={handleGoToNextTopic}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition flex items-center justify-center gap-2 group"
                  >
                    <span>Next Review: {nextTopic.name}</span>
                    <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-white/20 text-white">
                      {remainingDue.length} due left
                    </span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-2">
                    <Award className="w-4 h-4" />
                    <span>🎉 All pending reviews completed for today!</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold transition"
                >
                  Return to Dashboard
                </button>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
