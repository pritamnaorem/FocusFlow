import React, { useState, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { generateTopicStudyTip, hasGeminiKey } from '../services/geminiService.js';

export default function TopicModal({ open, subjects, defaultSubjectId, initialTopic, onClose, onSave }) {
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [estimatedHours, setEstimatedHours] = useState(1.5);
  const [difficulty, setDifficulty] = useState(3);
  const [confidence, setConfidence] = useState(3);
  const [notes, setNotes] = useState('');
  const [tip, setTip] = useState(null);
  const [loadingTip, setLoadingTip] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTip(null);
    if (initialTopic) {
      setSubjectId(initialTopic.subjectId || subjects[0]?.id || '');
      setTitle(initialTopic.title || '');
      setEstimatedHours(initialTopic.estimatedHours || 1.5);
      setDifficulty(initialTopic.difficulty || 3);
      setConfidence(initialTopic.confidence || 3);
      setNotes(initialTopic.notes || '');
    } else {
      setSubjectId(defaultSubjectId || subjects[0]?.id || '');
      setTitle('');
      setEstimatedHours(1.5);
      setDifficulty(3);
      setConfidence(3);
      setNotes('');
    }
  }, [open, initialTopic, defaultSubjectId, subjects]);

  if (!open) return null;

  const handleGetTip = async () => {
    if (!title.trim()) return;
    const sub = subjects.find((s) => s.id === subjectId);
    setLoadingTip(true);
    try {
      const res = await generateTopicStudyTip({
        topicTitle: title,
        subjectName: sub?.name || 'your exam',
        difficulty,
        confidence,
      });
      setTip(res);
    } catch (err) {
      setTip({ source: 'local', text: `Could not reach Gemini: ${err.message}` });
    } finally {
      setLoadingTip(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !subjectId) return;
    onSave({
      subjectId,
      title,
      estimatedHours: Number(estimatedHours),
      difficulty: Number(difficulty),
      confidence: Number(confidence),
      notes,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3>{initialTopic ? 'Edit Topic' : 'Add Study Topic'}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label htmlFor="top-sub">Subject *</label>
              <select
                id="top-sub"
                className="select"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.code ? `(${s.code})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="top-title">Topic Title *</label>
              <input
                id="top-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Eigenvalues & Diagonalization"
                required
                autoFocus
              />
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label htmlFor="top-hours">Est. Hours</label>
                <input
                  id="top-hours"
                  type="number"
                  min="0.5"
                  max="20"
                  step="0.5"
                  className="input tabular"
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="top-diff">Difficulty (1–5)</label>
                <select
                  id="top-diff"
                  className="select"
                  value={difficulty}
                  onChange={(e) => setDifficulty(Number(e.target.value))}
                >
                  <option value={1}>1 · Easy</option>
                  <option value={2}>2 · Moderate</option>
                  <option value={3}>3 · Balanced</option>
                  <option value={4}>4 · Hard</option>
                  <option value={5}>5 · Very Hard</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="top-conf">Confidence (1–5)</label>
                <select
                  id="top-conf"
                  className="select"
                  value={confidence}
                  onChange={(e) => setConfidence(Number(e.target.value))}
                >
                  <option value={1}>1 · Lost</option>
                  <option value={2}>2 · Shaky</option>
                  <option value={3}>3 · Okay</option>
                  <option value={4}>4 · Solid</option>
                  <option value={5}>5 · Confident</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="top-notes">Study Notes / Sub-tasks</label>
              <textarea
                id="top-notes"
                className="textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Specific chapters, theorems, or problem sets to cover..."
              />
            </div>

            <div
              style={{
                background: 'var(--bg-subtle)',
                borderRadius: 12,
                padding: '11px 13px',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={13} color="var(--primary)" />
                  {hasGeminiKey() ? 'Gemini Active-Recall Tip' : 'Quick Study Tip'}
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={handleGetTip}
                  disabled={!title.trim() || loadingTip}
                >
                  {loadingTip ? 'Thinking…' : 'Get Tip'}
                </button>
              </div>
              {tip && (
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 8 }}>{tip.text}</p>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initialTopic ? 'Update & Rebalance' : 'Add & Auto-Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
