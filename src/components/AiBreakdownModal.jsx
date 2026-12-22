import React, { useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';
import { generateTopicsWithAI, hasGeminiKey } from '../services/geminiService.js';
import { diffDays, toDateKey } from '../utils/dateUtils.js';

export default function AiBreakdownModal({ open, subject, onClose, onAddTopics }) {
  const [syllabusNotes, setSyllabusNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [selected, setSelected] = useState({});

  if (!open || !subject) return null;

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const daysUntilExam = subject.examDate ? Math.max(1, diffDays(toDateKey(), subject.examDate)) : 14;
      const res = await generateTopicsWithAI({
        subjectName: subject.name,
        syllabusNotes,
        daysUntilExam,
      });
      setSuggestions(res);
      const allOn = {};
      res.topics.forEach((_, i) => {
        allOn[i] = true;
      });
      setSelected(allOn);
    } catch (err) {
      setError(err.message || 'Could not generate topics right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!suggestions) return;
    const chosen = suggestions.topics.filter((_, idx) => selected[idx]);
    if (chosen.length === 0) return;
    onAddTopics(subject.id, chosen);
    setSyllabusNotes('');
    setSuggestions(null);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} color="var(--primary)" />
            Smart Topic Breakdown · {subject.name}
          </h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {hasGeminiKey()
              ? 'Paste your syllabus or chapter list and Gemini AI will split it into realistic study blocks with difficulty and hour estimates.'
              : 'Paste comma- or line-separated syllabus topics for instant breakdown. Add a Gemini API key in Settings to enable full AI syllabus parsing.'}
          </p>

          <div className="field">
            <label htmlFor="ai-syllabus">Syllabus / Chapters (optional)</label>
            <textarea
              id="ai-syllabus"
              className="textarea"
              rows={4}
              value={syllabusNotes}
              onChange={(e) => setSyllabusNotes(e.target.value)}
              placeholder="e.g., Chapter 4: Thermochemistry, Hess's Law, Entropy & Gibbs Free Energy, Practice midterm..."
            />
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={loading}
          >
            <Sparkles size={15} />
            {loading ? 'Generating study plan…' : hasGeminiKey() ? 'Generate with Gemini AI' : 'Generate Smart Breakdown'}
          </button>

          {error && (
            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--rose-soft)', color: 'var(--rose)', fontSize: 12.5 }}>
              {error}
            </div>
          )}

          {suggestions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>Suggested Topics ({suggestions.topics.length})</strong>
                <span className={`badge ${suggestions.source === 'gemini' ? 'badge-primary' : 'badge-neutral'}`}>
                  {suggestions.source === 'gemini' ? 'Gemini AI' : 'Smart Local Template'}
                </span>
              </div>

              {suggestions.topics.map((t, idx) => {
                const isOn = Boolean(selected[idx]);
                return (
                  <button
                    key={`${t.title}-${idx}`}
                    type="button"
                    onClick={() => setSelected((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 11,
                      border: `1px solid ${isOn ? 'var(--primary-border)' : 'var(--border)'}`,
                      background: isOn ? 'var(--primary-soft)' : 'var(--bg-surface)',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      className={`topic-check ${isOn ? 'checked' : ''}`}
                      style={{ marginTop: 2, background: isOn ? 'var(--primary)' : undefined, borderColor: isOn ? 'var(--primary)' : undefined }}
                    >
                      {isOn && <Check size={13} strokeWidth={3} />}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{t.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t.notes}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                        Est. {t.estimatedHours}h · Difficulty {t.difficulty}/5 · Confidence {t.confidence}/5
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!suggestions || !Object.values(selected).some(Boolean)}
            onClick={handleConfirm}
          >
            Add Selected & Schedule
          </button>
        </div>
      </div>
    </div>
  );
}
