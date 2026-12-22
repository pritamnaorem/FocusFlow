import React, { useState } from 'react';
import {
  AlertTriangle,
  Plus,
  Play,
  ThumbsUp,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { formatMinutes } from '../utils/dateUtils.js';
import { generateTopicStudyTip } from '../services/geminiService.js';

export default function AttentionPage() {
  const {
    attentionTopics,
    addExtraReview,
    updateTopic,
    startTopicFocus,
    toggleTopicComplete,
    pushToast,
  } = useStudy();

  const [filter, setFilter] = useState('all'); // 'all' | 'critical' | 'watch'
  const [tipsByTopic, setTipsByTopic] = useState({});
  const [loadingTipId, setLoadingTipId] = useState(null);

  const visible = attentionTopics.filter((item) => {
    if (filter === 'critical') return item.level === 'critical';
    if (filter === 'watch') return item.level === 'watch' || item.level === 'critical';
    return true;
  });

  const criticalCount = attentionTopics.filter((a) => a.level === 'critical').length;
  const watchCount = attentionTopics.filter((a) => a.level === 'watch').length;
  const steadyCount = attentionTopics.filter((a) => a.level === 'steady').length;

  const handleLoadTip = async (item) => {
    setLoadingTipId(item.topic.id);
    try {
      const tip = await generateTopicStudyTip({
        topicTitle: item.topic.title,
        subjectName: item.subject?.name || 'your exam',
        difficulty: item.topic.difficulty,
        confidence: item.topic.confidence,
      });
      setTipsByTopic((prev) => ({ ...prev, [item.topic.id]: tip }));
    } catch (err) {
      pushToast(`AI tip error: ${err.message}`, 'error');
    } finally {
      setLoadingTipId(null);
    }
  };

  return (
    <>
      {/* Summary Strip */}
      <section className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Critical Attention</span>
            <span className="badge badge-rose">Score 65+</span>
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--rose)' }}>{criticalCount}</div>
          <div className="stat-foot">Prioritize in today’s study sprint</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Keep Watching</span>
            <span className="badge badge-amber">Score 40–64</span>
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--amber)' }}>{watchCount}</div>
          <div className="stat-foot">Could use an extra active-recall pass</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Steady Progress</span>
            <span className="badge badge-teal">Score &lt; 40</span>
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--teal)' }}>{steadyCount}</div>
          <div className="stat-foot">On pace before exam deadlines</div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <AlertTriangle size={17} color="var(--rose)" />
              Prioritized Topic Radar
            </h3>
            <p className="card-subtitle">
              FocusFlow calculates risk automatically from exam proximity, confidence, difficulty, missed sessions, and remaining hours.
            </p>
          </div>
          <div className="segmented">
            <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
              All ({attentionTopics.length})
            </button>
            <button type="button" className={filter === 'watch' ? 'active' : ''} onClick={() => setFilter('watch')}>
              Flagged ({criticalCount + watchCount})
            </button>
            <button type="button" className={filter === 'critical' ? 'active' : ''} onClick={() => setFilter('critical')}>
              Critical ({criticalCount})
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={28} color="var(--teal)" />
            <strong style={{ color: 'var(--text-primary)' }}>No high-risk topics here!</strong>
            <span style={{ fontSize: 12.5 }}>Keep completing sessions to stay comfortably ahead of your exams.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {visible.map((item) => {
              const ringColor =
                item.level === 'critical'
                  ? 'var(--rose)'
                  : item.level === 'watch'
                    ? 'var(--amber)'
                    : 'var(--teal)';
              const tip = tipsByTopic[item.topic.id];

              return (
                <div key={item.topic.id} className="attention-card" style={{ flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, width: '100%', flexWrap: 'wrap' }}>
                    <div
                      className="score-ring"
                      style={{
                        background: `conic-gradient(${ringColor} ${item.score * 3.6}deg, var(--bg-subtle) 0deg)`,
                      }}
                    >
                      <div className="score-ring-inner tabular" style={{ color: ringColor }}>
                        {item.score}
                      </div>
                    </div>

                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15 }}>{item.topic.title}</strong>
                        <span className="badge badge-neutral" style={{ color: item.subject?.color }}>
                          <span className="color-dot" style={{ background: item.subject?.color }} />
                          {item.subject?.name}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                        {item.reasons.map((r, i) => (
                          <span
                            key={i}
                            className={`badge ${item.level === 'critical' ? 'badge-rose' : item.level === 'watch' ? 'badge-amber' : 'badge-teal'}`}
                          >
                            {r}
                          </span>
                        ))}
                        <span className="badge badge-neutral tabular">
                          {formatMinutes(item.remainingMinutes)} left
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => addExtraReview(item.topic.id, 45)}
                      >
                        <Plus size={13} /> 45m Review
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => startTopicFocus(item.topic.id)}
                      >
                        <Play size={13} /> Focus Now
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          const nextConf = Math.min(5, (item.topic.confidence || 2) + 1);
                          updateTopic(item.topic.id, { confidence: nextConf }, true);
                          pushToast(`Boosted confidence to ${nextConf}/5 & updated radar`, 'success');
                        }}
                        title="Increase confidence rating after reviewing"
                      >
                        <ThumbsUp size={13} /> Confidence +1
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleLoadTip(item)}
                        disabled={loadingTipId === item.topic.id}
                      >
                        <Sparkles size={13} color="var(--primary)" />
                        {loadingTipId === item.topic.id ? 'Thinking…' : 'Coach Tip'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-teal-soft btn-sm"
                        onClick={() => toggleTopicComplete(item.topic.id)}
                      >
                        <CheckCircle2 size={13} /> Done
                      </button>
                    </div>
                  </div>

                  {tip && (
                    <div
                      style={{
                        width: '100%',
                        background: 'var(--primary-soft)',
                        border: '1px solid var(--primary-border)',
                        borderRadius: 11,
                        padding: '10px 13px',
                        fontSize: 12.5,
                        color: 'var(--text-primary)',
                        display: 'flex',
                        gap: 8,
                        alignItems: 'flex-start',
                      }}
                    >
                      <Sparkles size={14} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
                      <div>
                        <strong>{tip.source === 'gemini' ? 'Gemini Coach: ' : 'Study Tip: '}</strong>
                        {tip.text}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
