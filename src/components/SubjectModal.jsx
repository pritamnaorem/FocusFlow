import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { SUBJECT_COLORS } from '../utils/seedData.js';
import { addDays, toDateKey } from '../utils/dateUtils.js';

export default function SubjectModal({ open, initialSubject, onClose, onSave }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [examDate, setExamDate] = useState(addDays(toDateKey(), 14));
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialSubject) {
      setName(initialSubject.name || '');
      setCode(initialSubject.code || '');
      setExamDate(initialSubject.examDate || addDays(toDateKey(), 14));
      setColor(initialSubject.color || SUBJECT_COLORS[0]);
      setNotes(initialSubject.notes || '');
    } else {
      setName('');
      setCode('');
      setExamDate(addDays(toDateKey(), 14));
      setColor(SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)]);
      setNotes('');
    }
  }, [open, initialSubject]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name, code, examDate, color, notes });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3>{initialSubject ? 'Edit Subject' : 'Add New Subject'}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="sub-name">Subject Name *</label>
                <input
                  id="sub-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Linear Algebra"
                  required
                  autoFocus
                />
              </div>
              <div className="field">
                <label htmlFor="sub-code">Course Code (optional)</label>
                <input
                  id="sub-code"
                  className="input"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., MATH 240"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="sub-exam">Exam Date *</label>
              <input
                id="sub-exam"
                type="date"
                className="input"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Accent Color</label>
              <div className="color-swatches">
                {SUBJECT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`color-swatch ${color === hex ? 'selected' : ''}`}
                    style={{ background: hex }}
                    onClick={() => setColor(hex)}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="sub-notes">Exam Notes / Strategy</label>
              <textarea
                id="sub-notes"
                className="textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key chapters, allowed formula sheet, past-paper targets..."
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initialSubject ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
