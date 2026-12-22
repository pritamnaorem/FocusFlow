import React, { useState, useMemo } from 'react';
import {
  Plus,
  Check,
  Pencil,
  Trash2,
  Sparkles,
  Calendar,
  Play,
  BookOpen,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { diffDays, formatShortDate, formatHours } from '../utils/dateUtils.js';
import { getTopicCompletedMinutes } from '../utils/scheduler.js';

function RatingDots({ value, tone = 'primary' }) {
  return (
    <span className="rating-dots" title={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`rating-dot ${n <= value ? `filled-${tone}` : ''}`} />
      ))}
    </span>
  );
}

export default function SubjectsPage({
  onAddSubject,
  onEditSubject,
  onAddTopic,
  onEditTopic,
  onOpenAiBreakdown,
}) {
  const {
    state,
    todayKey,
    subjectMap,
    deleteSubject,
    toggleTopicComplete,
    deleteTopic,
    startTopicFocus,
  } = useStudy();

  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'completed' | 'weak'

  const filteredTopics = useMemo(() => {
    return state.topics
      .filter((t) => selectedSubjectFilter === 'all' || t.subjectId === selectedSubjectFilter)
      .filter((t) => {
        if (statusFilter === 'active') return t.status !== 'completed';
        if (statusFilter === 'completed') return t.status === 'completed';
        if (statusFilter === 'weak') return t.status !== 'completed' && (t.confidence <= 2 || t.missedCount > 0);
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (a.status !== 'completed' && b.status === 'completed') return -1;
        return (a.confidence || 3) - (b.confidence || 3);
      });
  }, [state.topics, selectedSubjectFilter, statusFilter]);

  return (
    <>
      {/* Subject Cards */}
      <section className="subjects-grid">
        {state.subjects.map((sub) => {
          const subTopics = state.topics.filter((t) => t.subjectId === sub.id);
          const done = subTopics.filter((t) => t.status === 'completed').length;
          const pct = subTopics.length ? Math.round((done / subTopics.length) * 100) : 0;
          const daysLeft = sub.examDate ? diffDays(todayKey, sub.examDate) : null;
          const totalEstMin = subTopics.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0) * 60, 0);
          const isSelected = selectedSubjectFilter === sub.id;

          return (
            <div
              key={sub.id}
              className="subject-card"
              style={{
                borderColor: isSelected ? sub.color : undefined,
                boxShadow: isSelected ? `0 0 0 2px ${sub.color}25` : undefined,
              }}
            >
              <div className="subject-card-bar" style={{ background: sub.color }} />
              <div className="subject-card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700 }}>{sub.name}</h3>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      {sub.code && <span>{sub.code}</span>}
                      {sub.examDate && (
                        <>
                          <span>·</span>
                          <Calendar size={12} />
                          <span>{formatShortDate(sub.examDate)}</span>
                        </>
                      )}
                    </div>
                  </div>
                  {daysLeft !== null && (
                    <span className={`badge ${daysLeft <= 6 ? 'badge-rose' : daysLeft <= 12 ? 'badge-amber' : 'badge-neutral'} tabular`}>
                      {daysLeft <= 0 ? 'Exam Today' : `${daysLeft}d left`}
                    </span>
                  )}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {done}/{subTopics.length} topics done
                    </span>
                    <span style={{ color: 'var(--text-muted)' }} className="tabular">
                      {formatHours(totalEstMin)} total · {pct}%
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: sub.color }} />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onAddTopic(sub.id)}
                  >
                    <Plus size={13} /> Topic
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenAiBreakdown(sub)}
                    title="Generate topics with Gemini AI or smart breakdown"
                  >
                    <Sparkles size={13} color="var(--primary)" /> Breakdown
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedSubjectFilter(isSelected ? 'all' : sub.id)}
                  >
                    {isSelected ? 'Show all' : 'Filter'}
                  </button>
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => onEditSubject(sub)}
                      aria-label="Edit subject"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => {
                        if (window.confirm(`Delete "${sub.name}" and all its topics?`)) {
                          deleteSubject(sub.id);
                        }
                      }}
                      aria-label="Delete subject"
                    >
                      <Trash2 size={14} color="var(--rose)" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Add Subject Dashed Card */}
        <button
          type="button"
          onClick={onAddSubject}
          style={{
            border: '1.5px dashed var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            background: 'transparent',
            minHeight: 170,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            color: 'var(--text-secondary)',
            fontWeight: 600,
          }}
        >
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'var(--primary-soft)',
              color: 'var(--primary)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Plus size={20} />
          </span>
          Add New Subject & Exam Date
        </button>
      </section>

      {/* Topics List */}
      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <h3 className="card-title">
              <BookOpen size={17} color="var(--primary)" />
              All Topics ({filteredTopics.length})
            </h3>
            <p className="card-subtitle">Check off completed topics — FocusFlow updates your timetable automatically.</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 'auto', padding: '6px 10px', fontSize: 12.5 }}
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
            >
              <option value="all">All Subjects</option>
              {state.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>

            <div className="segmented">
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'weak', label: 'Needs Focus' },
                { id: 'completed', label: 'Done' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={statusFilter === tab.id ? 'active' : ''}
                  onClick={() => setStatusFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTopics.length === 0 ? (
          <div className="empty-state">
            <strong style={{ color: 'var(--text-primary)' }}>No topics match this filter</strong>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onAddTopic(selectedSubjectFilter !== 'all' ? selectedSubjectFilter : undefined)}>
              <Plus size={14} /> Add Topic
            </button>
          </div>
        ) : (
          <div>
            {filteredTopics.map((topic) => {
              const sub = subjectMap.get(topic.subjectId);
              const isDone = topic.status === 'completed';
              const doneMin = getTopicCompletedMinutes(topic.id, state.sessions);
              const estMin = Math.max(30, Number(topic.estimatedHours) * 60);
              const pct = isDone ? 100 : Math.min(100, Math.round((doneMin / estMin) * 100));

              return (
                <div key={topic.id} className="topic-row" style={{ flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 230 }}>
                    <button
                      type="button"
                      className={`topic-check ${isDone ? 'checked' : ''}`}
                      onClick={() => toggleTopicComplete(topic.id)}
                      aria-label={isDone ? 'Mark incomplete' : 'Mark complete'}
                    >
                      {isDone && <Check size={13} strokeWidth={3} />}
                    </button>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13.5,
                          textDecoration: isDone ? 'line-through' : 'none',
                          color: isDone ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {topic.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: sub?.color, fontWeight: 600 }}>
                          <span className="color-dot" style={{ background: sub?.color }} />
                          {sub?.name}
                        </span>
                        <span className="tabular">{topic.estimatedHours}h est · {pct}% logged</span>
                        {topic.missedCount > 0 && !isDone && (
                          <span className="badge badge-rose">Missed {topic.missedCount}×</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>DIFFICULTY</span>
                      <RatingDots value={topic.difficulty} tone={topic.difficulty >= 4 ? 'rose' : 'amber'} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>CONFIDENCE</span>
                      <RatingDots value={topic.confidence} tone={topic.confidence <= 2 ? 'rose' : topic.confidence >= 4 ? 'teal' : 'primary'} />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {!isDone && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => startTopicFocus(topic.id)}
                          title="Focus on this topic"
                        >
                          <Play size={12} /> Study
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => onEditTopic(topic)}
                        aria-label="Edit topic"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => deleteTopic(topic.id)}
                        aria-label="Delete topic"
                      >
                        <Trash2 size={14} color="var(--rose)" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
