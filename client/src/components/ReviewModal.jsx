import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { playSuccessChime } from '../utils/audioStudySynth';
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
  Check,
  Loader2,
  Lightbulb
} from 'lucide-react';

const TIMER_INITIAL_SECONDS = 20;

export default function ReviewModal({
  topic,
  dueTopics = [],
  onClose,
  onSelectTopic,
  onReviewSuccess
}) {
  const [quizMode, setQuizMode] = useState('mcq');

  // Full-topic Multi-Question States
  const [quizData, setQuizData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [questionAnswers, setQuestionAnswers] = useState([]);
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  // Timer states
  const [secondsLeft, setSecondsLeft] = useState(TIMER_INITIAL_SECONDS);
  const [timerStarted, setTimerStarted] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef(null);

  // Per-question interaction states
  const [showHint, setShowHint] = useState(false);
  const [hintUsedForCurrent, setHintUsedForCurrent] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [hasAnsweredCurrent, setHasAnsweredCurrent] = useState(false);
  const [isCurrentCorrect, setIsCurrentCorrect] = useState(false);

  // Flip Card Interaction States
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // Submission & SM-2 Result States
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [automatedScore, setAutomatedScore] = useState(null);
  const [result, setResult] = useState(null);

  // Fetch full topic multi-question battery
  const fetchDynamicQuestions = async (activeTopic, isRefresh = false) => {
    if (!activeTopic) return;
    setLoadingQuiz(true);
    setCurrentQuestionIndex(0);
    setQuestionAnswers([]);
    setShowHint(false);
    setHintUsedForCurrent(false);
    setTimerStarted(false);
    setTimerRunning(false);
    setSelectedOption(null);
    setHasAnsweredCurrent(false);
    setIsCardFlipped(false);
    setResult(null);
    setError('');

    try {
      const res = await api.post(
        '/tutor/quiz-question',
        {
          topicId: activeTopic._id,
          topicName: activeTopic.name,
          course: activeTopic.course,
          difficulty: activeTopic.difficulty,
          refresh: isRefresh
        },
        { timeout: 65000 }
      );

      const data = res.data;
      let qList = Array.isArray(data.questions) && data.questions.length > 0 ? data.questions : [data];

      qList = qList.map((q) => {
        if (!Array.isArray(q.options) || q.options.length < 4) {
          return {
            ...q,
            options: [
              q.options?.[0] || 'Correct architectural principle',
              q.options?.[1] || 'Alternative configuration',
              q.options?.[2] || 'Common pitfall assumption',
              q.options?.[3] || 'Legacy mechanism constraint'
            ],
            correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0
          };
        }
        return q;
      });

      setQuizData(data);
      setQuestions(qList);
    } catch (err) {
      console.error('Failed to fetch active recall battery:', err);
      setQuestions([]);
      setError(err.response?.data?.message || err.message || 'Unable to load recall quiz. Please ensure Gemini AI (or Ollama) is configured.');
    } finally {
      setLoadingQuiz(false);
    }
  };

  useEffect(() => {
    fetchDynamicQuestions(topic);
  }, [topic]);

  // Timer logic
  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  const handleStartTimer = () => {
    setTimerStarted(true);
    setTimerRunning(true);
  };

  const handleToggleTimer = () => {
    setTimerRunning(!timerRunning);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setSecondsLeft(TIMER_INITIAL_SECONDS);
  };

  const activeQuestion = questions[currentQuestionIndex] || null;

  // Handle option selection
  const handleSelectOption = (index) => {
    if (hasAnsweredCurrent || !activeQuestion) return;

    setSelectedOption(index);
    setHasAnsweredCurrent(true);
    setTimerRunning(false);

    const isCorrect = index === activeQuestion.correctIndex;
    setIsCurrentCorrect(isCorrect);

    const updatedAnswers = [
      ...questionAnswers,
      {
        questionIndex: currentQuestionIndex,
        selectedOption: index,
        isCorrect,
        hintUsed: hintUsedForCurrent,
        secondsTaken: TIMER_INITIAL_SECONDS - secondsLeft
      }
    ];
    setQuestionAnswers(updatedAnswers);
  };

  // Next question or composite SM-2 submission
  const handleNextOrSubmit = async () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
      setHasAnsweredCurrent(false);
      setIsCurrentCorrect(false);
      setShowHint(false);
      setHintUsedForCurrent(false);
      setSecondsLeft(TIMER_INITIAL_SECONDS);
      setTimerStarted(false);
      setTimerRunning(false);
    } else {
      await submitCompositeQuizScore();
    }
  };

  // Submit calculated composite SM-2 score
  const submitCompositeQuizScore = async () => {
    const totalQ = questions.length || 1;
    const correctCount = questionAnswers.filter((a) => a.isCorrect).length;
    const accuracy = correctCount / totalQ;

    let computedScore = 3;
    if (accuracy === 1.0) {
      computedScore = questionAnswers.some((a) => a.hintUsed) ? 4 : 5;
    } else if (accuracy >= 0.75) {
      computedScore = 4;
    } else if (accuracy >= 0.5) {
      computedScore = 3;
    } else if (accuracy >= 0.25) {
      computedScore = 2;
    } else {
      computedScore = 1;
    }

    setAutomatedScore(computedScore);
    setSubmitting(true);
    setError('');

    try {
      const res = await api.put(`/topics/${topic._id}/review`, {
        rating: computedScore,
        quality: computedScore
      });
      setResult(res.data);
      playSuccessChime();
      if (onReviewSuccess) {
        onReviewSuccess(res.data.topic);
      }
    } catch (err) {
      console.error('Quiz review recording failed:', err);
      setError(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  // Flip card quick rating
  const handleFlipCardRate = async (score) => {
    if (submitting) return;
    setAutomatedScore(score);
    setSubmitting(true);
    setError('');

    try {
      const res = await api.put(`/topics/${topic._id}/review`, {
        rating: score,
        quality: score
      });
      setResult(res.data);
      playSuccessChime();
      if (onReviewSuccess) {
        onReviewSuccess(res.data.topic);
      }
    } catch (err) {
      console.error('Flip card review recording failed:', err);
      setError(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#2D3A47]/45 backdrop-blur-md overflow-y-auto font-sans">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="glass-panel border border-white/55 shadow-[0_24px_64px_rgba(45,58,71,0.18)] rounded-3xl w-full max-w-xl max-h-[92vh] sm:max-h-[88vh] flex flex-col relative z-10 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200 text-[#2D3A47] bg-white/78 backdrop-blur-2xl">
        
        {/* Header with Mode Switcher & Close */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 bg-white/55 backdrop-blur-md border-b border-white/50 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-[#F7C8D3]/35 border border-[#B46A72]/20 flex items-center justify-center text-[#8B2C35] shadow-xs flex-shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-serif font-bold text-[#2D3A47] leading-tight">
                  Active Recall · Full Topic Battery
                </h3>
                {quizData?.status === 'online' ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#A8B58A]/25 text-[#486b36] border border-[#A8B58A]/40 font-semibold flex items-center gap-1 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#486b36] animate-pulse" />
                    {quizData?.source || 'Gemini AI'}
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/40 text-[#475569] border border-white/60 font-medium">
                    Knowledge Bank
                  </span>
                )}
              </div>
              <p className="text-xs text-[#475569] font-medium truncate max-w-[220px]">
                {topic.name} ({topic.course || 'General'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Regen AI Button for fresh questions */}
            <button
              type="button"
              disabled={loadingQuiz}
              onClick={() => fetchDynamicQuestions(topic, true)}
              title="Generate fresh active recall questions with AI Tutor"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold text-[#8B2C35] glass-block-hover bg-white/50 border border-white/60 shadow-2xs transition disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3 text-[#8B2C35]" />
              <span>Regen AI</span>
            </button>

            {/* Mode Switcher */}
            <div className="glass-block p-1 rounded-full flex items-center border border-white/60 text-xs shadow-xs">
              <button
                type="button"
                onClick={() => setQuizMode('mcq')}
                className={`px-3 py-1 rounded-full font-semibold transition ${
                  quizMode === 'mcq'
                    ? 'bg-[#B46A72] text-[#FFF7E6] shadow-xs'
                    : 'text-[#475569] hover:text-[#2D3A47]'
                }`}
              >
                🎯 MCQ
              </button>
              <button
                type="button"
                onClick={() => setQuizMode('flip')}
                className={`px-3 py-1 rounded-full font-semibold transition ${
                  quizMode === 'flip'
                    ? 'bg-[#2D3A47] text-[#FFF7E6] shadow-xs'
                    : 'text-[#475569] hover:text-[#2D3A47]'
                }`}
              >
                🎴 Flip
              </button>
            </div>

            <button
              onClick={onClose}
              className="text-[#475569] hover:text-[#2D3A47] p-1.5 rounded-full hover:bg-white/50 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-Question Stepper Progress Header */}
        {!result && questions.length > 1 && (
          <div className="px-5 sm:px-6 py-2.5 bg-white/16 backdrop-blur-md border-b border-white/35 flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span className="flex items-center gap-1.5 text-[#2D3A47]">
              <Sparkles className="w-3.5 h-3.5 text-[#8B2C35]" />
              <span>Question {currentQuestionIndex + 1} of {questions.length}</span>
            </span>

            {/* Question Step Indicators */}
            <div className="flex items-center gap-1.5">
              {questions.map((_, qidx) => {
                const answer = questionAnswers.find((a) => a.questionIndex === qidx);
                return (
                  <div
                    key={qidx}
                    className={`w-2.5 h-2.5 rounded-full transition-all ${
                      answer
                        ? answer.isCorrect
                          ? 'bg-[#486b36]'
                          : 'bg-[#B46A72]'
                        : qidx === currentQuestionIndex
                        ? 'bg-[#B46A72] scale-125 ring-2 ring-[#B46A72]/30'
                        : 'bg-stone-300'
                    }`}
                    title={`Question ${qidx + 1}`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 overscroll-contain">
          
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          {/* SM-2 Final Completion Screen */}
          {result ? (
            <div className="py-6 space-y-5 text-center animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-[#A8B58A]/25 border border-[#A8B58A]/40 text-[#486b36] mx-auto flex items-center justify-center shadow-xs">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <h4 className="text-xl font-serif font-bold text-[#2D3A47]">
                  Full Topic Review Complete!
                </h4>
                <p className="text-xs text-[#475569] mt-1 font-medium">
                  SuperMemo SM-2 Spaced Repetition interval calculated and committed.
                </p>
              </div>

              {/* Score and Stats */}
              <div className="grid grid-cols-3 gap-2.5 p-3.5 glass-block rounded-2xl max-w-sm mx-auto text-center shadow-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#475569]">Accuracy</span>
                  <span className="block text-base font-extrabold text-[#2D3A47]">
                    {questionAnswers.filter((a) => a.isCorrect).length} / {questions.length}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#8B2C35]">SM-2 Rating</span>
                  <span className="block text-base font-extrabold text-[#8B2C35]">
                    {automatedScore} / 5
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#486b36]">Next Review</span>
                  <span className="block text-base font-extrabold text-[#486b36]">
                    {result.intervalDays} {result.intervalDays === 1 ? 'day' : 'days'}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="pill-btn-primary px-6 py-2.5 text-xs font-semibold text-[#FFF7E6] shadow-md transition"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          ) : loadingQuiz ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#8B2C35] animate-spin mx-auto" />
              <p className="text-xs text-[#475569] font-medium">Generating full-topic questions from curriculum...</p>
            </div>
          ) : !activeQuestion ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F7C8D3]/30 border border-[#B46A72]/30 text-[#B46A72] mx-auto flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#2D3A47]">Quiz Questions Unavailable</h4>
                <p className="text-xs text-[#6E7C8A] max-w-sm mx-auto">
                  {error || 'Unable to generate questions from AI Tutor for this topic.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchDynamicQuestions(topic, true)}
                className="pill-btn-primary px-5 py-2 text-xs font-semibold text-[#FFF7E6] shadow-sm transition inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Retry AI Generation</span>
              </button>
            </div>
          ) : quizMode === 'mcq' ? (
            /* MCQ QUESTION BATTERY VIEW */
            <div className="space-y-4">
              
              {/* Question Box */}
              <div className="p-4 rounded-2xl glass-block space-y-2 shadow-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2C35]">
                    Dimension {currentQuestionIndex + 1}
                  </span>

                  {/* Recall Timer */}
                  <div className="flex items-center gap-2">
                    {!timerStarted ? (
                      <button
                        type="button"
                        onClick={handleStartTimer}
                        className="px-2.5 py-1 rounded-full glass-block glass-block-hover border border-white/40 text-xs text-[#475569] hover:text-[#8B2C35] flex items-center gap-1 transition shadow-xs font-semibold"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#8B2C35]" />
                        <span>Start Timer ({secondsLeft}s)</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-block border border-white/60 text-xs shadow-xs">
                        <Clock className={`w-3.5 h-3.5 ${secondsLeft <= 5 ? 'text-[#991B1B] animate-pulse' : 'text-[#2D3A47]'}`} />
                        <span className="font-mono font-bold text-[#2D3A47]">{secondsLeft}s</span>
                        <button onClick={handleToggleTimer} className="text-[#475569] hover:text-[#2D3A47] ml-1">
                          {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                        <button onClick={handleResetTimer} className="text-[#475569] hover:text-[#2D3A47]">
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <h4 className="text-sm sm:text-base font-serif font-bold text-[#2D3A47] leading-relaxed pt-1">
                  {activeQuestion.question}
                </h4>
              </div>

              {/* 4 Options (A, B, C, D) */}
              <div className="space-y-2.5">
                {activeQuestion.options.map((option, idx) => {
                  const letters = ['A', 'B', 'C', 'D'];
                  const isSelected = selectedOption === idx;
                  const isAnswerCorrect = idx === activeQuestion.correctIndex;

                  let optionStyle = 'glass-block glass-block-hover hover:border-[#B46A72]/40 text-[#2D3A47] shadow-xs';

                  if (hasAnsweredCurrent) {
                    if (isAnswerCorrect) {
                      optionStyle = 'bg-[#A8B58A]/30 border-[#A8B58A]/50 text-[#2D3A47] font-semibold backdrop-blur-md';
                    } else if (isSelected && !isAnswerCorrect) {
                      optionStyle = 'bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] font-semibold line-through backdrop-blur-md';
                    } else {
                      optionStyle = 'bg-white/20 border-white/40 text-[#475569] opacity-60 backdrop-blur-sm';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasAnsweredCurrent}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border text-xs sm:text-sm transition flex items-start gap-3 ${optionStyle}`}
                    >
                      <span className="w-6 h-6 rounded-full bg-white/50 border border-white/70 flex items-center justify-center font-bold text-xs flex-shrink-0 text-[#2D3A47]">
                        {letters[idx]}
                      </span>
                      <span className="flex-1 pt-0.5 leading-snug">{option}</span>
                      {hasAnsweredCurrent && isAnswerCorrect && (
                        <Check className="w-4 h-4 text-[#486b36] flex-shrink-0 mt-0.5" />
                      )}
                      {hasAnsweredCurrent && isSelected && !isAnswerCorrect && (
                        <X className="w-4 h-4 text-[#991B1B] flex-shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Hint Accordion */}
              {!hasAnsweredCurrent && activeQuestion.hint && (
                <div className="pt-1">
                  {!showHint ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowHint(true);
                        setHintUsedForCurrent(true);
                      }}
                      className="text-xs text-[#8B2C35] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>Need a hint? (Reveals clue)</span>
                    </button>
                  ) : (
                    <div className="p-3 bg-[#FFF7E6] border border-[#B46A72]/20 rounded-2xl text-xs text-[#2D3A47] space-y-1 shadow-xs">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B2C35] block">
                        💡 Key Clue
                      </span>
                      <p>{activeQuestion.hint}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Explanation & Trap Box */}
              {hasAnsweredCurrent && (
                <div className="p-4 rounded-2xl glass-block border border-white/60 space-y-3 animate-in fade-in duration-200 shadow-xs">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-semibold flex items-center gap-1.5 ${isCurrentCorrect ? 'text-[#486b36]' : 'text-[#991B1B]'}`}>
                      {isCurrentCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      <span>{isCurrentCorrect ? 'Correct Recall!' : 'Common Misconception'}</span>
                    </span>
                  </div>

                  <p className="text-xs text-[#2D3A47] leading-relaxed">
                    {activeQuestion.explanation}
                  </p>

                  {activeQuestion.trap && (
                    <div className="p-2.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-xl text-[11px] text-[#991B1B]">
                      <strong className="font-bold">⚠️ Distractor Trap:</strong> {activeQuestion.trap}
                    </div>
                  )}

                  {/* Next Question / Finish Button */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextOrSubmit}
                      disabled={submitting}
                      className="pill-btn-primary px-5 py-2.5 text-xs font-semibold text-[#FFF7E6] shadow-md transition flex items-center gap-1.5"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                      ) : currentQuestionIndex < questions.length - 1 ? (
                        <>
                          <span>Next Question ({currentQuestionIndex + 2}/{questions.length})</span>
                          <ArrowRight className="w-4 h-4 text-white" />
                        </>
                      ) : (
                        <>
                          <span>Finish Full-Topic Quiz</span>
                          <Check className="w-4 h-4 text-white" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

            </div>
          ) : (
            /* FLIP CARD VIEW */
            <div className="space-y-4">
              <div
                onClick={() => setIsCardFlipped(!isCardFlipped)}
                className="min-h-52 p-6 rounded-3xl glass-block glass-block-hover border border-white/60 flex flex-col justify-between cursor-pointer hover:border-[#B46A72]/40 transition text-center shadow-xs"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8B2C35]">
                  {isCardFlipped ? 'Card Answer & Mechanism' : 'Active Recall Challenge'}
                </div>

                <div className="text-sm sm:text-base font-serif font-bold text-[#2D3A47] my-4 leading-relaxed">
                  {isCardFlipped
                    ? activeQuestion?.explanation || 'Comprehensive core mechanism.'
                    : activeQuestion?.question || `Explain the internal mechanism and failure traps of ${topic.name}.`}
                </div>

                <span className="text-[10px] text-[#475569] font-medium">
                  Click to {isCardFlipped ? 'view challenge question' : 'reveal verified answer'}
                </span>
              </div>

              {/* Flip Card Rating (1-5) */}
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-bold text-[#475569] block text-center">
                  Rate Your Recall Confidence
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { score: 1, label: 'Blackout', color: 'bg-[#F7C8D3]/35 text-[#8B2C35] border-[#B46A72]/30' },
                    { score: 2, label: 'Struggled', color: 'bg-[#FFF7E6] text-[#8B2C35] border-[#B46A72]/20' },
                    { score: 3, label: 'Fair', color: 'bg-white text-[#2D3A47] border-[#2D3A47]/15' },
                    { score: 4, label: 'Good', color: 'bg-[#A8B58A]/20 text-[#486b36] border-[#A8B58A]/35' },
                    { score: 5, label: 'Mastered', color: 'bg-[#A8B58A]/35 text-[#486b36] border-[#A8B58A]/60' }
                  ].map((btn) => (
                    <button
                      key={btn.score}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFlipCardRate(btn.score)}
                      className={`py-2.5 rounded-2xl border text-xs font-bold transition flex flex-col items-center shadow-xs hover:scale-105 ${btn.color}`}
                    >
                      <span>{btn.score}</span>
                      <span className="text-[9px] font-semibold mt-0.5">{btn.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
