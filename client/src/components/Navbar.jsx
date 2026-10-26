import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Sparkles, LogOut, FileUp, Plus, Brain } from 'lucide-react';

export default function Navbar({ onOpenUpload, onOpenAddTopic }) {
  const { user, logout } = useAuth();

  return (
    <header className="bg-[#111827]/80 backdrop-blur-md border-b border-slate-800/80 border-t border-white/5 sticky top-0 z-40 px-4 sm:px-8 py-3.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Brand & Logo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-indigo-600 to-purple-600 flex items-center justify-center text-xl font-extrabold text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            Ω
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white leading-tight">Study Matrix</h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                <Brain className="w-3 h-3 text-indigo-400" />
                SM-2 & Local AI
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">Spaced Repetition Priority Planner</p>
          </div>
        </div>

        {/* Action Controls & User Account */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          
          {/* Add Custom Topic Button */}
          <button
            onClick={onOpenAddTopic}
            className="hidden sm:inline-flex items-center gap-1.5 bg-slate-800/90 hover:bg-slate-750 text-slate-200 border border-slate-700/60 rounded-xl px-3 py-2 text-xs font-semibold shadow-sm hover:border-slate-600 transition"
          >
            <Plus className="w-4 h-4 text-indigo-400" />
            Add Topic
          </button>

          {/* Import Handout PDF Button */}
          <button
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl px-3.5 py-2 text-xs font-semibold shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/35 transition"
          >
            <FileUp className="w-4 h-4" />
            <span className="hidden md:inline">Import CHO</span> Handout
          </button>

          {/* Student Email / Badge */}
          {user && (
            <div className="hidden lg:flex flex-col text-right pl-2 border-l border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Student</span>
              <span className="text-xs font-semibold text-slate-200 truncate max-w-[150px]">
                {user.name || user.email}
              </span>
            </div>
          )}

          {/* Logout Button */}
          <button
            onClick={logout}
            title="Log Out"
            className="inline-flex items-center gap-1.5 bg-slate-900/80 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-900/40 rounded-xl px-3 py-2 text-xs font-medium transition duration-200"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>

      </div>
    </header>
  );
}
