import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { loadLocalState, saveLocalState } from '../services/storageService.js';
import {
  initFirebase,
  subscribeAuth,
  loadUserStateFromFirestore,
  saveUserStateToFirestore,
  isFirebaseConfigured,
} from '../services/firebase.js';
import {
  generateSchedule,
  autoRearrangeOnMiss,
  rearrangeOverdueSessions,
  computeAttentionTopics,
  scheduleExtraReviewSession,
  getTopicCompletedMinutes,
} from '../utils/scheduler.js';
import { createSeedState } from '../utils/seedData.js';
import { createId, toDateKey, formatShortDate } from '../utils/dateUtils.js';
import { generateRecoveryBrief } from '../services/geminiService.js';

const StudyContext = createContext(null);

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}

export function StudyProvider({ children }) {
  const [state, setState] = useState(() => loadLocalState());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeTimerSessionId, setActiveTimerSessionId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [lastRearrange, setLastRearrange] = useState(null);
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [recoveryBrief, setRecoveryBrief] = useState(null);
  const [loadingBrief, setLoadingBrief] = useState(false);

  // Firebase Auth + Cloud Sync state
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [firebaseReady, setFirebaseReady] = useState(isFirebaseConfigured());
  const [syncStatus, setSyncStatus] = useState('local'); // 'local' | 'syncing' | 'synced' | 'error'
  const syncTimerRef = useRef(null);

  // Shared Focus Timer (persists across tabs!)
  const [timerMode, setTimerMode] = useState('work'); // 'work' | 'break'
  const [timerDurationSec, setTimerDurationSec] = useState(25 * 60);
  const [timerRemainingSec, setTimerRemainingSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const todayKey = useMemo(() => toDateKey(), []);

  const pushToast = useCallback((message, tone = 'info') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Theme application
  useEffect(() => {
    const theme = state.settings?.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }, [state.settings?.theme]);

  // Persist locally & debounce Firestore sync
  useEffect(() => {
    saveLocalState(state);
    if (firebaseUser?.uid) {
      setSyncStatus('syncing');
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(async () => {
        try {
          await saveUserStateToFirestore(firebaseUser.uid, state);
          setSyncStatus('synced');
        } catch (err) {
          console.warn('Firestore sync error:', err);
          setSyncStatus('error');
        }
      }, 900);
    }
    return () => clearTimeout(syncTimerRef.current);
  }, [state, firebaseUser]);

  // Initialize Firebase auth listener if configured
  const refreshFirebase = useCallback(async () => {
    const res = await initFirebase(true);
    setFirebaseReady(res.ready);
    if (!res.ready) {
      setFirebaseUser(null);
      setSyncStatus('local');
      return;
    }
    return subscribeAuth(async (user) => {
      setFirebaseUser(user);
      if (user) {
        setSyncStatus('syncing');
        try {
          const remote = await loadUserStateFromFirestore(user.uid);
          if (remote && Array.isArray(remote.subjects)) {
            setState(remote);
            saveLocalState(remote);
            setSyncStatus('synced');
            pushToast('Synced study plan from Firebase Cloud', 'success');
          } else {
            await saveUserStateToFirestore(user.uid, state);
            setSyncStatus('synced');
          }
        } catch (err) {
          console.warn('Could not load remote state:', err);
          setSyncStatus('error');
        }
      } else {
        setSyncStatus('local');
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let unsub;
    initFirebase().then((res) => {
      setFirebaseReady(res.ready);
      if (res.ready) {
        unsub = subscribeAuth(async (user) => {
          setFirebaseUser(user);
          if (user) {
            setSyncStatus('syncing');
            try {
              const remote = await loadUserStateFromFirestore(user.uid);
              if (remote && Array.isArray(remote.subjects)) {
                setState(remote);
                setSyncStatus('synced');
              } else {
                setSyncStatus('synced');
              }
            } catch {
              setSyncStatus('error');
            }
          } else {
            setSyncStatus('local');
          }
        });
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Auto-detect overdue sessions on load if enabled
  useEffect(() => {
    if (!state.settings?.autoRearrangePastDue) return;
    const overdueCount = state.sessions.filter((s) => s.status === 'scheduled' && s.date < todayKey).length;
    if (overdueCount > 0) {
      const res = rearrangeOverdueSessions({
        subjects: state.subjects,
        topics: state.topics,
        sessions: state.sessions,
        availability: state.availability,
        settings: state.settings,
        todayKey,
      });
      if (res.changed) {
        setState((prev) => ({
          ...prev,
          sessions: res.sessions,
          topics: res.topics,
          rearrangementHistory: res.report
            ? [res.report, ...(prev.rearrangementHistory || [])].slice(0, 15)
            : prev.rearrangementHistory,
        }));
        setLastRearrange(res.report);
        setUndoSnapshot({ sessions: res.previousSessions, topics: res.previousTopics });
        pushToast(`Auto-rearranged ${res.count} overdue session${res.count > 1 ? 's' : ''}`, 'warning');
      }
    }
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global timer tick
  useEffect(() => {
    if (!timerRunning) return undefined;
    const interval = setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          pushToast(
            timerMode === 'work'
              ? 'Focus sprint complete! Great momentum — take a short break.'
              : 'Break finished! Ready for your next block?',
            'success'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timerMode, pushToast]);

  // Derived data
  const subjectMap = useMemo(() => new Map(state.subjects.map((s) => [s.id, s])), [state.subjects]);
  const topicMap = useMemo(() => new Map(state.topics.map((t) => [t.id, t])), [state.topics]);

  const attentionTopics = useMemo(
    () =>
      computeAttentionTopics({
        subjects: state.subjects,
        topics: state.topics,
        sessions: state.sessions,
        todayKey,
      }),
    [state.subjects, state.topics, state.sessions, todayKey]
  );

  const overdueSessionsCount = useMemo(
    () => state.sessions.filter((s) => s.status === 'scheduled' && s.date < todayKey).length,
    [state.sessions, todayKey]
  );

  const fetchRecoveryBrief = useCallback(
    async (report, updatedTopics, updatedSessions) => {
      setLoadingBrief(true);
      try {
        const attn = computeAttentionTopics({
          subjects: state.subjects,
          topics: updatedTopics,
          sessions: updatedSessions,
          todayKey,
        });
        const brief = await generateRecoveryBrief(report, attn);
        setRecoveryBrief(brief);
      } catch {
        setRecoveryBrief({
          source: 'local',
          text: `We moved "${report.missedTopicTitle}" forward automatically so you stay balanced and avoid burnout.`,
        });
      } finally {
        setLoadingBrief(false);
      }
    },
    [state.subjects, todayKey]
  );

  // Schedule regeneration helper
  const rebuildSchedule = useCallback(
    (nextState = state, toastMessage = 'Timetable regenerated around your deadlines & hours') => {
      const result = generateSchedule({
        subjects: nextState.subjects,
        topics: nextState.topics,
        existingSessions: nextState.sessions,
        availability: nextState.availability,
        settings: nextState.settings,
        todayKey,
      });
      setState((prev) => ({
        ...prev,
        subjects: nextState.subjects,
        topics: nextState.topics,
        availability: nextState.availability,
        settings: nextState.settings,
        sessions: result.sessions,
      }));
      if (toastMessage) {
        if (result.overflowCount > 0) {
          pushToast(`${toastMessage} (${result.overflowCount} tight block${result.overflowCount > 1 ? 's' : ''} past exam date)`, 'warning');
        } else {
          pushToast(toastMessage, 'success');
        }
      }
      return result;
    },
    [state, todayKey, pushToast]
  );

  // Subject CRUD
  const addSubject = useCallback(
    (data) => {
      const newSubject = {
        id: createId('sub'),
        name: data.name.trim(),
        code: (data.code || '').trim(),
        color: data.color || '#4F46E5',
        examDate: data.examDate || null,
        notes: (data.notes || '').trim(),
      };
      setState((prev) => ({
        ...prev,
        subjects: [...prev.subjects, newSubject],
      }));
      pushToast(`Added subject "${newSubject.name}"`, 'success');
      return newSubject;
    },
    [pushToast]
  );

  const updateSubject = useCallback(
    (subjectId, patch) => {
      setState((prev) => {
        const subjects = prev.subjects.map((s) => (s.id === subjectId ? { ...s, ...patch } : s));
        const res = generateSchedule({
          subjects,
          topics: prev.topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, subjects, sessions: res.sessions };
      });
      pushToast('Subject updated & schedule synced', 'success');
    },
    [todayKey, pushToast]
  );

  const deleteSubject = useCallback(
    (subjectId) => {
      setState((prev) => {
        const subjects = prev.subjects.filter((s) => s.id !== subjectId);
        const topics = prev.topics.filter((t) => t.subjectId !== subjectId);
        const sessions = prev.sessions.filter((s) => s.subjectId !== subjectId);
        const res = generateSchedule({
          subjects,
          topics,
          existingSessions: sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, subjects, topics, sessions: res.sessions };
      });
      pushToast('Subject removed and timetable updated', 'info');
    },
    [todayKey, pushToast]
  );

  // Topic CRUD
  const addTopic = useCallback(
    (data, reschedule = true) => {
      const newTopic = {
        id: createId('top'),
        subjectId: data.subjectId,
        title: data.title.trim(),
        estimatedHours: Math.max(0.5, Number(data.estimatedHours) || 1.5),
        difficulty: Math.max(1, Math.min(5, Number(data.difficulty) || 3)),
        confidence: Math.max(1, Math.min(5, Number(data.confidence) || 3)),
        status: data.status || 'not_started',
        missedCount: 0,
        notes: (data.notes || '').trim(),
      };
      setState((prev) => {
        const topics = [...prev.topics, newTopic];
        if (!reschedule) return { ...prev, topics };
        const res = generateSchedule({
          subjects: prev.subjects,
          topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, topics, sessions: res.sessions };
      });
      pushToast(`Added topic "${newTopic.title}" & scheduled`, 'success');
      return newTopic;
    },
    [todayKey, pushToast]
  );

  const addTopicsBulk = useCallback(
    (subjectId, items) => {
      if (!items?.length) return;
      const newTopics = items.map((item) => ({
        id: createId('top'),
        subjectId,
        title: item.title.trim(),
        estimatedHours: Math.max(0.5, Number(item.estimatedHours) || 1.5),
        difficulty: Math.max(1, Math.min(5, Number(item.difficulty) || 3)),
        confidence: Math.max(1, Math.min(5, Number(item.confidence) || 3)),
        status: 'not_started',
        missedCount: 0,
        notes: (item.notes || '').trim(),
      }));
      setState((prev) => {
        const topics = [...prev.topics, ...newTopics];
        const res = generateSchedule({
          subjects: prev.subjects,
          topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, topics, sessions: res.sessions };
      });
      pushToast(`Added ${newTopics.length} topics & updated your timetable`, 'success');
    },
    [todayKey, pushToast]
  );

  const updateTopic = useCallback(
    (topicId, patch, reschedule = true) => {
      setState((prev) => {
        const topics = prev.topics.map((t) => (t.id === topicId ? { ...t, ...patch } : t));
        if (!reschedule) return { ...prev, topics };
        const res = generateSchedule({
          subjects: prev.subjects,
          topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, topics, sessions: res.sessions };
      });
    },
    [todayKey]
  );

  const toggleTopicComplete = useCallback(
    (topicId) => {
      setState((prev) => {
        const target = prev.topics.find((t) => t.id === topicId);
        if (!target) return prev;
        const becomingDone = target.status !== 'completed';
        const topics = prev.topics.map((t) =>
          t.id === topicId
            ? {
                ...t,
                status: becomingDone ? 'completed' : 'in_progress',
                confidence: becomingDone ? Math.max(4, t.confidence || 3) : t.confidence,
              }
            : t
        );
        const res = generateSchedule({
          subjects: prev.subjects,
          topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        pushToast(
          becomingDone ? `Completed "${target.title}"!` : `Reopened "${target.title}"`,
          becomingDone ? 'success' : 'info'
        );
        return { ...prev, topics, sessions: res.sessions };
      });
    },
    [todayKey, pushToast]
  );

  const deleteTopic = useCallback(
    (topicId) => {
      setState((prev) => {
        const topics = prev.topics.filter((t) => t.id !== topicId);
        const sessions = prev.sessions.filter((s) => s.topicId !== topicId);
        const res = generateSchedule({
          subjects: prev.subjects,
          topics,
          existingSessions: sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, topics, sessions: res.sessions };
      });
      pushToast('Topic deleted and remaining schedule updated', 'info');
    },
    [todayKey, pushToast]
  );

  // Session actions
  const completeSession = useCallback(
    (sessionId, customMinutes = null) => {
      setState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;
        const earned = customMinutes ?? target.durationMinutes;
        const sessions = prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                status: 'completed',
                completedMinutes: earned,
                completedAt: new Date().toISOString(),
              }
            : s
        );

        const topic = prev.topics.find((t) => t.id === target.topicId);
        let topics = prev.topics;
        if (topic) {
          const completedTotal = getTopicCompletedMinutes(topic.id, sessions);
          const estimatedTotal = Math.max(0.25, Number(topic.estimatedHours) || 1) * 60;
          const autoDone = completedTotal >= estimatedTotal - 10;
          topics = prev.topics.map((t) =>
            t.id === topic.id
              ? {
                  ...t,
                  status: autoDone ? 'completed' : 'in_progress',
                  confidence: autoDone ? Math.max(4, t.confidence) : t.confidence,
                }
              : t
          );
          pushToast(
            autoDone
              ? `Session done & "${topic.title}" completed!`
              : `Completed ${earned}m on "${topic.title}"`,
            'success'
          );
        }

        return { ...prev, sessions, topics };
      });
    },
    [pushToast]
  );

  const markSessionMissed = useCallback(
    (sessionId, pushToTomorrow = true) => {
      let capturedReport = null;
      let capturedTopics = null;
      let capturedSessions = null;

      setState((prev) => {
        const res = autoRearrangeOnMiss({
          missedSessionId: sessionId,
          subjects: prev.subjects,
          topics: prev.topics,
          sessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
          pushToTomorrow,
        });
        if (!res.changed) return prev;

        capturedReport = res.report;
        capturedTopics = res.topics;
        capturedSessions = res.sessions;

        setUndoSnapshot({
          sessions: res.previousSessions,
          topics: res.previousTopics,
        });
        setLastRearrange(res.report);

        return {
          ...prev,
          sessions: res.sessions,
          topics: res.topics,
          rearrangementHistory: res.report
            ? [res.report, ...(prev.rearrangementHistory || [])].slice(0, 15)
            : prev.rearrangementHistory,
        };
      });

      if (capturedReport) {
        const toLabel = capturedReport.toDate ? formatShortDate(capturedReport.toDate) : 'next open day';
        pushToast(`Missed session auto-rearranged to ${toLabel}`, 'warning');
        fetchRecoveryBrief(capturedReport, capturedTopics, capturedSessions);
      }
    },
    [todayKey, pushToast, fetchRecoveryBrief]
  );

  const undoLastRearrange = useCallback(() => {
    if (!undoSnapshot) return;
    setState((prev) => ({
      ...prev,
      sessions: undoSnapshot.sessions,
      topics: undoSnapshot.topics,
    }));
    setUndoSnapshot(null);
    setLastRearrange(null);
    setRecoveryBrief(null);
    pushToast('Schedule rearrangement undone', 'info');
  }, [undoSnapshot, pushToast]);

  const dismissRearrangeBanner = useCallback(() => {
    setLastRearrange(null);
    setRecoveryBrief(null);
  }, []);

  const addExtraReview = useCallback(
    (topicId, durationMinutes = 45) => {
      setState((prev) => {
        const res = scheduleExtraReviewSession({
          topicId,
          subjects: prev.subjects,
          topics: prev.topics,
          sessions: prev.sessions,
          availability: prev.availability,
          settings: prev.settings,
          todayKey,
          durationMinutes,
        });
        if (!res.scheduledSession) return prev;
        const topic = prev.topics.find((t) => t.id === topicId);
        pushToast(
          `Added ${durationMinutes}m review for "${topic?.title || 'topic'}" on ${formatShortDate(res.scheduledSession.date)}`,
          'success'
        );
        return { ...prev, sessions: res.sessions };
      });
    },
    [todayKey, pushToast]
  );

  const updateAvailability = useCallback(
    (nextAvailability, autoRegen = true) => {
      setState((prev) => {
        if (!autoRegen) return { ...prev, availability: nextAvailability };
        const res = generateSchedule({
          subjects: prev.subjects,
          topics: prev.topics,
          existingSessions: prev.sessions,
          availability: nextAvailability,
          settings: prev.settings,
          todayKey,
        });
        return { ...prev, availability: nextAvailability, sessions: res.sessions };
      });
      pushToast('Study hours updated & timetable rebalanced', 'success');
    },
    [todayKey, pushToast]
  );

  const updateSettings = useCallback(
    (patch, autoRegen = false) => {
      setState((prev) => {
        const settings = { ...prev.settings, ...patch };
        if (!autoRegen) return { ...prev, settings };
        const res = generateSchedule({
          subjects: prev.subjects,
          topics: prev.topics,
          existingSessions: prev.sessions,
          availability: prev.availability,
          settings,
          todayKey,
        });
        return { ...prev, settings, sessions: res.sessions };
      });
    },
    [todayKey]
  );

  const startFocusSession = useCallback(
    (sessionId) => {
      const ses = state.sessions.find((s) => s.id === sessionId);
      setActiveTimerSessionId(sessionId);
      setTimerMode('work');
      const mins = Math.min(90, Math.max(15, ses?.durationMinutes || state.settings.pomodoroWork || 25));
      setTimerDurationSec(mins * 60);
      setTimerRemainingSec(mins * 60);
      setTimerRunning(true);
      setActiveTab('timer');
    },
    [state.sessions, state.settings.pomodoroWork]
  );

  const startTopicFocus = useCallback(
    (topicId) => {
      const existing = state.sessions.find((s) => s.topicId === topicId && s.status === 'scheduled');
      if (existing) {
        startFocusSession(existing.id);
      } else {
        addExtraReview(topicId, state.settings.pomodoroWork || 25);
        setActiveTab('timer');
      }
    },
    [state.sessions, state.settings.pomodoroWork, startFocusSession, addExtraReview]
  );

  const resetToDemoData = useCallback(() => {
    const seed = createSeedState(todayKey);
    setState(seed);
    setLastRearrange(null);
    setUndoSnapshot(null);
    setRecoveryBrief(null);
    pushToast('Reset to fresh FocusFlow sample study plan', 'info');
  }, [todayKey, pushToast]);

  const importStateData = useCallback(
    (imported) => {
      if (!imported || !Array.isArray(imported.subjects) || !Array.isArray(imported.topics)) {
        pushToast('Invalid backup JSON file', 'error');
        return false;
      }
      setState(imported);
      pushToast('Backup imported successfully', 'success');
      return true;
    },
    [pushToast]
  );

  const triggerOverdueRearrange = useCallback(() => {
    const res = rearrangeOverdueSessions({
      subjects: state.subjects,
      topics: state.topics,
      sessions: state.sessions,
      availability: state.availability,
      settings: state.settings,
      todayKey,
    });
    if (!res.changed) {
      pushToast('No overdue sessions to rearrange — you are caught up!', 'success');
      return;
    }
    setState((prev) => ({
      ...prev,
      sessions: res.sessions,
      topics: res.topics,
      rearrangementHistory: res.report
        ? [res.report, ...(prev.rearrangementHistory || [])].slice(0, 15)
        : prev.rearrangementHistory,
    }));
    setLastRearrange(res.report);
    setUndoSnapshot({ sessions: res.previousSessions, topics: res.previousTopics });
    pushToast(`Auto-rearranged ${res.count} overdue session${res.count > 1 ? 's' : ''}`, 'warning');
    if (res.report) fetchRecoveryBrief(res.report, res.topics, res.sessions);
  }, [state, todayKey, pushToast, fetchRecoveryBrief]);

  const value = {
    state,
    todayKey,
    subjectMap,
    topicMap,
    attentionTopics,
    overdueSessionsCount,
    activeTab,
    setActiveTab,
    toasts,
    pushToast,
    dismissToast,
    lastRearrange,
    undoSnapshot,
    recoveryBrief,
    loadingBrief,
    // Firebase
    firebaseUser,
    firebaseReady,
    syncStatus,
    refreshFirebase,
    // Timer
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
    startFocusSession,
    startTopicFocus,
    // Actions
    rebuildSchedule,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    addTopicsBulk,
    updateTopic,
    toggleTopicComplete,
    deleteTopic,
    completeSession,
    markSessionMissed,
    undoLastRearrange,
    dismissRearrangeBanner,
    addExtraReview,
    updateAvailability,
    updateSettings,
    resetToDemoData,
    importStateData,
    triggerOverdueRearrange,
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}
