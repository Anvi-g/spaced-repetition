import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, CloudRain } from 'lucide-react';
import { playFocusChime, toggleRainSound } from '../utils/audioStudySynth';

export default function FocusPomodoroBar() {
  const [mode, setMode] = useState('pomodoro'); // 'pomodoro' | 'shortBreak' | 'longBreak'
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [rainPlaying, setRainPlaying] = useState(false);
  const timerRef = useRef(null);

  const modeDurations = {
    pomodoro: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60
  };

  const setTimerMode = (newMode) => {
    setMode(newMode);
    setIsRunning(false);
    clearInterval(timerRef.current);
    setSecondsLeft(modeDurations[newMode]);
  };

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            playFocusChime();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRunning]);

  const toggleRain = () => {
    const next = !rainPlaying;
    setRainPlaying(next);
    toggleRainSound(next, 0.15);
  };

  const resetTimer = () => {
    setIsRunning(false);
    clearInterval(timerRef.current);
    setSecondsLeft(modeDurations[mode]);
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="glass-panel rounded-full px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 sm:gap-6 shadow-md border border-white/65">
      
      {/* Time & Controls */}
      <div className="flex items-center gap-3">
        <span className="font-bold text-xl sm:text-2xl text-[#2D3A47] tracking-tight font-mono">
          {formattedTime}
        </span>

        <button
          type="button"
          onClick={() => setIsRunning(!isRunning)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 shadow-xs ${
            isRunning
              ? 'bg-[#9e535b] hover:bg-[#85444b] text-white'
              : 'pill-btn-primary text-[#FFF7E6]'
          }`}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isRunning ? 'Pause' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={resetTimer}
          title="Reset Timer"
          className="text-[#384A5A] hover:text-[#2D3A47] p-1.5 rounded-full hover:bg-white/50 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode Pills with Warm Library Active Colors */}
      <div className="hidden md:flex items-center gap-1 glass-block p-1 rounded-full border border-white/60 text-xs shadow-xs">
        {[
          { id: 'pomodoro', label: 'Pomodoro (25m)', activeBg: 'bg-[#B46A72]' },
          { id: 'shortBreak', label: 'Short Break (5m)', activeBg: 'bg-[#A8B58A]' },
          { id: 'longBreak', label: 'Long Break (15m)', activeBg: 'bg-[#2D3A47]' }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTimerMode(item.id)}
            className={`px-3.5 py-1 rounded-full transition ${
              mode === item.id
                ? `${item.activeBg} text-white shadow-xs font-bold`
                : 'text-[#384A5A] hover:text-[#2D3A47] font-semibold'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Ambient Study Rain Soundscape Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleRain}
          title={rainPlaying ? 'Mute Rain Ambience' : 'Play Soothing Rain Ambience'}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
            rainPlaying
              ? 'bg-[#A8B58A]/35 text-[#375825] border border-[#A8B58A]/50 shadow-xs'
              : 'glass-block-hover bg-white/50 text-[#384A5A] hover:text-[#2D3A47] border border-white/60 shadow-xs'
          }`}
        >
          <CloudRain className="w-3.5 h-3.5 text-[#375825]" />
          <span className="hidden sm:inline">{rainPlaying ? 'Rain Sound On' : 'Rain Ambience'}</span>
        </button>
      </div>

    </div>
  );
}
