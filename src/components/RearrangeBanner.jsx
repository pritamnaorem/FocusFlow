import React from 'react';
import { RefreshCw, ArrowRight, Undo2, X, Sparkles, AlertTriangle } from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { formatShortDate } from '../utils/dateUtils.js';

export default function RearrangeBanner() {
  const {
    lastRearrange,
    undoSnapshot,
    undoLastRearrange,
    dismissRearrangeBanner,
    recoveryBrief,
    loadingBrief,
  } = useStudy();

  if (!lastRearrange) return null;

  return (
    <section className="rearrange-banner" role="status" aria-live="polite">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
          <RefreshCw size={16} color="var(--amber)" />
          Schedule automatically rearranged after missing &ldquo;{lastRearrange.missedTopicTitle}&rdquo;
          {lastRearrange.overflowCount > 0 && (
            <span className="badge badge-rose">
              <AlertTriangle size={11} />
              {lastRearrange.overflowCount} tight block{lastRearrange.overflowCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
          {lastRearrange.toDate
            ? `Prioritized before the exam and moved to ${formatShortDate(lastRearrange.toDate)}`
            : 'Re-queued into your next available slot'}
          {lastRearrange.totalShiftedCount > 0
            ? ` · ${lastRearrange.totalShiftedCount} downstream session${lastRearrange.totalShiftedCount > 1 ? 's' : ''} smoothly adjusted.`
            : '.'}
        </p>

        {lastRearrange.changes?.length > 0 && (
          <div className="rearrange-chips">
            {lastRearrange.changes.slice(0, 4).map((ch, idx) => (
              <span key={`${ch.topicTitle}-${idx}`} className="rearrange-chip">
                <span className="color-dot" style={{ background: ch.subjectColor }} />
                <strong style={{ fontWeight: 600 }}>{ch.topicTitle}</strong>
                <span style={{ color: 'var(--text-muted)' }}>{formatShortDate(ch.fromDate)}</span>
                <ArrowRight size={11} color="var(--text-muted)" />
                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{formatShortDate(ch.toDate)}</span>
              </span>
            ))}
          </div>
        )}

        {(loadingBrief || recoveryBrief) && (
          <div
            style={{
              marginTop: 10,
              padding: '9px 12px',
              borderRadius: 10,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <Sparkles size={14} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <strong style={{ color: 'var(--text-primary)', marginRight: 6 }}>
                {recoveryBrief?.source === 'gemini' ? 'Gemini Recovery Coach:' : 'Recovery Plan:'}
              </strong>
              {loadingBrief ? 'Crafting a personalized recovery brief…' : recoveryBrief?.text}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        {undoSnapshot && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={undoLastRearrange}>
            <Undo2 size={13} />
            Undo
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={dismissRearrangeBanner}
          aria-label="Dismiss banner"
        >
          <X size={16} />
        </button>
      </div>
    </section>
  );
}
