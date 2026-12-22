import React, { useState, useRef } from 'react';
import {
  Clock,
  Cloud,
  Sparkles,
  Download,
  Upload,
  RotateCcw,
  LogOut,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';
import { DAY_LABELS } from '../utils/dateUtils.js';
import { exportStateAsJson } from '../services/storageService.js';
import { getGeminiApiKey, saveGeminiApiKey } from '../services/geminiService.js';
import {
  getSavedFirebaseConfig,
  saveFirebaseConfig,
  signInWithGoogle,
  signInEmail,
  registerEmail,
  logoutFirebase,
} from '../services/firebase.js';

export default function SettingsPage() {
  const {
    state,
    updateAvailability,
    updateSettings,
    rebuildSchedule,
    resetToDemoData,
    importStateData,
    pushToast,
    firebaseUser,
    firebaseReady,
    refreshFirebase,
    syncStatus,
  } = useStudy();

  const [localAvail, setLocalAvail] = useState(state.availability);
  const [studentName, setStudentName] = useState(state.settings?.studentName || 'Student');
  const [sessionLength, setSessionLength] = useState(state.settings?.sessionLength || 60);
  const [preferredStartHour, setPreferredStartHour] = useState(state.settings?.preferredStartHour ?? 17);
  const [maxSessionsPerDay, setMaxSessionsPerDay] = useState(state.settings?.maxSessionsPerDay || 5);
  const [autoRearrangePastDue, setAutoRearrangePastDue] = useState(state.settings?.autoRearrangePastDue ?? true);

  // Gemini key state
  const [geminiKey, setGeminiKey] = useState(getGeminiApiKey());

  // Firebase config & auth form state
  const existingFb = getSavedFirebaseConfig();
  const [fbApiKey, setFbApiKey] = useState(existingFb?.apiKey || '');
  const [fbAuthDomain, setFbAuthDomain] = useState(existingFb?.authDomain || '');
  const [fbProjectId, setFbProjectId] = useState(existingFb?.projectId || '');
  const [fbAppId, setFbAppId] = useState(existingFb?.appId || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const fileInputRef = useRef(null);

  const totalWeeklyHours = Object.values(localAvail).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const handleSaveAvailability = () => {
    updateAvailability(localAvail, true);
  };

  const handleSavePreferences = () => {
    updateSettings(
      {
        studentName: studentName.trim() || 'Student',
        sessionLength: Number(sessionLength),
        preferredStartHour: Number(preferredStartHour),
        maxSessionsPerDay: Number(maxSessionsPerDay),
        autoRearrangePastDue,
      },
      true
    );
    pushToast('Study preferences saved & timetable updated', 'success');
  };

  const handleSaveGemini = () => {
    saveGeminiApiKey(geminiKey);
    pushToast(geminiKey.trim() ? 'Gemini API key saved locally in your browser' : 'Gemini API key removed', 'success');
  };

  const handleSaveFirebase = async () => {
    if (!fbApiKey.trim() || !fbProjectId.trim()) {
      saveFirebaseConfig(null);
      await refreshFirebase();
      pushToast('Cleared Firebase config — using Local Mode', 'info');
      return;
    }
    saveFirebaseConfig({
      apiKey: fbApiKey.trim(),
      authDomain: fbAuthDomain.trim() || `${fbProjectId.trim()}.firebaseapp.com`,
      projectId: fbProjectId.trim(),
      appId: fbAppId.trim(),
    });
    await refreshFirebase();
    pushToast('Firebase configuration saved! You can now sign in below.', 'success');
  };

  const handleAuth = async (mode) => {
    setAuthLoading(true);
    try {
      if (mode === 'google') await signInWithGoogle();
      else if (mode === 'login') await signInEmail(email, password);
      else await registerEmail(email, password);
      pushToast('Signed in to Firebase Cloud Sync!', 'success');
    } catch (err) {
      pushToast(err.message || 'Authentication failed', 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importStateData(parsed);
      } catch {
        pushToast('Could not parse JSON backup file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Daily Availability */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Clock size={17} color="var(--primary)" />
              Available Study Hours per Day
            </h3>
            <p className="card-subtitle">
              FocusFlow never schedules more than these realistic daily limits. Weekly total:{' '}
              <strong style={{ color: 'var(--primary)' }} className="tabular">{totalWeeklyHours.toFixed(1).replace(/\.0$/, '')} hrs/week</strong>
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveAvailability}>
            <RefreshCw size={13} /> Save & Rebalance
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          {DAY_LABELS.map((day) => (
            <div
              key={day.key}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: '12px 13px',
                background: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>{day.full}</strong>
                <span className="badge badge-primary tabular">{localAvail[day.key] ?? 0}h</span>
              </div>
              <input
                type="range"
                min="0"
                max="8"
                step="0.5"
                value={localAvail[day.key] ?? 0}
                onChange={(e) =>
                  setLocalAvail((prev) => ({
                    ...prev,
                    [day.key]: Number(e.target.value),
                  }))
                }
                style={{ accentColor: 'var(--primary)' }}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Scheduling Preferences */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Scheduling Preferences</h3>
            <p className="card-subtitle">Fine-tune session lengths, start time, and auto-recovery behavior</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSavePreferences}>
            Save Preferences
          </button>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="pref-name">Your Name</label>
            <input
              id="pref-name"
              className="input"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="pref-len">Preferred Session Block</label>
            <select
              id="pref-len"
              className="select"
              value={sessionLength}
              onChange={(e) => setSessionLength(Number(e.target.value))}
            >
              <option value={30}>30 minutes (quick sprints)</option>
              <option value={45}>45 minutes (focused)</option>
              <option value={60}>60 minutes (balanced)</option>
              <option value={90}>90 minutes (deep work)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pref-start">Preferred Study Start Time</label>
            <select
              id="pref-start"
              className="select"
              value={preferredStartHour}
              onChange={(e) => setPreferredStartHour(Number(e.target.value))}
            >
              <option value={8}>8:00 AM (Morning)</option>
              <option value={10}>10:00 AM (Mid-morning)</option>
              <option value={14}>2:00 PM (Afternoon)</option>
              <option value={17}>5:00 PM (Evening)</option>
              <option value={19}>7:00 PM (Night Owl)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pref-max">Max Sessions per Day</label>
            <input
              id="pref-max"
              type="number"
              min="1"
              max="10"
              className="input tabular"
              value={maxSessionsPerDay}
              onChange={(e) => setMaxSessionsPerDay(Number(e.target.value))}
            />
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginTop: 14,
            cursor: 'pointer',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          <input
            type="checkbox"
            checked={autoRearrangePastDue}
            onChange={(e) => setAutoRearrangePastDue(e.target.checked)}
            style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
          />
          Automatically detect & rearrange overdue missed sessions when opening FocusFlow
        </label>
      </section>

      {/* Optional Gemini AI */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Sparkles size={17} color="var(--primary)" />
              Gemini API (Optional AI Coach)
            </h3>
            <p className="card-subtitle">
              Powers syllabus-to-topics breakdown, active-recall study tips, and missed-session recovery plans. Stored locally in your browser only.
            </p>
          </div>
          <span className={`badge ${geminiKey.trim() ? 'badge-teal' : 'badge-neutral'}`}>
            {geminiKey.trim() ? 'Key configured' : 'Smart local fallback active'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            type="password"
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy... (or leave blank to use built-in templates)"
          />
          <button type="button" className="btn btn-primary" onClick={handleSaveGemini}>
            Save Key
          </button>
        </div>
      </section>

      {/* Firebase Auth & Cloud Firestore */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Cloud size={17} color="var(--teal)" />
              Firebase Auth & Cloud Firestore Sync
            </h3>
            <p className="card-subtitle">
              FocusFlow works offline in Local Mode by default. Connect your Firebase project to sync across devices.
            </p>
          </div>
          <span className={`badge ${firebaseUser ? 'badge-teal' : firebaseReady ? 'badge-primary' : 'badge-neutral'}`}>
            {firebaseUser ? `Synced (${syncStatus})` : firebaseReady ? 'Ready to sign in' : 'Local Mode'}
          </span>
        </div>

        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label htmlFor="fb-key">Firebase API Key</label>
            <input id="fb-key" className="input" value={fbApiKey} onChange={(e) => setFbApiKey(e.target.value)} placeholder="AIza..." />
          </div>
          <div className="field">
            <label htmlFor="fb-proj">Project ID</label>
            <input id="fb-proj" className="input" value={fbProjectId} onChange={(e) => setFbProjectId(e.target.value)} placeholder="my-focusflow-app" />
          </div>
          <div className="field">
            <label htmlFor="fb-domain">Auth Domain (optional)</label>
            <input id="fb-domain" className="input" value={fbAuthDomain} onChange={(e) => setFbAuthDomain(e.target.value)} placeholder="my-focusflow-app.firebaseapp.com" />
          </div>
          <div className="field">
            <label htmlFor="fb-app">App ID (optional)</label>
            <input id="fb-app" className="input" value={fbAppId} onChange={(e) => setFbAppId(e.target.value)} placeholder="1:123456:web:abcdef" />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSaveFirebase}>
            Save Firebase Config
          </button>
        </div>

        {firebaseUser ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 12,
              background: 'var(--teal-soft)',
              border: '1px solid var(--teal-border)',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <CheckCircle2 size={18} color="var(--teal)" />
              <div>
                <strong style={{ fontSize: 13 }}>{firebaseUser.displayName || firebaseUser.email}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Firestore cloud sync is active</div>
              </div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => logoutFirebase()}>
              <LogOut size={13} /> Sign Out
            </button>
          </div>
        ) : (
          firebaseReady && (
            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div className="form-grid-2">
                <input
                  type="email"
                  className="input"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  type="password"
                  className="input"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={authLoading} onClick={() => handleAuth('login')}>
                  Sign In
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={authLoading} onClick={() => handleAuth('register')}>
                  Create Account
                </button>
                <button type="button" className="btn btn-soft btn-sm" disabled={authLoading} onClick={() => handleAuth('google')}>
                  Continue with Google
                </button>
              </div>
            </div>
          )
        )}
      </section>

      {/* Data Management */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Backup & Data Management</h3>
            <p className="card-subtitle">Export your study plan as JSON, restore a backup, or reset sample data.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => exportStateAsJson(state)}>
            <Download size={15} /> Export JSON Backup
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} /> Import Backup
          </button>
          <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportFile} />
          <button type="button" className="btn btn-soft" onClick={() => rebuildSchedule(state)}>
            <RefreshCw size={15} /> Rebuild Timetable
          </button>
          <button
            type="button"
            className="btn btn-danger-soft"
            onClick={() => {
              if (window.confirm('Reset all subjects, topics, and timetable back to FocusFlow sample data?')) {
                resetToDemoData();
              }
            }}
          >
            <RotateCcw size={15} /> Reset Demo Data
          </button>
        </div>
      </section>
    </div>
  );
}
