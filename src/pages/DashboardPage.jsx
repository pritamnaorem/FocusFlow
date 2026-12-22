import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  Play,
  SkipForward,
  CalendarDays,
  ArrowRight,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import {
  diffDays,
  formatMinutes,
  formatTimeSlot,
  getWeekStart,
  getDateRange,
  formatWeekdayShort,
  formatShortDate,
  getDayOfWeekKey,
} from '../utils/dateUtils.js';

export default function DashboardPage({ onQuickAddTopic }) {
  const {
    state,
    todayKey,
    subjectMap,
    topicMap,
    attentionTopics,
    overdueSessionsCount,
    completeSession,
    markSessionMissed,
    startFocusSession,
    addExtraReview,
    setActiveTab,
    triggerOverdueRearrange,
  } = useStudy();

  const todaySessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.date === todayKey)
        .sort((a, b) => (a.startMinutes ?? 0) - (b.startMinutes ?? 0)),
    [state.sessions, todayKey]
  );

  const todayPlannedMin = todaySessions
    .filter((s) => s.status !== 'missed')
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const todayCompletedMin = todaySessions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + (s.completedMinutes ?? s.durationMinutes), 0);

  const totalTopics = state.topics.length;
  const completedTopics = state.topics.filter((t) => t.status === 'completed').length;
  const completionPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const upcomingExams = useMemo(
    () =>
      state.subjects
        .filter((s) => s.examDate)
        .map((s) => {
          const daysLeft = diffDays(todayKey, s.examDate);
          const subTopics = state.topics.filter((t) => t.subjectId === s.id);
          const done = subTopics.filter((t) => t.status === 'completed').length;
          return {
            ...s,
            daysLeft,
            totalTopics: subTopics.length,
            doneTopics: done,
            pct: subTopics.length ? Math.round((done / subTopics.length) * 100) : 0,
          };
        })
        .sort((a, b) => a.daysLeft - b.daysLeft),
    [state.subjects, state.topics, todayKey]
  );

  const weekDays = useMemo(() => {
    const start = getWeekStart(todayKey);
    return getDateRange(start, 7).map((dateKey) => {
      const daySes = state.sessions.filter((s) => s.date === dateKey && s.status !== 'missed');
      const plannedMin = daySes.reduce((sum, s) => sum + s.durationMinutes, 0);
      const doneMin = daySes
        .filter((s) => s.status === 'completed')
        .reduce((sum, s) => sum + (s.completedMinutes ?? s.durationMinutes), 0);
      const capMin = Math.round((Number(state.availability[getDayOfWeekKey(dateKey)]) || 0) * 60);
      return {
        dateKey,
        label: formatWeekdayShort(dateKey),
        plannedMin,
        doneMin,
        capMin,
        isToday: dateKey === todayKey,
      };
    });
  }, [state.sessions, state.availability, todayKey]);

  const maxWeekMin = Math.max(120, ...weekDays.map((d) => Math.max(d.plannedMin, d.capMin)));
  const weekCompletedMin = weekDays.reduce((sum, d) => sum + d.doneMin, 0);
  const weekPlannedMin = weekDays.reduce((sum, d) => sum + d.plannedMin, 0);

  const nextScheduledToday = todaySessions.find((s) => s.status === 'scheduled');
  const attentionTop = attentionTopics.slice(0, 4);
  const missedCountTotal = state.sessions.filter((s) => s.status === 'missed').length;

  return (
    <>
      {/* Hero Focus Banner */}
      <section className="hero-banner">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.85, marginBottom: 6 }}>
            Welcome back, {state.settings?.studentName || 'Student'}
          </div>
          <h3>
            {nextScheduledToday
              ? `Next up: ${topicMap.get(nextScheduledToday.topicId)?.title || 'Study session'}`
              : todaySessions.length > 0
                ? 'All of today’s scheduled sessions are done!'
                : 'Ready to map out your study week?'}
          </h3>
          <p>
            {nextScheduledToday
              ? `${subjectMap.get(nextScheduledToday.subjectId)?.name || ''} · ${formatMinutes(nextScheduledToday.durationMinutes)} scheduled at ${formatTimeSlot(nextScheduledToday.startMinutes ?? 1020)}. Miss a block? FocusFlow rearranges the rest automatically.`
              : `You have ${totalTopics - completedTopics} active topic${totalTopics - completedTopics === 1 ? '' : 's'} remaining across ${state.subjects.length} subject${state.subjects.length === 1 ? '' : 's'}.`}
          </p>
        </div>

        <div className="hero-actions">
          {nextScheduledToday && (
            <button
              type="button"
              className="btn hero-btn-white"
              onClick={() => startFocusSession(nextScheduledToday.id)}
            >
              <Play size={15} />
              Start Focus Timer
            </button>
          )}
          {nextScheduledToday && (
            <button
              type="button"
              className="btn hero-btn-glass"
              onClick={() => markSessionMissed(nextScheduledToday.id, true)}
              title="Simulate missing this session to watch automatic schedule rearrangement"
            >
              <SkipForward size={15} />
              Missed? Auto-Rearrange
            </button>
          )}
          {!nextScheduledToday && (
            <button type="button" className="btn hero-btn-white" onClick={onQuickAddTopic}>
              <BookOpen size={15} />
              Add Study Topic
            </button>
          )}
        </div>
      </section>

      {/* Overdue Alert Strip (if auto-rearrange disabled) */}
      {overdueSessionsCount > 0 && (
        <div
          className="card"
          style={{
            background: 'var(--rose-soft)',
            borderColor: 'var(--rose-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={18} color="var(--rose)" />
            <span style={{ fontWeight: 600 }}>
              {overdueSessionsCount} past-due session{overdueSessionsCount > 1 ? 's' : ''} detected.
            </span>
          </div>
          <button type="button" className="btn btn-danger-soft btn-sm" onClick={triggerOverdueRearrange}>
            <RefreshCw size={13} />
            Auto-Rearrange Now
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Today’s Study Goal</span>
            <span className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Clock size={17} />
            </span>
          </div>
          <div className="stat-value tabular">
            {formatMinutes(todayCompletedMin)}
            <span style={{ fontSize: 15, color: 'var(--text-muted)', fontWeight: 600 }}>
              {' '}/ {formatMinutes(todayPlannedMin)}
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${todayPlannedMin ? Math.min(100, Math.round((todayCompletedMin / todayPlannedMin) * 100)) : 0}%`,
                background: 'var(--primary)',
              }}
            />
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Topics Completed</span>
            <span className="stat-icon" style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}>
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="stat-value tabular">
            {completedTopics}
            <span style={{ fontSize: 15, color: 'var(--text-muted)', fontWeight: 600 }}>
              {' '}/ {totalTopics}
            </span>
          </div>
          <div className="stat-foot">
            <span className="badge badge-teal">{completionPct}% mastery</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Nearest Exam</span>
            <span className="stat-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <Flame size={17} />
            </span>
          </div>
          <div className="stat-value tabular">
            {upcomingExams[0]
              ? upcomingExams[0].daysLeft <= 0
                ? 'Today'
                : `${upcomingExams[0].daysLeft}d`
              : '—'}
          </div>
          <div className="stat-foot" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {upcomingExams[0]?.name || 'No exams added'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Need Attention</span>
            <span className="stat-icon" style={{ background: 'var(--rose-soft)', color: 'var(--rose)' }}>
              <AlertTriangle size={17} />
            </span>
          </div>
          <div className="stat-value tabular">
            {attentionTopics.filter((a) => a.level !== 'steady').length}
          </div>
          <div className="stat-foot">
            {missedCountTotal} auto-recovered session{missedCountTotal === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {/* Main 2-Column Dashboard Grid */}
      <div className="dashboard-grid">
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Today's Plan */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <CalendarDays size={17} color="var(--primary)" />
                  Today’s Study Blocks
                </h3>
                <p className="card-subtitle">
                  Complete blocks to advance topic progress, or hit &ldquo;Missed&rdquo; to auto-rearrange your schedule.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab('timetable')}>
                Full Timetable <ArrowRight size={14} />
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <CalendarDays size={22} />
                </div>
                <strong style={{ color: 'var(--text-primary)' }}>No sessions scheduled today</strong>
                <span style={{ fontSize: 12.5 }}>Add a topic or check your daily available hours in Settings.</span>
              </div>
            ) : (
              <div className="session-list">
                {todaySessions.map((ses) => {
                  const sub = subjectMap.get(ses.subjectId);
                  const topic = topicMap.get(ses.topicId);
                  const isDone = ses.status === 'completed';
                  const isMissed = ses.status === 'missed';

                  return (
                    <div
                      key={ses.id}
                      className={`session-item ${ses.status} ${ses.rescheduled ? 'rescheduled' : ''}`}
                    >
                      <span
                        className="session-accent"
                        style={{ background: isDone ? 'var(--teal)' : isMissed ? 'var(--rose)' : sub?.color || 'var(--primary)' }}
                      />
                      <div className="session-body">
                        <div className="session-title">{topic?.title || 'Study session'}</div>
                        <div className="session-meta">
                          <span style={{ color: sub?.color, fontWeight: 600 }}>{sub?.name}</span>
                          <span>·</span>
                          <span className="tabular">{formatTimeSlot(ses.startMinutes ?? 1020)}</span>
                          <span>·</span>
                          <span className="tabular">{formatMinutes(ses.durationMinutes)}</span>
                          {ses.rescheduled && (
                            <span className="badge badge-amber">Auto-moved</span>
                          )}
                          {ses.isExtraReview && (
                            <span className="badge badge-primary">Extra review</span>
                          )}
                          {isMissed && ses.rescheduledToDate && (
                            <span className="badge badge-rose">
                              Moved to {formatShortDate(ses.rescheduledToDate)}
                            </span>
                          )}
                        </div>
                      </div>

                      {!isDone && !isMissed && (
                        <div className="session-actions">
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => startFocusSession(ses.id)}
                            title="Start Focus Timer"
                          >
                            <Play size={13} />
                            Focus
                          </button>
                          <button
                            type="button"
                            className="btn btn-teal-soft btn-sm"
                            onClick={() => completeSession(ses.id)}
                            title="Mark completed"
                          >
                            <CheckCircle2 size={13} />
                            Done
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            onClick={() => markSessionMissed(ses.id, true)}
                            title="Mark missed and automatically rearrange remaining schedule"
                          >
                            <SkipForward size={13} />
                            Missed
                          </button>
                        </div>
                      )}
                      {isDone && <span className="badge badge-teal">Completed</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Weekly Distribution Chart */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">This Week’s Study Rhythm</h3>
                <p className="card-subtitle">
                  Completed vs. planned study time across your daily availability limits
                </p>
              </div>
              <span className="badge badge-neutral tabular">
                {formatMinutes(weekCompletedMin)} done / {formatMinutes(weekPlannedMin)} planned
              </span>
            </div>

            <div className="bar-chart">
              {weekDays.map((d) => {
                const plannedPct = Math.round((d.plannedMin / maxWeekMin) * 100);
                const donePct = Math.round((d.doneMin / maxWeekMin) * 100);
                const remainingPct = Math.max(0, plannedPct - donePct);
                return (
                  <div key={d.dateKey} className="bar-col">
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }} className="tabular">
                      {d.plannedMin > 0 ? `${(d.plannedMin / 60).toFixed(1).replace(/\.0$/, '')}h` : '—'}
                    </span>
                    <div className="bar-track" title={`${d.label}: ${formatMinutes(d.doneMin)} done, ${formatMinutes(d.plannedMin)} planned`}>
                      <div className="bar-fill-planned" style={{ height: `${remainingPct}%` }} />
                      <div className="bar-fill-done" style={{ height: `${donePct}%` }} />
                    </div>
                    <span className={`bar-day ${d.isToday ? 'today' : ''}`}>{d.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Attention Radar Preview */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <AlertTriangle size={17} color="var(--rose)" />
                  Topics Needing Attention
                </h3>
                <p className="card-subtitle">Ranked by exam proximity, confidence, and misses</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab('attention')}>
                View all <ArrowRight size={14} />
              </button>
            </div>

            {attentionTop.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                All topics are completed or steady. Nice work!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {attentionTop.map((item) => {
                  const badgeCls =
                    item.level === 'critical'
                      ? 'badge-rose'
                      : item.level === 'watch'
                        ? 'badge-amber'
                        : 'badge-teal';
                  return (
                    <div
                      key={item.topic.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: '11px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{item.topic.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span className="color-dot" style={{ background: item.subject?.color }} />
                            {item.subject?.name}
                          </div>
                        </div>
                        <span className={`badge ${badgeCls} tabular`}>{item.score}/100</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {item.reasons.slice(0, 2).join(' · ')}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => addExtraReview(item.topic.id, 45)}
                        >
                          +45m Review
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Exam Countdowns */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Upcoming Exams</h3>
                <p className="card-subtitle">Completion progress per deadline</p>
              </div>
            </div>

            {upcomingExams.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Add a subject with an exam date to see countdowns.</p>
            ) : (
              <div>
                {upcomingExams.map((exam) => {
                  const urgent = exam.daysLeft <= 6;
                  return (
                    <div key={exam.id} className="exam-row">
                      <div
                        className="countdown-box"
                        style={{
                          background: urgent ? 'var(--rose-soft)' : 'var(--bg-subtle)',
                          color: urgent ? 'var(--rose)' : 'var(--text-primary)',
                        }}
                      >
                        <strong>{exam.daysLeft <= 0 ? '!' : exam.daysLeft}</strong>
                        <span>{exam.daysLeft <= 0 ? 'Due' : 'Days'}</span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {exam.name}
                          </strong>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }} className="tabular">
                            {exam.doneTopics}/{exam.totalTopics}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>
                          {formatShortDate(exam.examDate)} {exam.code ? `· ${exam.code}` : ''}
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${exam.pct}%`, background: exam.color }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
