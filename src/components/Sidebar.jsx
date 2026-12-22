import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  AlertTriangle,
  Timer,
  Settings,
  Sparkles,
  Cloud,
  HardDrive,
  Play,
  Pause,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const {
    activeTab,
    setActiveTab,
    attentionTopics,
    state,
    firebaseUser,
    syncStatus,
    timerRunning,
    timerRemainingSec,
    activeTimerSessionId,
  } = useStudy();

  const criticalCount = attentionTopics.filter((a) => a.level === 'critical').length;
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'timetable', label: 'Smart Timetable', icon: CalendarDays },
    {
      id: 'subjects',
      label: 'Subjects & Topics',
      icon: BookOpen,
      badge: state.subjects.length || null,
      badgeNeutral: true,
    },
    {
      id: 'attention',
      label: 'Attention Radar',
      icon: AlertTriangle,
      badge: criticalCount || null,
    },
    { id: 'timer', label: 'Focus Timer', icon: Timer },
    { id: 'settings', label: 'Settings & Sync', icon: Settings },
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    onCloseMobile?.();
  };

  return (
    <>
      <div
        className={`mobile-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Sparkles size={19} strokeWidth={2.4} />
          </div>
          <div className="brand-text">
            <h1>FocusFlow</h1>
            <span>Smart Study Planner</span>
          </div>
        </div>

        <nav className="nav-group" aria-label="Primary navigation">
          <div className="nav-label">Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleSelect(item.id)}
              >
                <Icon size={18} strokeWidth={isActive ? 2.3 : 1.9} />
                <span>{item.label}</span>
                {item.badge ? (
                  <span className={`nav-badge ${item.badgeNeutral ? 'neutral' : ''}`}>
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {(timerRunning || activeTimerSessionId) && (
            <button
              type="button"
              className="mini-timer-card"
              onClick={() => handleSelect('timer')}
            >
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {timerRunning ? 'Focus active' : 'Timer paused'}
                </div>
                <strong>{formatClock(timerRemainingSec)}</strong>
              </div>
              {timerRunning ? (
                <Pause size={16} color="var(--primary)" />
              ) : (
                <Play size={16} color="var(--primary)" />
              )}
            </button>
          )}

          <button
            type="button"
            className="sync-pill"
            onClick={() => handleSelect('settings')}
            title="Manage Firebase Cloud Sync"
          >
            <span className={`sync-dot ${firebaseUser ? 'online' : ''}`} />
            {firebaseUser ? (
              <>
                <Cloud size={14} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {syncStatus === 'syncing' ? 'Syncing cloud...' : 'Firebase synced'}
                </span>
              </>
            ) : (
              <>
                <HardDrive size={14} />
                <span>Local mode · Connect Cloud</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
