import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Check,
  SkipForward,
  Play,
  History,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import {
  addDays,
  getWeekStart,
  getDateRange,
  formatShortDate,
  formatWeekdayShort,
  formatMinutes,
  formatTimeSlot,
  getDayOfWeekKey,
} from '../utils/dateUtils.js';

export default function TimetablePage() {
  const {
    state,
    todayKey,
    subjectMap,
    topicMap,
    completeSession,
    markSessionMissed,
    startFocusSession,
    rebuildSchedule,
    setActiveTab,
  } = useStudy();

  const [weekOffset, setWeekOffset] = useState(0);
  const [viewMode, setViewMode] = useState('week'); // 'week' | 'agenda'

  const weekStart = useMemo(
    () => addDays(getWeekStart(todayKey), weekOffset * 7),
    [todayKey, weekOffset]
  );

  const days = useMemo(() => {
    const keys = getDateRange(weekStart, 7);
    return keys.map((dateKey) => {
      const sessions = state.sessions
        .filter((s) => s.date === dateKey)
        .sort((a, b) => (a.startMinutes ?? 0) - (b.startMinutes ?? 0));
      const capMin = Math.round((Number(state.availability[getDayOfWeekKey(dateKey)]) || 0) * 60);
      const usedMin = sessions
        .filter((s) => s.status !== 'missed')
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      return {
        dateKey,
        weekday: formatWeekdayShort(dateKey),
        shortDate: formatShortDate(dateKey),
        sessions,
        capMin,
        usedMin,
        isToday: dateKey === todayKey,
        isPast: dateKey < todayKey,
      };
    });
  }, [weekStart, state.sessions, state.availability, todayKey]);

  const upcomingAgenda = useMemo(() => {
    return state.sessions
      .filter((s) => s.status === 'scheduled' && s.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startMinutes ?? 0) - (b.startMinutes ?? 0));
  }, [state.sessions, todayKey]);

  const overflowCount = state.sessions.filter(
    (s) => s.status === 'scheduled' && s.overflowWarning
  ).length;

  return (
    <>
      {/* Toolbar */}
      <section
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: '14px 18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented">
            <button
              type="button"
              className={viewMode === 'week' ? 'active' : ''}
              onClick={() => setViewMode('week')}
            >
              Week Grid
            </button>
            <button
              type="button"
              className={viewMode === 'agenda' ? 'active' : ''}
              onClick={() => setViewMode('agenda')}
            >
              Agenda List
            </button>
          </div>

          {viewMode === 'week' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setWeekOffset(0)}
              >
                This Week
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Next week"
              >
                <ChevronRight size={16} />
              </button>
              <span style={{ fontSize: 13, fontWeight: 600, marginLeft: 4 }}>
                {formatShortDate(days[0].dateKey)} – {formatShortDate(days[6].dateKey)}
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {overflowCount > 0 && (
            <button
              type="button"
              className="badge badge-rose"
              onClick={() => setActiveTab('settings')}
              style={{ padding: '6px 10px', cursor: 'pointer' }}
            >
              <AlertTriangle size={12} />
              {overflowCount} session{overflowCount > 1 ? 's' : ''} past deadline — adjust hours
            </button>
          )}
          <button type="button" className="btn btn-soft btn-sm" onClick={() => rebuildSchedule(state)}>
            <RefreshCw size={14} />
            Auto-Distribute Again
          </button>
        </div>
      </section>

      {viewMode === 'week' ? (
        <section className="week-grid">
          {days.map((day) => {
            const loadPct = day.capMin > 0 ? Math.min(100, Math.round((day.usedMin / day.capMin) * 100)) : 0;
            const examToday = state.subjects.filter((s) => s.examDate === day.dateKey);
            return (
              <div
                key={day.dateKey}
                className={`day-column ${day.isToday ? 'today' : ''} ${day.isPast ? 'past' : ''}`}
              >
                <div className="day-col-header">
                  <div className="day-col-title">
                    <strong>
                      {day.weekday} {day.isToday && <span style={{ color: 'var(--primary)' }}>· Today</span>}
                    </strong>
                    <span>{day.shortDate}</span>
                  </div>
                  <span
                    className={`badge ${day.usedMin > day.capMin ? 'badge-rose' : 'badge-neutral'} tabular`}
                  >
                    {formatMinutes(day.usedMin)}/{formatMinutes(day.capMin)}
                  </span>
                </div>

                <div className="progress-track" style={{ height: 4 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${loadPct}%`,
                      background: day.usedMin > day.capMin ? 'var(--rose)' : 'var(--primary)',
                    }}
                  />
                </div>

                {examToday.map((ex) => (
                  <div
                    key={ex.id}
                    style={{
                      background: 'var(--rose-soft)',
                      border: '1px solid var(--rose-border)',
                      color: 'var(--rose)',
                      borderRadius: 9,
                      padding: '6px 8px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <AlertTriangle size={12} />
                    EXAM: {ex.name}
                  </div>
                ))}

                {day.sessions.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '18px 4px', textAlign: 'center' }}>
                    {day.capMin === 0 ? 'Rest day' : 'Open buffer day'}
                  </div>
                ) : (
                  day.sessions.map((ses) => {
                    const sub = subjectMap.get(ses.subjectId);
                    const topic = topicMap.get(ses.topicId);
                    const isDone = ses.status === 'completed';
                    const isMissed = ses.status === 'missed';

                    return (
                      <div
                        key={ses.id}
                        className={`day-block ${ses.status}`}
                        style={{
                          borderLeftColor: isDone ? 'var(--teal)' : isMissed ? 'var(--rose)' : sub?.color || 'var(--primary)',
                        }}
                      >
                        <div className="day-block-meta">
                          <span style={{ color: sub?.color, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 105 }}>
                            {sub?.name}
                          </span>
                          <span className="tabular">{formatMinutes(ses.durationMinutes)}</span>
                        </div>
                        <div className="day-block-title">{topic?.title || 'Study topic'}</div>
                        <div className="day-block-meta">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} />
                            {formatTimeSlot(ses.startMinutes ?? 1020)}
                          </span>
                          {ses.rescheduled && <span style={{ color: 'var(--amber)', fontWeight: 700 }}>Moved</span>}
                          {ses.overflowWarning && <span style={{ color: 'var(--rose)', fontWeight: 700 }}>Tight</span>}
                          {isMissed && ses.rescheduledToDate && (
                            <span style={{ color: 'var(--rose)', fontWeight: 700 }}>→ {formatShortDate(ses.rescheduledToDate)}</span>
                          )}
                        </div>

                        {!isDone && !isMissed && (
                          <div className="day-block-actions">
                            <button
                              type="button"
                              className="mini-action-btn play"
                              onClick={() => startFocusSession(ses.id)}
                              title="Focus timer"
                            >
                              <Play size={11} />
                            </button>
                            <button
                              type="button"
                              className="mini-action-btn done"
                              onClick={() => completeSession(ses.id)}
                              title="Mark complete"
                            >
                              <Check size={11} />
                              Done
                            </button>
                            <button
                              type="button"
                              className="mini-action-btn miss"
                              onClick={() => markSessionMissed(ses.id, true)}
                              title="Mark missed — auto-rearrange remaining schedule"
                            >
                              <SkipForward size={11} />
                              Miss
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </section>
      ) : (
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Upcoming Scheduled Sessions ({upcomingAgenda.length})</h3>
              <p className="card-subtitle">Click &ldquo;Missed&rdquo; on any block to automatically shift the remaining timetable.</p>
            </div>
          </div>

          <div className="session-list">
            {upcomingAgenda.length === 0 ? (
              <div className="empty-state">
                <strong style={{ color: 'var(--text-primary)' }}>All caught up!</strong>
                <span style={{ fontSize: 12.5 }}>Add more topics to auto-generate sessions.</span>
              </div>
            ) : (
              upcomingAgenda.map((ses) => {
                const sub = subjectMap.get(ses.subjectId);
                const topic = topicMap.get(ses.topicId);
                return (
                  <div key={ses.id} className={`session-item ${ses.rescheduled ? 'rescheduled' : ''}`}>
                    <span className="session-accent" style={{ background: sub?.color || 'var(--primary)' }} />
                    <div className="session-body">
                      <div className="session-title">{topic?.title}</div>
                      <div className="session-meta">
                        <span style={{ color: sub?.color, fontWeight: 600 }}>{sub?.name}</span>
                        <span>·</span>
                        <span>{formatWeekdayShort(ses.date)}, {formatShortDate(ses.date)}</span>
                        <span>·</span>
                        <span className="tabular">{formatTimeSlot(ses.startMinutes ?? 1020)}</span>
                        <span>·</span>
                        <span className="tabular">{formatMinutes(ses.durationMinutes)}</span>
                        {ses.rescheduled && <span className="badge badge-amber">Auto-moved</span>}
                        {ses.overflowWarning && <span className="badge badge-rose">Past exam date</span>}
                      </div>
                    </div>
                    <div className="session-actions">
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => startFocusSession(ses.id)}>
                        <Play size={13} /> Focus
                      </button>
                      <button type="button" className="btn btn-teal-soft btn-sm" onClick={() => completeSession(ses.id)}>
                        <Check size={13} /> Done
                      </button>
                      <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => markSessionMissed(ses.id, true)}>
                        <SkipForward size={13} /> Missed
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Auto-Rearrangement History Log */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <History size={17} color="var(--primary)" />
              Auto-Rearrangement Log
            </h3>
            <p className="card-subtitle">Every time a session is missed, FocusFlow logs how the rest of your timetable adapted.</p>
          </div>
        </div>

        {!state.rearrangementHistory?.length ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            No missed sessions yet — mark any session as &ldquo;Missed&rdquo; above to see automatic rescheduling in action.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {state.rearrangementHistory.slice(0, 6).map((log) => (
              <div
                key={log.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 13px',
                  borderRadius: 11,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span className="color-dot" style={{ background: log.missedSubjectColor || 'var(--primary)' }} />
                  <span style={{ fontSize: 13 }}>
                    <strong>{log.missedTopicTitle}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      moved from {formatShortDate(log.fromDate)} →{' '}
                      {log.toDate ? formatShortDate(log.toDate) : 'upcoming slot'}
                    </span>
                  </span>
                </div>
                <span className="badge badge-neutral">
                  {log.totalShiftedCount || 0} downstream adjusted
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
