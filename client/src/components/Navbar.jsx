import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, FileUp, Plus, Brain, ShieldAlert } from 'lucide-react';

export default function Navbar({ onOpenUpload, onOpenAddTopic, onOpenAdmin }) {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <header className="bg-white/75 backdrop-blur-3xl border-b border-white/80 sticky top-0 z-40 px-4 sm:px-8 py-3.5 shadow-[0_4px_24px_rgba(45,58,71,0.08)] transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#B46A72] to-[#9e535b] flex items-center justify-center text-xl font-bold text-[#FFF7E6] shadow-md shadow-[#B46A72]/25 ring-2 ring-white flex-shrink-0">
            Ω
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-editorial text-xl font-bold tracking-tight text-[#2D3A47] leading-tight whitespace-nowrap">
                Study Matrix
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F7C8D3]/40 text-[#8B2C35] border border-[#B46A72]/25 shadow-2xs whitespace-nowrap">
                <Brain className="w-3 h-3 text-[#8B2C35]" />
                SM-2 Repetition
              </span>
            </div>
            <p className="text-xs text-[#384A5A] font-semibold truncate">Cognitive Spaced Repetition & University Syllabus Matrix</p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          
          {/* Admin Console Pill Button (Visible only to Admins) */}
          {isAdmin && (
            <button
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-[#B46A72] bg-[#B46A72]/15 hover:bg-[#B46A72]/25 border border-[#B46A72]/30 transition shadow-2xs whitespace-nowrap"
              title="Open Restricted Admin Console"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#B46A72] flex-shrink-0" />
              <span className="hidden sm:inline">Admin Console</span>
            </button>
          )}

          {/* Add Custom Topic Pill Button */}
          <button
            onClick={onOpenAddTopic}
            aria-label="Add Topic"
            title="Add Topic"
            className="inline-flex items-center gap-1.5 pill-btn-secondary px-2.5 sm:px-4 py-2 text-xs font-semibold text-[#2D3A47] hover:text-[#8B2C35] transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#8B2C35] flex-shrink-0" />
            <span className="hidden sm:inline">Add Topic</span>
          </button>

          {/* Import Handout Pill Button (Rosewood) */}
          <button
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 pill-btn-primary px-3.5 sm:px-4 py-2 text-xs font-semibold transition shadow-md shadow-[#B46A72]/20 whitespace-nowrap"
          >
            <FileUp className="w-4 h-4 text-[#FFF7E6] flex-shrink-0" />
            <span className="hidden md:inline">Import CHO</span>
            <span>Handout</span>
          </button>

          {/* Account Profile Badge */}
          {user && (
            <div className="hidden lg:flex flex-col text-right pl-2 border-l border-[#2D3A47]/15">
              <span className={`text-[10px] uppercase font-extrabold tracking-wider whitespace-nowrap ${isAdmin ? 'text-[#8B2C35]' : 'text-[#384A5A]'}`}>
                {isAdmin ? 'Administrator' : 'Student'}
              </span>
              <span className="text-xs font-bold text-[#2D3A47] truncate max-w-[140px]">
                {user.name || user.email}
              </span>
            </div>
          )}

          {/* Logout Pill Button */}
          <button
            onClick={logout}
            title="Log Out"
            className="inline-flex items-center gap-1.5 pill-btn-secondary px-3.5 py-2 text-xs font-semibold text-[#384A5A] hover:text-[#8B2C35] transition whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>

      </div>
    </header>
  );
}
