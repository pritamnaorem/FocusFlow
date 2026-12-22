import {
  addDays,
  diffDays,
  getDayOfWeekKey,
  toDateKey,
  createId,
  formatShortDate,
} from './dateUtils.js';

/**
 * Compute remaining minutes still needed for a topic (estimated - completed).
 */
export function getTopicCompletedMinutes(topicId, sessions = []) {
  return sessions
    .filter((s) => s.topicId === topicId && s.status === 'completed')
    .reduce((sum, s) => sum + (s.completedMinutes ?? s.durationMinutes ?? 0), 0);
}

export function getTopicRemainingMinutes(topic, sessions = []) {
  if (topic.status === 'completed') return 0;
  const estimated = Math.max(0.25, Number(topic.estimatedHours) || 1) * 60;
  const completed = getTopicCompletedMinutes(topic.id, sessions);
  return Math.max(0, Math.round(estimated - completed));
}

/**
 * Compute topic attention score (0-100) and clear human-readable reasons.
 */
export function computeTopicAttention(topic, subject, sessions = [], todayKey = toDateKey()) {
  if (topic.status === 'completed') {
    return {
      score: 0,
      level: 'steady',
      reasons: ['Completed'],
      daysUntilExam: subject?.examDate ? diffDays(todayKey, subject.examDate) : null,
      remainingMinutes: 0,
      completedMinutes: getTopicCompletedMinutes(topic.id, sessions),
      missedCount: topic.missedCount || 0,
    };
  }

  const remainingMinutes = getTopicRemainingMinutes(topic, sessions);
  const completedMinutes = getTopicCompletedMinutes(topic.id, sessions);
  const daysUntilExam = subject?.examDate ? diffDays(todayKey, subject.examDate) : null;
  const difficulty = Math.min(5, Math.max(1, Number(topic.difficulty) || 3));
  const confidence = Math.min(5, Math.max(1, Number(topic.confidence) || 3));
  const missedCount = Math.max(0, Number(topic.missedCount) || 0);

  let score = 0;
  const reasons = [];

  // Exam proximity (up to 38 points)
  if (daysUntilExam !== null) {
    if (daysUntilExam < 0) {
      score += 38;
      reasons.push(`Exam date passed (${Math.abs(daysUntilExam)}d ago)`);
    } else if (daysUntilExam <= 3) {
      score += 36;
      reasons.push(daysUntilExam === 0 ? 'Exam is today!' : `Exam in ${daysUntilExam} day${daysUntilExam === 1 ? '' : 's'}`);
    } else if (daysUntilExam <= 7) {
      score += 27;
      reasons.push(`Exam in ${daysUntilExam} days`);
    } else if (daysUntilExam <= 14) {
      score += 17;
      reasons.push(`Exam in ${daysUntilExam} days`);
    } else if (daysUntilExam <= 21) {
      score += 8;
    }
  }

  // Low confidence (up to 28 points)
  const confidencePenalty = (5 - confidence) * 7;
  score += confidencePenalty;
  if (confidence <= 2) {
    reasons.push(`Low confidence (${confidence}/5)`);
  }

  // Missed sessions penalty (up to 20 points)
  if (missedCount > 0) {
    score += Math.min(20, missedCount * 10);
    reasons.push(`Missed ${missedCount} session${missedCount === 1 ? '' : 's'}`);
  }

  // Difficulty weight (up to 14 points)
  const diffPoints = (difficulty - 1) * 3.5;
  score += diffPoints;
  if (difficulty >= 4) {
    reasons.push(`High difficulty (${difficulty}/5)`);
  }

  // Remaining load ratio
  const estimated = Math.max(15, (Number(topic.estimatedHours) || 1) * 60);
  if (daysUntilExam !== null && daysUntilExam <= 7 && remainingMinutes / estimated > 0.65) {
    score += 8;
    reasons.push(`${(remainingMinutes / 60).toFixed(1).replace(/\.0$/, '')}h left before exam`);
  } else if (remainingMinutes > 180) {
    reasons.push(`${(remainingMinutes / 60).toFixed(1).replace(/\.0$/, '')}h remaining`);
  }

  // Overflow check: if any scheduled session for this topic is marked after exam or overflow
  const hasOverflow = sessions.some(
    (s) => s.topicId === topic.id && s.status === 'scheduled' && s.overflowWarning
  );
  if (hasOverflow) {
    score += 10;
    reasons.push('Tight before exam deadline');
  }

  const boundedScore = Math.min(100, Math.round(score));
  let level = 'steady';
  if (boundedScore >= 65) level = 'critical';
  else if (boundedScore >= 40) level = 'watch';

  if (reasons.length === 0) {
    reasons.push('On track');
  }

  return {
    score: boundedScore,
    level,
    reasons,
    daysUntilExam,
    remainingMinutes,
    completedMinutes,
    missedCount,
  };
}

/**
 * Compute prioritized attention list across all incomplete topics.
 */
export function computeAttentionTopics({ subjects, topics, sessions, todayKey = toDateKey() }) {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  return topics
    .filter((t) => t.status !== 'completed')
    .map((topic) => {
      const subject = subjectMap.get(topic.subjectId);
      const metrics = computeTopicAttention(topic, subject, sessions, todayKey);
      return {
        topic,
        subject,
        ...metrics,
      };
    })
    .sort((a, b) => b.score - a.score || (a.daysUntilExam ?? 999) - (b.daysUntilExam ?? 999));
}

/**
 * Build realistic start times for a day's sessions based on preferred start hour.
 */
function assignStartTimes(daySessions, preferredStartHour = 17) {
  const sorted = [...daySessions].sort((a, b) => {
    const order = { completed: 0, missed: 1, scheduled: 2 };
    return (order[a.status] ?? 2) - (order[b.status] ?? 2) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
  });

  let cursor = preferredStartHour * 60;
  return sorted.map((session, idx) => {
    if (session.startMinutes !== undefined && session.status === 'completed') {
      cursor = Math.max(cursor, session.startMinutes + session.durationMinutes + 10);
      return session;
    }
    const startMinutes = cursor;
    cursor += session.durationMinutes + 10; // 10 min break between sessions
    return {
      ...session,
      startMinutes,
      orderIndex: idx,
    };
  });
}

/**
 * Generate a realistic, deadline-aware, subject-interleaved study timetable.
 * Preserves completed sessions and missed session history markers.
 */
export function generateSchedule({
  subjects,
  topics,
  existingSessions = [],
  availability,
  settings = {},
  todayKey = toDateKey(),
  startFromKey = null,
  horizonDays = 28,
  prioritizeTopicIds = [],
  rescheduledMetaMap = new Map(),
}) {
  const sessionLength = Math.max(25, Math.min(120, Number(settings.sessionLength) || 60));
  const preferredStartHour = Number.isFinite(Number(settings.preferredStartHour))
    ? Number(settings.preferredStartHour)
    : 17;
  const maxSessionsPerDay = Math.max(1, Number(settings.maxSessionsPerDay) || 5);
  const effectiveStart = startFromKey || todayKey;

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const prioritySet = new Set(prioritizeTopicIds);

  // Preserve completed and missed sessions as immutable history
  const preservedSessions = existingSessions.filter(
    (s) => s.status === 'completed' || s.status === 'missed'
  );

  // Build already-used minutes & session count per day (completed counts against daily capacity)
  const dayUsedMinutes = new Map();
  const daySessionCount = new Map();
  preservedSessions.forEach((s) => {
    if (s.status === 'completed') {
      dayUsedMinutes.set(s.date, (dayUsedMinutes.get(s.date) || 0) + (s.completedMinutes ?? s.durationMinutes ?? 0));
      daySessionCount.set(s.date, (daySessionCount.get(s.date) || 0) + 1);
    }
  });

  // Also keep any existing scheduled sessions BEFORE effectiveStart (e.g., if rearranging from tomorrow)
  const lockedEarlyScheduled = existingSessions.filter(
    (s) => s.status === 'scheduled' && s.date < effectiveStart
  );
  lockedEarlyScheduled.forEach((s) => {
    dayUsedMinutes.set(s.date, (dayUsedMinutes.get(s.date) || 0) + s.durationMinutes);
    daySessionCount.set(s.date, (daySessionCount.get(s.date) || 0) + 1);
  });

  // Determine how many minutes are already scheduled in lockedEarlyScheduled
  const lockedMinutesByTopic = new Map();
  lockedEarlyScheduled.forEach((s) => {
    lockedMinutesByTopic.set(s.topicId, (lockedMinutesByTopic.get(s.topicId) || 0) + s.durationMinutes);
  });

  // Determine remaining blocks needed per incomplete topic
  const topicQueues = [];
  let maxExamDelta = 14;

  topics.forEach((topic) => {
    if (topic.status === 'completed') return;
    const subject = subjectMap.get(topic.subjectId);
    if (!subject) return;

    const totalRemaining = getTopicRemainingMinutes(topic, preservedSessions);
    const alreadyLocked = lockedMinutesByTopic.get(topic.id) || 0;
    let remaining = Math.max(0, totalRemaining - alreadyLocked);
    if (remaining <= 0) return;

    const examDelta = subject.examDate ? diffDays(todayKey, subject.examDate) : 21;
    if (examDelta > maxExamDelta) maxExamDelta = Math.min(45, examDelta + 2);

    const attention = computeTopicAttention(topic, subject, preservedSessions, todayKey);
    const isBoosted = prioritySet.has(topic.id);

    // Split remaining minutes into realistic chunks
    const blocks = [];
    while (remaining > 0) {
      let chunk = Math.min(sessionLength, remaining);
      // Avoid tiny trailing 10-minute orphan block; fold into previous if possible
      if (remaining - chunk > 0 && remaining - chunk < 25) {
        chunk = Math.round(remaining / 2);
      }
      blocks.push(chunk);
      remaining -= chunk;
    }

    // Weight for scheduling priority (higher = scheduled earlier)
    const urgencyWeight =
      attention.score +
      (isBoosted ? 45 : 0) +
      (examDelta <= 2 ? 40 : examDelta <= 5 ? 25 : examDelta <= 10 ? 12 : 0) +
      (topic.missedCount || 0) * 14;

    topicQueues.push({
      topic,
      subject,
      examDate: subject.examDate || null,
      blocks,
      urgencyWeight,
      isBoosted,
      scheduledCountForTopic: 0,
    });
  });

  // Compute planning days window
  const totalDays = Math.max(horizonDays, Math.min(42, maxExamDelta + 3));
  const dayKeys = [];
  for (let i = 0; i < totalDays; i += 1) {
    dayKeys.push(addDays(effectiveStart, i));
  }

  const newScheduled = [];
  const overflowSessions = [];
  const lastSubjectByDay = new Map();

  for (const dateKey of dayKeys) {
    const weekdayKey = getDayOfWeekKey(dateKey);
    const configuredMinutes = Math.max(0, Math.round((Number(availability?.[weekdayKey]) ?? 2) * 60));
    let used = dayUsedMinutes.get(dateKey) || 0;
    let count = daySessionCount.get(dateKey) || 0;

    let guard = 0;
    while (count < maxSessionsPerDay && guard < 20) {
      guard += 1;
      const availableMinutes = configuredMinutes - used;
      if (availableMinutes < 25) break;

      const candidates = topicQueues.filter((q) => q.blocks.length > 0);
      if (candidates.length === 0) break;

      const prevSubject = lastSubjectByDay.get(dateKey);

      // Rank candidates dynamically for THIS day
      candidates.sort((a, b) => {
        const aDaysLeft = a.examDate ? diffDays(dateKey, a.examDate) : 30;
        const bDaysLeft = b.examDate ? diffDays(dateKey, b.examDate) : 30;

        // Hard urgency boost if exam is very close (0..3 days away)
        const aBeforeExamUrgent = aDaysLeft >= 0 && aDaysLeft <= 3 ? 60 - aDaysLeft * 12 : 0;
        const bBeforeExamUrgent = bDaysLeft >= 0 && bDaysLeft <= 3 ? 60 - bDaysLeft * 12 : 0;

        // Variety bonus: slightly prefer a different subject than the previous block today
        const aVariety = prevSubject && a.subject.id === prevSubject ? -18 : 10;
        const bVariety = prevSubject && b.subject.id === prevSubject ? -18 : 10;

        // Spread same topic across different days unless urgent
        const aTopicSpread = aDaysLeft > 3 ? -a.scheduledCountForTopic * 8 : 0;
        const bTopicSpread = bDaysLeft > 3 ? -b.scheduledCountForTopic * 8 : 0;

        // Score favors urgent/upcoming exams, low confidence, boosted/missed topics
        const aScore = a.urgencyWeight + aBeforeExamUrgent + aVariety + aTopicSpread;
        const bScore = b.urgencyWeight + bBeforeExamUrgent + bVariety + bTopicSpread;

        // Prefer fitting exams before their exam date
        const aPastExam = a.examDate && dateKey > a.examDate ? -50 : 0;
        const bPastExam = b.examDate && dateKey > b.examDate ? -50 : 0;

        return bScore + bPastExam - (aScore + aPastExam);
      });

      // Pick first candidate whose next block fits reasonably in remaining minutes
      let chosen = candidates.find((c) => c.blocks[0] <= availableMinutes);
      let duration = 0;

      if (chosen) {
        duration = chosen.blocks.shift();
      } else if (availableMinutes >= 30) {
        // Split top candidate's block to utilize remaining study time smoothly
        chosen = candidates[0];
        const needed = chosen.blocks[0];
        duration = availableMinutes;
        const leftover = needed - duration;
        if (leftover >= 20) {
          chosen.blocks[0] = leftover;
        } else {
          chosen.blocks.shift();
        }
      } else {
        break;
      }

      const isAfterExam = Boolean(chosen.examDate && dateKey > chosen.examDate);
      const isRescheduledMeta = rescheduledMetaMap.get(chosen.topic.id);

      const session = {
        id: createId('ses'),
        subjectId: chosen.subject.id,
        topicId: chosen.topic.id,
        date: dateKey,
        durationMinutes: duration,
        status: 'scheduled',
        orderIndex: count,
        overflowWarning: isAfterExam,
        rescheduled: Boolean(isRescheduledMeta),
        rescheduledFromDate: isRescheduledMeta?.fromDate || null,
        rescheduledReason: isRescheduledMeta?.reason || null,
        isExtraReview: false,
      };

      newScheduled.push(session);
      if (isAfterExam) overflowSessions.push(session);

      chosen.scheduledCountForTopic += 1;
      used += duration;
      count += 1;
      lastSubjectByDay.set(dateKey, chosen.subject.id);
    }

    dayUsedMinutes.set(dateKey, used);
    daySessionCount.set(dateKey, count);
  }

  // Any blocks that still couldn't fit within horizon -> place on last day or exam day with overflowWarning
  const unscheduledBlocks = [];
  topicQueues.forEach((q) => {
    q.blocks.forEach((dur) => {
      const fallbackDate = addDays(effectiveStart, Math.min(totalDays - 1, 20));
      const overflowSes = {
        id: createId('ses'),
        subjectId: q.subject.id,
        topicId: q.topic.id,
        date: fallbackDate,
        durationMinutes: dur,
        status: 'scheduled',
        orderIndex: 99,
        overflowWarning: true,
        rescheduled: Boolean(rescheduledMetaMap.get(q.topic.id)),
        rescheduledFromDate: rescheduledMetaMap.get(q.topic.id)?.fromDate || null,
        rescheduledReason: rescheduledMetaMap.get(q.topic.id)?.reason || null,
      };
      newScheduled.push(overflowSes);
      overflowSessions.push(overflowSes);
      unscheduledBlocks.push(overflowSes);
    });
  });

  // Assign clean daily time slots
  const combined = [...preservedSessions, ...lockedEarlyScheduled, ...newScheduled];
  const byDate = new Map();
  combined.forEach((s) => {
    if (!byDate.has(s.date)) byDate.set(s.date, []);
    byDate.get(s.date).push(s);
  });

  const timedSessions = [];
  Array.from(byDate.keys())
    .sort()
    .forEach((dateKey) => {
      const slotted = assignStartTimes(byDate.get(dateKey), preferredStartHour);
      timedSessions.push(...slotted);
    });

  return {
    sessions: timedSessions,
    overflowCount: overflowSessions.length,
    unscheduledCount: unscheduledBlocks.length,
    atRiskSubjectIds: Array.from(new Set(overflowSessions.map((s) => s.subjectId))),
  };
}

/**
 * Unique FocusFlow feature:
 * When a student misses a study session, mark it missed, increment missedCount on the topic,
 * and automatically rearrange the remaining schedule while building a clear diff report.
 */
export function autoRearrangeOnMiss({
  missedSessionId,
  subjects,
  topics,
  sessions,
  availability,
  settings = {},
  todayKey = toDateKey(),
  pushToTomorrow = true,
}) {
  const target = sessions.find((s) => s.id === missedSessionId);
  if (!target || target.status !== 'scheduled') {
    return {
      changed: false,
      sessions,
      topics,
      report: null,
    };
  }

  const previousSessions = sessions.map((s) => ({ ...s }));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Snapshot old upcoming scheduled sessions by topic for diffing
  const oldUpcomingByTopic = new Map();
  sessions
    .filter((s) => s.status === 'scheduled' && s.id !== missedSessionId)
    .forEach((s) => {
      if (!oldUpcomingByTopic.has(s.topicId)) oldUpcomingByTopic.set(s.topicId, []);
      oldUpcomingByTopic.get(s.topicId).push(s.date);
    });

  // Update missed topic metadata: increment missedCount and gently lower confidence if still > 1
  const updatedTopics = topics.map((t) => {
    if (t.id !== target.topicId) return t;
    return {
      ...t,
      missedCount: (t.missedCount || 0) + 1,
      lastMissedDate: target.date,
      // Flag attention explicitly if missed 2+ times
      needsReview: true,
    };
  });

  // Mark target session as missed
  const sessionsWithMiss = sessions.map((s) =>
    s.id === missedSessionId
      ? {
          ...s,
          status: 'missed',
          missedAt: new Date().toISOString(),
        }
      : s
  );

  // Start rearranging from the day after the missed session (or today if missed was earlier)
  const startFromKey = pushToTomorrow
    ? target.date >= todayKey
      ? addDays(target.date, 1)
      : todayKey
    : todayKey;

  const rescheduledMetaMap = new Map();
  rescheduledMetaMap.set(target.topicId, {
    fromDate: target.date,
    reason: `Rearranged after missing ${formatShortDate(target.date)} session`,
  });

  const result = generateSchedule({
    subjects,
    topics: updatedTopics,
    existingSessions: sessionsWithMiss,
    availability,
    settings,
    todayKey,
    startFromKey,
    prioritizeTopicIds: [target.topicId],
    rescheduledMetaMap,
  });

  // Find the newly scheduled replacement slot for the missed topic
  const newTopicSlots = result.sessions
    .filter((s) => s.status === 'scheduled' && s.topicId === target.topicId && s.date >= startFromKey)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startMinutes ?? 0) - (b.startMinutes ?? 0));
  const primaryNewSlot = newTopicSlots[0] || null;

  // Annotate the missed session with pointer to its new slot
  const finalSessions = result.sessions.map((s) =>
    s.id === missedSessionId
      ? { ...s, rescheduledToSessionId: primaryNewSlot?.id || null, rescheduledToDate: primaryNewSlot?.date || null }
      : s
  );

  // Build crisp change diff for downstream sessions
  const changes = [];
  const missedTopic = topicMap.get(target.topicId);
  const missedSubject = subjectMap.get(target.subjectId);

  if (primaryNewSlot) {
    changes.push({
      type: 'recovered',
      topicId: target.topicId,
      topicTitle: missedTopic?.title || 'Topic',
      subjectName: missedSubject?.name || 'Subject',
      subjectColor: missedSubject?.color || '#4F46E5',
      fromDate: target.date,
      toDate: primaryNewSlot.date,
      durationMinutes: primaryNewSlot.durationMinutes,
    });
  }

  // Track other topics whose earliest scheduled date shifted
  const newUpcomingByTopic = new Map();
  finalSessions
    .filter((s) => s.status === 'scheduled' && s.topicId !== target.topicId)
    .forEach((s) => {
      if (!newUpcomingByTopic.has(s.topicId)) newUpcomingByTopic.set(s.topicId, []);
      newUpcomingByTopic.get(s.topicId).push(s.date);
    });

  newUpcomingByTopic.forEach((dates, topicId) => {
    const oldDates = (oldUpcomingByTopic.get(topicId) || []).sort();
    const sortedNew = [...dates].sort();
    if (oldDates.length > 0 && sortedNew.length > 0 && oldDates[0] !== sortedNew[0]) {
      const t = topicMap.get(topicId);
      const sub = t ? subjectMap.get(t.subjectId) : null;
      changes.push({
        type: 'shifted',
        topicId,
        topicTitle: t?.title || 'Topic',
        subjectName: sub?.name || 'Subject',
        subjectColor: sub?.color || '#64748B',
        fromDate: oldDates[0],
        toDate: sortedNew[0],
        durationMinutes: settings.sessionLength || 60,
      });
    }
  });

  const report = {
    id: createId('rearr'),
    timestamp: new Date().toISOString(),
    missedSessionId,
    missedTopicId: target.topicId,
    missedTopicTitle: missedTopic?.title || 'Study Session',
    missedSubjectName: missedSubject?.name || 'Subject',
    missedSubjectColor: missedSubject?.color || '#4F46E5',
    fromDate: target.date,
    toDate: primaryNewSlot?.date || null,
    changes: changes.slice(0, 8),
    totalShiftedCount: changes.filter((c) => c.type === 'shifted').length,
    overflowCount: result.overflowCount,
    atRiskSubjectIds: result.atRiskSubjectIds,
  };

  return {
    changed: true,
    sessions: finalSessions,
    topics: updatedTopics,
    previousSessions,
    previousTopics: topics,
    report,
  };
}

/**
 * Rearrange all overdue scheduled sessions (past date before today) automatically.
 */
export function rearrangeOverdueSessions({
  subjects,
  topics,
  sessions,
  availability,
  settings = {},
  todayKey = toDateKey(),
}) {
  const overdue = sessions.filter((s) => s.status === 'scheduled' && s.date < todayKey);
  if (overdue.length === 0) {
    return { changed: false, count: 0, sessions, topics, report: null };
  }

  let curSessions = sessions;
  let curTopics = topics;
  const allChanges = [];
  let lastReport = null;

  const previousSessions = sessions.map((s) => ({ ...s }));
  const previousTopics = topics.map((t) => ({ ...t }));

  // Process oldest first
  overdue
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((ses) => {
      const res = autoRearrangeOnMiss({
        missedSessionId: ses.id,
        subjects,
        topics: curTopics,
        sessions: curSessions,
        availability,
        settings,
        todayKey,
        pushToTomorrow: false,
      });
      if (res.changed) {
        curSessions = res.sessions;
        curTopics = res.topics;
        lastReport = res.report;
        if (res.report?.changes?.length) {
          allChanges.push(res.report.changes[0]);
        }
      }
    });

  return {
    changed: true,
    count: overdue.length,
    sessions: curSessions,
    topics: curTopics,
    previousSessions,
    previousTopics,
    report: lastReport
      ? {
          ...lastReport,
          missedTopicTitle: `${overdue.length} overdue session${overdue.length > 1 ? 's' : ''}`,
          changes: allChanges.slice(0, 8),
        }
      : null,
  };
}

/**
 * Schedule an extra focused review session for a topic that needs more attention.
 */
export function scheduleExtraReviewSession({
  topicId,
  subjects,
  topics,
  sessions,
  availability,
  settings = {},
  todayKey = toDateKey(),
  durationMinutes = 45,
}) {
  const topic = topics.find((t) => t.id === topicId);
  if (!topic) return { sessions, scheduledSession: null };
  const subject = subjects.find((s) => s.id === topic.subjectId);
  const preferredStartHour = Number(settings.preferredStartHour) || 17;

  // Find earliest day from today before exam (or up to +7 days) with room (or smallest load)
  const candidates = [];
  const maxDay = subject?.examDate ? Math.max(0, Math.min(10, diffDays(todayKey, subject.examDate))) : 7;
  for (let i = 0; i <= maxDay; i += 1) {
    const dateKey = addDays(todayKey, i);
    const weekday = getDayOfWeekKey(dateKey);
    const cap = Math.round((Number(availability?.[weekday]) ?? 2) * 60);
    const used = sessions
      .filter((s) => s.date === dateKey && s.status !== 'missed')
      .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    candidates.push({ dateKey, cap, used, spare: cap - used });
  }

  const chosen =
    candidates.find((c) => c.spare >= durationMinutes) ||
    candidates.sort((a, b) => a.used - b.used)[0] || { dateKey: todayKey, used: 0 };

  const sameDay = sessions.filter((s) => s.date === chosen.dateKey);
  const maxEnd = sameDay.reduce(
    (max, s) => Math.max(max, (s.startMinutes ?? preferredStartHour * 60) + (s.durationMinutes ?? 60) + 10),
    preferredStartHour * 60
  );

  const scheduledSession = {
    id: createId('rev'),
    subjectId: topic.subjectId,
    topicId: topic.id,
    date: chosen.dateKey,
    durationMinutes,
    startMinutes: maxEnd,
    status: 'scheduled',
    orderIndex: sameDay.length,
    isExtraReview: true,
    rescheduled: false,
    overflowWarning: false,
  };

  return {
    sessions: [...sessions, scheduledSession],
    scheduledSession,
  };
}
