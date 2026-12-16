import React, { useState, useEffect } from 'react';
import api, { API_BASE_URL } from '../api/client';
import {
  Brain,
  Sparkles,
  BookOpen,
  Code2,
  AlertTriangle,
  ExternalLink,
  MessageSquare,
  Send,
  Loader2,
  X,
  Check,
  Copy,
  ChevronRight,
  Flame,
  Award,
  RefreshCw,
  HelpCircle,
  Lightbulb,
  CheckCircle2
} from 'lucide-react';

export default function LocalTutorDrawer({
  topic,
  isOpen,
  onClose,
  onTopicUpdated
}) {
  const [activeTab, setActiveTab] = useState('concept'); // 'concept' | 'doubt' | 'recall'

  // Concept state
  const [lessonData, setLessonData] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [streamTokens, setStreamTokens] = useState(0);
  const [errorExplain, setErrorExplain] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Doubt (chat) state
  const [chatHistory, setChatHistory] = useState([]);
  const [doubtInput, setDoubtInput] = useState('');
  const [loadingDoubt, setLoadingDoubt] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState(null);

  // Recall quiz state
  const [quizAnswer, setQuizAnswer] = useState('');
  const [grading, setGrading] = useState(false);
  const [gradeResult, setGradeResult] = useState(null);
  const [showHint, setShowHint] = useState(false);

  // Check Ollama status
  useEffect(() => {
    if (isOpen) {
      api.get('/tutor/status')
        .then((res) => setOllamaStatus(res.data))
        .catch(() => setOllamaStatus({ online: false }));
    }
  }, [isOpen]);

  // Stream structured lesson over SSE with automatic fallback to standard JSON endpoint
  const streamLessonRequest = async (activeTopic, forceRefresh = false, onToken = () => {}) => {
    const payload = {
      topicId: activeTopic._id,
      topicName: activeTopic.name,
      course: activeTopic.course || 'General',
      difficulty: activeTopic.difficulty || 3,
      module: activeTopic.module || 'General',
      refresh: forceRefresh
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 50000);

    try {
      const response = await fetch(`${API_BASE_URL}/tutor/explain-stream`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/event-stream') || !response.body) {
        const res = await api.post('/tutor/explain', payload, { timeout: 45000 });
        return res.data;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalLesson = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const lines = evt.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;
          const parsed = JSON.parse(dataLine);
          if (eventName === 'chunk') {
            onToken(parsed.tokenCount || 0);
          } else if (eventName === 'lesson') {
            finalLesson = parsed;
          } else if (eventName === 'error') {
            throw new Error(parsed.message || 'Streaming error');
          }
        }
      }

      if (finalLesson) return finalLesson;
      const fallbackRes = await api.post('/tutor/explain', payload, { timeout: 45000 });
      return fallbackRes.data;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  // Fetch structured explanation on open or topic switch
  const fetchExplanation = async (forceRefresh = false) => {
    if (!topic) return;
    setLoadingExplain(true);
    setStreamTokens(0);
    setErrorExplain('');
    try {
      const data = await streamLessonRequest(topic, forceRefresh, (count) => setStreamTokens(count));
      setLessonData(data);
    } catch (err) {
      console.error('Explanation fetch failed:', err);
      setErrorExplain(err.response?.data?.message || err.message || 'Unable to connect to AI Tutor.');
    } finally {
      setLoadingExplain(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !topic) return;
    let active = true;
    setLoadingExplain(true);
    setStreamTokens(0);
    setErrorExplain('');

    streamLessonRequest(topic, false, (count) => {
      if (active) setStreamTokens(count);
    })
      .then((data) => {
        if (!active) return;
        setLessonData(data);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Explanation fetch failed:', err);
        setErrorExplain(err.response?.data?.message || err.message || 'Unable to connect to AI Tutor.');
      })
      .finally(() => {
        if (active) setLoadingExplain(false);
      });

    setChatHistory([]);
    setQuizAnswer('');
    setGradeResult(null);
    setShowHint(false);

    return () => {
      active = false;
    };
  }, [isOpen, topic?._id]);

  // Copy code helper
  const handleCopyCode = (codeText) => {
    if (!codeText) return;
    navigator.clipboard.writeText(codeText);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // Ask doubt handler
  const handleAskDoubt = async (suggestedText = null) => {
    const textToSend = (suggestedText || doubtInput).trim();
    if (!textToSend || !topic) return;

    const newStudentMessage = { sender: 'student', text: textToSend };
    setChatHistory((prev) => [...prev, newStudentMessage]);
    if (!suggestedText) setDoubtInput('');
    setLoadingDoubt(true);

    try {
      const res = await api.post(
        '/tutor/doubt',
        {
          topicName: topic.name,
          course: topic.course,
          doubt: textToSend,
          question: textToSend
        },
        { timeout: 45000 }
      );

      const tutorResponse = {
        sender: 'tutor',
        text: res.data.answer || res.data.reply || 'I could not synthesize an answer at this time.',
        links: res.data.links || null,
        source: res.data.source || 'Gemini AI'
      };

      setChatHistory((prev) => [...prev, tutorResponse]);
    } catch (err) {
      console.error('Doubt failed:', err);
      const errMsg = err.response?.data?.message || 'Unable to reach AI Tutor. Please verify GEMINI_API_KEY configuration.';
      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'tutor',
          text: errMsg
        }
      ]);
    } finally {
      setLoadingDoubt(false);
    }
  };

  // Grade user's recall answer
  const handleGradeQuiz = async (e) => {
    if (e) e.preventDefault();
    if (!quizAnswer.trim() || !topic) return;

    setGrading(true);
    setGradeResult(null);

    try {
      const res = await api.post(
        '/tutor/grade-quiz',
        {
          topicId: topic._id,
          userAnswer: quizAnswer.trim(),
          studentAnswer: quizAnswer.trim(),
          question: currentQuizQuestion
        },
        { timeout: 45000 }
      );

      setGradeResult(res.data);
      if (res.data.topic && onTopicUpdated) {
        onTopicUpdated(res.data.topic);
      }
    } catch (err) {
      console.error('Grading failed:', err);
      setGradeResult({
        error: 'Failed to evaluate answer. Please try again.'
      });
    } finally {
      setGrading(false);
    }
  };

  if (!isOpen || !topic) return null;

  const currentQuizQuestion = lessonData?.quizQuestion || `Explain the architectural flow and edge cases of ${topic.name}.`;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop: pure blur without pink/grey tint */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-transparent backdrop-blur-md transition-opacity"
      />

      {/* AI Tutor Slide-out Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-xl bg-white/78 backdrop-blur-2xl border-l border-white/55 shadow-[-20px_0_64px_rgba(45,58,71,0.18)] flex flex-col h-full max-h-screen overflow-hidden animate-in slide-in-from-right duration-250 text-[#2D3A47]">
          
          {/* Header */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-white/55 backdrop-blur-md border-b border-white/50 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-[#F7C8D3]/35 border border-[#B46A72]/20 flex items-center justify-center text-[#8B2C35] shadow-xs flex-shrink-0">
                <Brain className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-serif font-bold text-[#2D3A47] leading-tight truncate max-w-[200px] sm:max-w-[280px]">
                    {topic.name}
                  </h3>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#F7C8D3]/30 text-[#8B2C35] border border-[#B46A72]/20 font-semibold flex-shrink-0">
                    AI Tutor
                  </span>
                  {ollamaStatus && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-0.5 rounded-full border font-semibold flex-shrink-0 transition-all ${
                        ollamaStatus.online
                          ? 'bg-emerald-50/80 text-emerald-800 border-emerald-300/80 shadow-2xs'
                          : 'bg-amber-50/80 text-amber-800 border-amber-300/80'
                      }`}
                      title={ollamaStatus.online ? `Connected: ${ollamaStatus.activeModel} at ${ollamaStatus.host}` : 'AI Tutor offline (configure GEMINI_API_KEY)'}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${ollamaStatus.online ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                      <span>{ollamaStatus.online ? `Active (${ollamaStatus.activeModel})` : 'AI Standby'}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#475569] font-medium truncate">
                  {topic.course || 'General'} • {topic.marks} Marks • L{topic.reviewLevel || 0}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-[#475569] hover:text-[#1E293B] p-1.5 rounded-full hover:bg-white/40 transition flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Tabs (Concept | Doubt | Recall) */}
          <div className="flex items-center border-b border-white/35 bg-white/18 backdrop-blur-md px-2 sm:px-4 text-xs font-semibold gap-1 flex-shrink-0 overflow-x-auto">
            <button
              onClick={() => setActiveTab('concept')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'concept'
                  ? 'border-[#8B2C35] text-[#8B2C35] font-bold'
                  : 'border-transparent text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Concept</span>
            </button>

            <button
              onClick={() => setActiveTab('doubt')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'doubt'
                  ? 'border-[#8B2C35] text-[#8B2C35] font-bold'
                  : 'border-transparent text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Doubt / Q&A</span>
              {chatHistory.length > 0 && (
                <span className="px-1.5 py-0.2 bg-[#F7C8D3]/40 text-[#8B2C35] rounded-full text-[10px] font-bold">
                  {chatHistory.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('recall')}
              className={`py-3 px-3 sm:px-4 border-b-2 flex items-center gap-1.5 transition flex-shrink-0 ${
                activeTab === 'recall'
                  ? 'border-[#8B2C35] text-[#8B2C35] font-bold'
                  : 'border-transparent text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Recall Quiz</span>
              <span className="bg-[#A8B58A]/25 text-[#486b36] border border-[#A8B58A]/40 text-[10px] px-1.5 py-0.5 rounded-full font-semibold">
                SM-2
              </span>
            </button>
          </div>

          {/* Drawer Body Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
            
            {/* TAB 1: CONCEPT LESSON */}
            {activeTab === 'concept' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                
                {loadingExplain && (
                  <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                    <Loader2 className="w-8 h-8 text-[#8B2C35] animate-spin" />
                    <div>
                      <p className="text-sm font-serif font-bold text-[#2D3A47]">
                        {streamTokens > 0
                          ? `Streaming live lesson (${streamTokens} tokens)...`
                          : 'Generating structured lesson with AI Tutor...'}
                      </p>
                      <p className="text-xs text-[#475569] font-medium">
                        Synthesizing core intuition, code blueprints & exam gotchas
                      </p>
                    </div>
                  </div>
                )}

                {errorExplain && (
                  <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs flex items-start justify-between gap-3 shadow-sm">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-[#DC2626]" />
                      <div className="space-y-1">
                        <strong className="block font-bold text-[#991B1B] text-sm tracking-tight">AI Tutor Offline</strong>
                        <p className="text-[#7F1D1D] font-medium leading-relaxed">{errorExplain}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => fetchExplanation(false)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#991B1B] hover:text-[#7F1D1D] px-3 py-1.5 rounded-full bg-white border border-[#FCA5A5] hover:bg-red-50 transition shadow-xs flex-shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Retry
                    </button>
                  </div>
                )}

                {lessonData && (
                  <div className="space-y-4">
                    
                    {/* Model Source Badge & Refresh */}
                    <div className="flex items-center justify-between text-[11px] text-[#475569] font-medium">
                      <span className="flex items-center gap-1.5 font-bold text-[#8B2C35]">
                        <Sparkles className="w-3.5 h-3.5" />
                        {lessonData.source || 'AI Tutor'}
                      </span>
                      <button
                        onClick={() => fetchExplanation(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B2C35] hover:text-[#6e1e26] px-2.5 py-1 rounded-full glass-block glass-block-hover border border-white/40 transition shadow-xs"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Regenerate
                      </button>
                    </div>

                    {/* Section 1: Core Concept Card */}
                    <div className="glass-block rounded-3xl p-5 space-y-2 shadow-xs">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#8B2C35] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#8B2C35]" />
                        Core Concept & Mechanism
                      </h4>
                      <p className="text-xs text-[#2D3A47] leading-relaxed whitespace-pre-wrap">
                        {lessonData.concept || lessonData.content}
                      </p>
                    </div>

                    {/* Section 2: Technical Blueprint / Code Syntax Box */}
                    {lessonData.codeExample && (
                      <div className="rounded-3xl border border-[#2D3A47]/15 bg-[#2D3A47] overflow-hidden shadow-sm space-y-0 text-stone-100">
                        <div className="flex items-center justify-between px-4 py-2 bg-[#232d37] border-b border-stone-700/60 text-xs font-mono">
                          <span className="flex items-center gap-1.5 text-[#F7C8D3] font-semibold">
                            <Code2 className="w-3.5 h-3.5 text-[#F7C8D3]" />
                            <span>Implementation Blueprint</span>
                          </span>
                          <button
                            onClick={() => handleCopyCode(lessonData.codeExample)}
                            className="flex items-center gap-1 text-[11px] text-stone-300 hover:text-white transition"
                          >
                            {copiedCode ? <Check className="w-3.5 h-3.5 text-[#A8B58A]" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                          </button>
                        </div>
                        <pre className="p-4 text-xs font-mono text-[#FAF7F2] bg-[#2D3A47] overflow-x-auto leading-relaxed">
                          {lessonData.codeExample}
                        </pre>
                      </div>
                    )}

                    {/* Section 3: Exam Gotchas & Common Traps */}
                    {lessonData.traps && lessonData.traps.length > 0 && (
                      <div className="bg-[#FEF2F2] border border-[#FCA5A5]/60 rounded-3xl p-4 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#991B1B] flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
                          Common Exam Traps & Gotchas
                        </h4>
                        <ul className="space-y-1.5 text-xs text-[#2D3A47]">
                          {lessonData.traps.map((trap, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="font-bold text-[#DC2626]">•</span>
                              <span className="font-medium">{trap}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Section 4: Verified Developer Links */}
                    {lessonData.links && (
                      <div className="p-3.5 rounded-2xl glass-block flex items-center justify-between gap-3 text-xs shadow-xs">
                        <span className="text-[#475569] font-semibold">Verified Documentation:</span>
                        <div className="flex items-center gap-2">
                          {lessonData.links.geeksforgeeks && (
                            <a
                              href={lessonData.links.geeksforgeeks}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/40 text-[#8B2C35] hover:bg-[#F7C8D3]/30 border border-white/60 text-[11px] font-semibold transition"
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
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/40 text-[#2D3A47] hover:bg-white/60 border border-white/60 text-[11px] font-semibold transition"
                            >
                              <span>MDN Docs</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Quick-action into Recall Quiz */}
                    <div className="pt-2">
                      <button
                        onClick={() => setActiveTab('recall')}
                        className="w-full py-2.5 rounded-full pill-btn-secondary text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <span>Test Recall on this Topic</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#8B2C35]" />
                      </button>
                    </div>

                  </div>
                )}

              </div>
            )}

            {/* TAB 2: ASK DOUBT (Q&A) */}
            {activeTab === 'doubt' && (
              <div className="flex flex-col h-full space-y-3 animate-in fade-in duration-200">
                
                {/* Pre-suggested quick doubt chips */}
                <div className="space-y-1.5 flex-shrink-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2D3A47] block">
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
                        className="text-[10px] px-3 py-1 rounded-full glass-block glass-block-hover border border-white/70 hover:border-[#8B2C35] text-[#2D3A47] hover:text-[#8B2C35] transition shadow-xs font-semibold"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chat History Flow */}
                <div className="space-y-3 flex-1 min-h-[160px] overflow-y-auto pr-1">
                  {chatHistory.length === 0 ? (
                    <div className="py-14 text-center text-[#475569] space-y-2">
                      <MessageSquare className="w-8 h-8 mx-auto text-[#8B2C35]/40" />
                      <p className="text-xs font-serif font-bold text-[#2D3A47]">
                        Ask any doubt regarding {topic.name}
                      </p>
                      <p className="text-[11px] text-[#475569] max-w-xs mx-auto">
                        Your AI tutor will explain edge cases, algorithm mechanics, and exam questions.
                      </p>
                    </div>
                  ) : (
                    chatHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`flex flex-col ${msg.sender === 'student' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-3xl p-3.5 text-xs leading-relaxed ${
                            msg.sender === 'student'
                              ? 'bg-[#B46A72] text-[#FFF7E6] rounded-br-none shadow-sm font-medium'
                              : 'glass-block text-[#2D3A47] rounded-bl-none whitespace-pre-wrap'
                          }`}
                        >
                          {msg.text}
                          {msg.links?.geeksforgeeks && (
                            <div className="mt-2 pt-2 border-t border-[#2D3A47]/10">
                              <a
                                href={msg.links.geeksforgeeks}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#8B2C35] hover:underline flex items-center gap-1 font-semibold"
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
                    <div className="flex items-center gap-2 text-xs text-[#8B2C35] p-2 font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>AI Tutor is generating answer...</span>
                    </div>
                  )}
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskDoubt();
                  }}
                  className="flex items-center gap-2 pt-2 border-t border-[#2D3A47]/10 flex-shrink-0"
                >
                  <input
                    type="text"
                    value={doubtInput}
                    onChange={(e) => setDoubtInput(e.target.value)}
                    placeholder={`Ask doubt about ${topic.name}...`}
                    className="flex-1 glass-block border border-white/70 rounded-full px-4 py-2.5 text-xs font-semibold text-[#1E293B] placeholder-[#2D3A47]/75 placeholder:font-medium focus:outline-none focus:border-[#8B2C35] focus:ring-1 focus:ring-[#8B2C35]/25 shadow-xs"
                  />
                  <button
                    type="submit"
                    disabled={!doubtInput.trim() || loadingDoubt}
                    className="p-2.5 rounded-full bg-[#B46A72] hover:bg-[#9e535b] text-[#FFF7E6] disabled:opacity-50 transition shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: RECALL QUIZ & AUTO-GRADE VIA SM-2 */}
            {activeTab === 'recall' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                
                {/* Specific Challenge Question */}
                <div className="glass-block rounded-3xl p-4 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-[#8B2C35] flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      Topic-Specific Active Recall Challenge
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHint(!showHint)}
                      className="text-[#8B2C35] hover:text-[#6e1e26] font-semibold flex items-center gap-1"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      {showHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                  </div>

                  <p className="text-xs font-semibold text-[#2D3A47] leading-relaxed bg-white/40 p-3 rounded-2xl border border-white/60">
                    {currentQuizQuestion}
                  </p>

                  {showHint && (
                    <div className="p-2.5 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5]/60 text-[11px] text-[#991B1B] font-medium">
                      💡 <strong>Hint:</strong> Focus on the underlying runtime mechanism, data structure changes, and boundary condition failures.
                    </div>
                  )}

                  <p className="text-[11px] text-[#475569] font-medium">
                    Type your explanation from memory. The AI Tutor will grade your recall depth and automatically calculate your next SuperMemo SM-2 interval!
                  </p>
                </div>

                {/* Answer Form */}
                <form onSubmit={handleGradeQuiz} className="space-y-3">
                  <textarea
                    rows={4}
                    value={quizAnswer}
                    onChange={(e) => setQuizAnswer(e.target.value)}
                    placeholder="Type your recalled explanation or key points here..."
                    className="w-full glass-block border border-white/70 rounded-2xl p-3.5 text-xs font-medium text-[#1E293B] placeholder-[#2D3A47]/75 placeholder:font-medium focus:outline-none focus:border-[#8B2C35] focus:ring-1 focus:ring-[#8B2C35]/25 leading-relaxed shadow-xs"
                  />

                  <button
                    type="submit"
                    disabled={!quizAnswer.trim() || grading}
                    className="w-full py-2.5 rounded-full pill-btn-primary text-[#FFF7E6] text-xs font-bold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {grading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        Evaluating Active Recall with AI Tutor...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-white" />
                        Submit & Auto-Grade via SM-2
                      </>
                    )}
                  </button>
                </form>

                {/* Grade Results Display */}
                {gradeResult && (
                  <div className="p-4 rounded-3xl glass-block border border-white/45 space-y-3 animate-in fade-in duration-200 shadow-sm">
                    {gradeResult.error ? (
                      <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#DC2626] flex-shrink-0" />
                        <span>{gradeResult.error}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between pb-2 border-b border-[#2D3A47]/10">
                          <span className="text-xs font-serif font-bold text-[#2D3A47]">AI Tutor Evaluation</span>
                          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#A8B58A]/25 text-[#486b36] border border-[#A8B58A]/40 shadow-xs">
                            Quality Score: {gradeResult.grade} / 5
                          </span>
                        </div>

                        {/* Feedback from AI */}
                        <div className="text-xs text-[#2D3A47] leading-relaxed glass-block p-3 rounded-2xl border border-white/60">
                          <strong className="block text-[#8B2C35] text-[10px] font-semibold uppercase tracking-wider mb-1">
                            Constructive Feedback:
                          </strong>
                          {gradeResult.feedback}
                        </div>

                        {/* Ideal Answer Criteria */}
                        {gradeResult.idealAnswer && (
                          <div className="text-xs text-[#2D3A47] leading-relaxed glass-block p-3 rounded-2xl border border-[#B46A72]/30">
                            <strong className="block text-[#8B2C35] text-[10px] font-semibold uppercase tracking-wider mb-1">
                              Model Answer Criteria:
                            </strong>
                            {gradeResult.idealAnswer}
                          </div>
                        )}

                        {/* SM-2 Interval Extension notification */}
                        {gradeResult.sm2Calculations && (
                          <div className="p-2.5 rounded-2xl bg-[#A8B58A]/20 border border-[#A8B58A]/35 text-[11px] text-[#486b36] flex items-center gap-2 shadow-xs">
                            <CheckCircle2 className="w-4 h-4 text-[#486b36] flex-shrink-0" />
                            <span>
                              Next spaced repetition review in <strong className="font-semibold">+{gradeResult.sm2Calculations.intervalDays} days</strong> (Ease Factor: {gradeResult.sm2Calculations.newEaseFactor.toFixed(2)})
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
