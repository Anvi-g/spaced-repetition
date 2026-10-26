import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  Brain,
  Sparkles,
  X,
  Send,
  Loader2,
  ExternalLink,
  BookOpen,
  HelpCircle,
  Award,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Code2,
  Lightbulb,
  Flame,
  MessageSquare,
  ChevronRight
} from 'lucide-react';

export default function LocalTutorDrawer({ topic, isOpen, onClose, onTopicUpdated }) {
  // Tabs: 'concept' | 'doubt' | 'recall'
  const [activeTab, setActiveTab] = useState('concept');
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [lessonData, setLessonData] = useState(null);
  const [errorExplain, setErrorExplain] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Ask Doubt states
  const [doubtInput, setDoubtInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [loadingDoubt, setLoadingDoubt] = useState(false);

  // Active Recall Quiz states
  const [quizAnswer, setQuizAnswer] = useState('');
  const [grading, setGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState(null);
  const [showHint, setShowHint] = useState(false);

  // Load lesson when drawer opens with a new topic
  useEffect(() => {
    if (isOpen && topic) {
      fetchExplanation();
      setChatHistory([]);
      setQuizAnswer('');
      setGradeResult(null);
      setShowHint(false);
      setActiveTab('concept');
    }
  }, [isOpen, topic?._id]);

  const fetchExplanation = async () => {
    if (!topic) return;
    setLoadingExplain(true);
    setErrorExplain('');
    setLessonData(null);

    try {
      const res = await api.post('/tutor/explain', {
        topicName: topic.name,
        topicId: topic._id,
        course: topic.course,
        difficulty: topic.difficulty
      });
      setLessonData(res.data);
    } catch (err) {
      console.error('AI Tutor explanation failed:', err);
      setErrorExplain(err.response?.data?.message || 'Failed to connect to Local AI Tutor.');
    } finally {
      setLoadingExplain(false);
    }
  };

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleAskDoubt = async (customQuestion) => {
    const question = (customQuestion || doubtInput).trim();
    if (!question || loadingDoubt) return;

    setDoubtInput('');
    const userMsg = { sender: 'student', text: question };
    setChatHistory((prev) => [...prev, userMsg]);
    setLoadingDoubt(true);

    try {
      const res = await api.post('/tutor/ask', {
        topicName: topic.name,
        question
      });

      const tutorMsg = {
        sender: 'tutor',
        text: res.data.answer,
        status: res.data.status,
        links: res.data.links
      };
      setChatHistory((prev) => [...prev, tutorMsg]);
    } catch (err) {
      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'tutor',
          text: 'Unable to connect to local Ollama tutor right now. Please verify `ollama serve` is running.',
          isError: true
        }
      ]);
    } finally {
      setLoadingDoubt(false);
    }
  };

  const handleGradeQuiz = async (e) => {
    e.preventDefault();
    if (!quizAnswer.trim() || grading) return;

    setGrading(true);
    setGradeResult(null);

    try {
      const activeQuestion = lessonData?.quizQuestion || `Explain the core mechanism, code flow, and edge cases of ${topic.name}.`;
      const res = await api.post('/tutor/grade-quiz', {
        topicId: topic._id,
        question: activeQuestion,
        studentAnswer: quizAnswer.trim()
      });

      setGradeResult(res.data);
      if (res.data.topic && onTopicUpdated) {
        onTopicUpdated(res.data.topic);
      }
    } catch (err) {
      console.error('Grading failed:', err);
      setGradeResult({
        error: err.response?.data?.message || 'Failed to evaluate recall quiz.'
      });
    } finally {
      setGrading(false);
    }
  };

  if (!isOpen || !topic) return null;

  const currentQuizQuestion = lessonData?.quizQuestion || `Explain the architectural flow and edge cases of ${topic.name}.`;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
      />

      {/* Slide-out Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-xl bg-[#0e1628] border-l border-slate-800 shadow-2xl flex flex-col h-full max-h-screen overflow-hidden animate-in slide-in-from-right duration-250">
          
          {/* Header */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-[#111c34] border-b border-slate-800 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 flex-shrink-0">
                <Brain className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white leading-tight truncate max-w-[200px] sm:max-w-[280px]">
                    {topic.name}
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-medium flex-shrink-0">
                    AI Tutor
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate">
                  {topic.course || 'General'} • {topic.marks} Marks • L{topic.reviewLevel || 0}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition flex-shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs (Concept | Doubt | Recall) */}
          <div className="flex items-center border-b border-slate-800 bg-slate-900/60 px-2 sm:px-4 text-xs font-semibold gap-1 flex-shrink-0 overflow-x-auto">
            <button
              onClick={() => setActiveTab('concept')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'concept'
                  ? 'border-indigo-500 text-indigo-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Concept</span>
            </button>

            <button
              onClick={() => setActiveTab('doubt')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'doubt'
                  ? 'border-indigo-500 text-indigo-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Doubt / Q&A</span>
              {chatHistory.length > 0 && (
                <span className="px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 rounded-full text-[10px]">
                  {chatHistory.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('recall')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'recall'
                  ? 'border-indigo-500 text-indigo-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Recall Quiz</span>
              <span className="bg-emerald-500/15 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                SM-2
              </span>
            </button>
          </div>

          {/* Drawer Body Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
            
            {/* ======================================================== */}
            {/* TAB 1: CONCEPT LESSON                                    */}
            {/* ======================================================== */}
            {activeTab === 'concept' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                
                {loadingExplain && (
                  <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                    <div>
                      <p className="text-sm font-semibold text-slate-200">
                        Generating structured lesson with Local AI...
                      </p>
                      <p className="text-xs text-slate-500">
                        Synthesizing core intuition, code blueprints & exam gotchas
                      </p>
                    </div>
                  </div>
                )}

                {errorExplain && (
                  <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-400" />
                    <div>
                      <strong className="block font-semibold">AI Tutor Offline</strong>
                      <span>{errorExplain}</span>
                    </div>
                  </div>
                )}

                {lessonData && (
                  <div className="space-y-4">
                    
                    {/* Model Source Badge & Refresh */}
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium text-indigo-400">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        {lessonData.source || 'Local AI Tutor'}
                      </span>
                      <button
                        onClick={fetchExplanation}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded-lg bg-slate-800/80 hover:bg-slate-750 transition"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Regenerate
                      </button>
                    </div>

                    {/* Section 1: Core Concept Card */}
                    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        Core Concept & Mechanism
                      </h4>
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {lessonData.concept || lessonData.content}
                      </p>
                    </div>

                    {/* Section 2: Technical Blueprint / Code Syntax Box */}
                    {lessonData.codeExample && (
                      <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-inner space-y-0">
                        <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400 font-mono">
                          <span className="flex items-center gap-1.5 text-indigo-300">
                            <Code2 className="w-3.5 h-3.5" />
                            <span>Implementation Blueprint</span>
                          </span>
                          <button
                            onClick={() => handleCopyCode(lessonData.codeExample)}
                            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 transition"
                          >
                            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                          </button>
                        </div>
                        <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                          {lessonData.codeExample}
                        </pre>
                      </div>
                    )}

                    {/* Section 3: Exam Gotchas & Common Traps */}
                    {lessonData.traps && lessonData.traps.length > 0 && (
                      <div className="bg-amber-950/20 border border-amber-500/30 rounded-2xl p-4 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          Common Exam Traps & Gotchas
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {lessonData.traps.map((trap, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-amber-400 font-bold">•</span>
                              <span>{trap}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Section 4: Verified Developer Links */}
                    {lessonData.links && (
                      <div className="p-3.5 rounded-2xl bg-slate-900/50 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-400 font-medium">Verified Documentation:</span>
                        <div className="flex items-center gap-2">
                          {lessonData.links.geeksforgeeks && (
                            <a
                              href={lessonData.links.geeksforgeeks}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] font-semibold transition"
                            >
                              <span>GeeksforGeeks</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {lessonData.links.mdn && (
                            <a
                              href={lessonData.links.mdn}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 border border-indigo-500/30 text-[11px] font-semibold transition"
                            >
                              <span>MDN Docs</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Bottom Quick-action into Recall Quiz */}
                    <div className="pt-2">
                      <button
                        onClick={() => setActiveTab('recall')}
                        className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 hover:text-white border border-slate-700/60 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                      >
                        <span>Test Recall on this Topic</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>
                )}

              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 2: ASK DOUBT (Q&A)                                   */}
            {/* ======================================================== */}
            {activeTab === 'doubt' && (
              <div className="flex flex-col h-full space-y-3 animate-in fade-in duration-200">
                
                {/* Pre-suggested quick doubt chips */}
                <div className="space-y-1.5 flex-shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Quick Doubt Suggestions:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'What is 1 common edge-case trap?',
                      'Explain the execution flow step-by-step',
                      'How is this tested in exam questions?',
                      'Show a minimal code example'
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleAskDoubt(chip)}
                        className="text-[10px] px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-850 text-slate-300 transition"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chat History Flow */}
                <div className="space-y-3 flex-1 min-h-[160px] overflow-y-auto pr-1">
                  {chatHistory.length === 0 ? (
                    <div className="py-14 text-center text-slate-500 space-y-2">
                      <MessageSquare className="w-8 h-8 mx-auto text-slate-600" />
                      <p className="text-xs font-medium text-slate-300">
                        Ask any doubt regarding {topic.name}
                      </p>
                      <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                        Your local AI tutor will explain edge cases, algorithm mechanics, and exam questions.
                      </p>
                    </div>
                  ) : (
                    chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`flex flex-col ${msg.sender === 'student' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                            msg.sender === 'student'
                              ? 'bg-indigo-600 text-white rounded-br-none shadow-md'
                              : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none whitespace-pre-wrap'
                          }`}
                        >
                          {msg.text}
                          {msg.links?.geeksforgeeks && (
                            <div className="mt-2 pt-2 border-t border-slate-800">
                              <a
                                href={msg.links.geeksforgeeks}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                              >
                                View GeeksforGeeks Tutorial <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}

                  {loadingDoubt && (
                    <div className="flex items-center gap-2 text-xs text-indigo-400 p-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Local AI tutor is generating answer...</span>
                    </div>
                  )}
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskDoubt();
                  }}
                  className="flex items-center gap-2 pt-2 border-t border-slate-800 flex-shrink-0"
                >
                  <input
                    type="text"
                    value={doubtInput}
                    onChange={(e) => setDoubtInput(e.target.value)}
                    placeholder={`Ask doubt about ${topic.name}...`}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!doubtInput.trim() || loadingDoubt}
                    className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 3: RECALL QUIZ & AUTO-GRADE VIA SM-2                 */}
            {/* ======================================================== */}
            {activeTab === 'recall' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                
                {/* Specific Challenge Question */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      Topic-Specific Active Recall Challenge
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHint(!showHint)}
                      className="text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1"
                    >
                      <Lightbulb className="w-3 h-3" />
                      {showHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                  </div>

                  <p className="text-xs font-semibold text-white leading-relaxed bg-slate-950 p-3 rounded-xl border border-slate-850">
                    {currentQuizQuestion}
                  </p>

                  {showHint && (
                    <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/20 text-[11px] text-amber-200">
                      💡 <strong>Hint:</strong> Focus on the underlying runtime mechanism, data structure changes, and boundary condition failures.
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Type your explanation from memory. The local AI will grade your recall depth and automatically calculate your next SuperMemo SM-2 interval!
                  </p>
                </div>

                {/* Answer Form */}
                <form onSubmit={handleGradeQuiz} className="space-y-3">
                  <textarea
                    rows={4}
                    value={quizAnswer}
                    onChange={(e) => setQuizAnswer(e.target.value)}
                    placeholder="Type your recalled explanation or key points here..."
                    className="w-full bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed"
                  />

                  <button
                    type="submit"
                    disabled={!quizAnswer.trim() || grading}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 text-white text-xs font-semibold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {grading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Evaluating Active Recall with Ollama...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        Submit & Auto-Grade via SM-2
                      </>
                    )}
                  </button>
                </form>

                {/* Grade Results Display */}
                {gradeResult && (
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 animate-in fade-in duration-200">
                    {gradeResult.error ? (
                      <div className="text-xs text-rose-400">{gradeResult.error}</div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                          <span className="text-xs font-bold text-slate-200">AI Tutor Evaluation</span>
                          <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Quality Score: {gradeResult.grade} / 5
                          </span>
                        </div>

                        {/* Feedback from AI */}
                        <div className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-3 rounded-xl border border-slate-850">
                          <strong className="block text-indigo-400 text-[10px] uppercase tracking-wider mb-1">
                            Constructive Feedback:
                          </strong>
                          {gradeResult.feedback}
                        </div>

                        {/* Ideal Answer Criteria */}
                        {gradeResult.idealAnswer && (
                          <div className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-3 rounded-xl border border-slate-850">
                            <strong className="block text-emerald-400 text-[10px] uppercase tracking-wider mb-1">
                              Model Answer Criteria:
                            </strong>
                            {gradeResult.idealAnswer}
                          </div>
                        )}

                        {/* SM-2 Interval Extension notification */}
                        {gradeResult.sm2Calculations && (
                          <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            <span>
                              Next spaced repetition review in <strong>+{gradeResult.sm2Calculations.intervalDays} days</strong> (Ease Factor: {gradeResult.sm2Calculations.newEaseFactor.toFixed(2)})
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

              </div>
            )}

          </div>

        </div>
      </div>
    </div>
  );
}
