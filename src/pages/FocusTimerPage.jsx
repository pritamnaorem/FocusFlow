import React, { useMemo } from 'react';
import { Play, Pause, RotateCcw, CheckCircle2, SkipForward, Coffee, Brain } from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { formatMinutes, formatShortDate, formatTimeSlot } from '../utils/dateUtils.js';

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function FocusTimerPage() {
  const {
    state,
    todayKey,
    subjectMap,
    topicMap,
    activeTimerSessionId,
    setActiveTimerSessionId,
    timerMode,
    setTimerMode,
    timerDurationSec,
    setTimerDurationSec,
    timerRemainingSec,
    setTimerRemainingSec,
    timerRunning,
    setTimerRunning,
    completeSession,
    markSessionMissed,
  } = useStudy();

  const upcomingSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.status === 'scheduled' && s.date >= todayKey)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.startMinutes ?? 0) - (b.startMinutes ?? 0))
        .slice(0, 8),
    [state.sessions, todayKey]
  );

  const activeSession = activeTimerSessionId
    ? state.sessions.find((s) => s.id === activeTimerSessionId)
    : upcomingSessions[0] || null;
  const activeSubject = activeSession ? subjectMap.get(activeSession.subjectId) : null;
  const activeTopic = activeSession ? topicMap.get(activeSession.topicId) : null;

  const progress = timerDurationSec > 0 ? (timerDurationSec - timerRemainingSec) / timerDurationSec : 0;
  const radius = 108;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  const switchPreset = (mode, minutes) => {
    setTimerRunning(false);
    setTimerMode(mode);
    setTimerDurationSec(minutes * 60);
    setTimerRemainingSec(minutes * 60);
  };

  const handleCompleteSession = () => {
    if (!activeSession || activeSession.status !== 'scheduled') return;
    const elapsedMin = Math.max(15, Math.round((timerDurationSec - timerRemainingSec) / 60));
    setTimerRunning(false);
    completeSession(activeSession.id, Math.max(elapsedMin, activeSession.durationMinutes));
    setActiveTimerSessionId(null);
    switchPreset('break', state.settings?.pomodoroBreak || 5);
  };

  return (
    <div className="timer-layout">
      <section className="card timer-stage">
        <div className="segmented">
          <button
            type="button"
            className={timerMode === 'work' && timerDurationSec === 25 * 60 ? 'active' : ''}
            onClick={() => switchPreset('work', 25)}
          >
            <Brain size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
            25m Sprint
          </button>
          <button
            type="button"
            className={timerMode === 'work' && timerDurationSec === 50 * 60 ? 'active' : ''}
            onClick={() => switchPreset('work', 50)}
          >
            50m Deep Work
          </button>
          <button
            type="button"
            className={timerMode === 'break' ? 'active' : ''}
            onClick={() => switchPreset('break', state.settings?.pomodoroBreak || 5)}
          >
            <Coffee size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
            5m Break
          </button>
        </div>

        <div className="timer-circle">
          <svg viewBox="0 0 248 248">
            <circle
              cx="124"
              cy="124"
              r={radius}
              fill="none"
              stroke="var(--bg-subtle)"
              strokeWidth="12"
            />
            <circle
              cx="124"
              cy="124"
              r={radius}
              fill="none"
              stroke={timerMode === 'break' ? 'var(--teal)' : activeSubject?.color || 'var(--primary)'}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.5s linear' }}
            />
          </svg>
          <div className="timer-display">
            <span className="timer-time">{formatClock(timerRemainingSec)}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {timerMode === 'break' ? 'Recharge Break' : 'Focus Mode'}
            </span>
          </div>
        </div>

        {activeSession ? (
          <div style={{ maxWidth: 420 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: activeSubject?.color || 'var(--primary)', marginBottom: 4 }}>
              {activeSubject?.name}
            </div>
            <h3 style={{ fontSize: 18 }}>{activeTopic?.title || 'Study Session'}</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
              {formatShortDate(activeSession.date)} · {formatTimeSlot(activeSession.startMinutes ?? 1020)} · {formatMinutes(activeSession.durationMinutes)} planned
            </p>
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>No upcoming sessions queued. Add a topic to link your timer.</p>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minWidth: 140 }}
            onClick={() => setTimerRunning((r) => !r)}
          >
            {timerRunning ? <Pause size={16} /> : <Play size={16} />}
            {timerRunning ? 'Pause' : timerRemainingSec === 0 ? 'Restart' : 'Start Focus'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setTimerRunning(false);
              setTimerRemainingSec(timerDurationSec);
            }}
          >
            <RotateCcw size={15} />
            Reset
          </button>

          {activeSession && activeSession.status === 'scheduled' && (
            <>
              <button type="button" className="btn btn-teal-soft" onClick={handleCompleteSession}>
                <CheckCircle2 size={15} />
                Finish Session
              </button>
              <button
                type="button"
                className="btn btn-danger-soft"
                onClick={() => {
                  setTimerRunning(false);
                  markSessionMissed(activeSession.id, true);
                  setActiveTimerSessionId(null);
                }}
              >
                <SkipForward size={15} />
                Skip & Rearrange
              </button>
            </>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Up Next Queue</h3>
            <p className="card-subtitle">Select any block to attach to your focus timer</p>
          </div>
        </div>

        <div className="session-list">
          {upcomingSessions.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No upcoming blocks scheduled.</p>
          ) : (
            upcomingSessions.map((ses) => {
              const sub = subjectMap.get(ses.subjectId);
              const topic = topicMap.get(ses.topicId);
              const selected = activeSession?.id === ses.id;
              return (
                <button
                  key={ses.id}
                  type="button"
                  className="session-item"
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    borderColor: selected ? 'var(--primary)' : undefined,
                    background: selected ? 'var(--primary-soft)' : undefined,
                  }}
                  onClick={() => {
                    setActiveTimerSessionId(ses.id);
                    switchPreset('work', Math.min(90, Math.max(15, ses.durationMinutes)));
                  }}
                >
                  <span className="session-accent" style={{ background: sub?.color || 'var(--primary)' }} />
                  <div className="session-body">
                    <div className="session-title">{topic?.title}</div>
                    <div className="session-meta">
                      <span style={{ color: sub?.color, fontWeight: 600 }}>{sub?.name}</span>
                      <span>·</span>
                      <span>{formatShortDate(ses.date)}</span>
                      <span>·</span>
                      <span className="tabular">{formatMinutes(ses.durationMinutes)}</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
