import React from 'react';
import { Menu, Plus, RefreshCw, Moon, Sun, Sparkles } from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { formatFullDate } from '../utils/dateUtils.js';
import { hasGeminiKey } from '../services/geminiService.js';

const PAGE_META = {
  dashboard: { title: 'Study Dashboard', sub: 'Your daily plan, exam countdowns, and focus momentum' },
  timetable: { title: 'Smart Timetable', sub: 'Auto-distributed study blocks that rearrange when life happens' },
  subjects: { title: 'Subjects & Topics', sub: 'Organize exams, difficulty ratings, and progress tracking' },
  attention: { title: 'Attention Radar', sub: 'High-risk topics prioritized by urgency, confidence, and missed sessions' },
  timer: { title: 'Focus Timer', sub: 'Run calm Pomodoro sprints tied directly to your study sessions' },
  settings: { title: 'Settings & Cloud Sync', sub: 'Daily study hours, Firebase Auth/Firestore, and optional Gemini AI' },
};

export default function Topbar({ onOpenMobile, onQuickAddTopic, onQuickAddSubject }) {
  const { activeTab, todayKey, state, updateSettings, rebuildSchedule, setActiveTab } = useStudy();
  const meta = PAGE_META[activeTab] || PAGE_META.dashboard;
  const isDark = state.settings?.theme === 'dark';
  const aiReady = hasGeminiKey();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobile}
          aria-label="Open menu"
        >
          <Menu size={19} />
        </button>
        <div className="topbar-title">
          <h2>{meta.title}</h2>
          <p>{activeTab === 'dashboard' ? formatFullDate(todayKey) : meta.sub}</p>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className={`badge ${aiReady ? 'badge-primary' : 'badge-neutral'}`}
          onClick={() => setActiveTab('settings')}
          style={{ padding: '6px 11px', cursor: 'pointer', border: '1px solid var(--border)' }}
          title="Configure optional Gemini API key"
        >
          <Sparkles size={12} />
          {aiReady ? 'Gemini AI Active' : 'Add Gemini Key'}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-icon"
          onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' }, false)}
          aria-label="Toggle theme"
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => rebuildSchedule(state)}
          title="Recalculate upcoming sessions from your remaining hours"
        >
          <RefreshCw size={14} />
          <span className="hide-xs">Rebalance</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onQuickAddSubject}
        >
          <Plus size={14} />
          Subject
        </button>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onQuickAddTopic}
        >
          <Plus size={14} />
          Add Topic
        </button>
      </div>
    </header>
  );
}
