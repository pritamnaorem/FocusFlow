import assert from 'node:assert/strict';
import {
  generateSchedule,
  autoRearrangeOnMiss,
  computeAttentionTopics,
  rearrangeOverdueSessions,
} from '../src/utils/scheduler.js';
import { addDays } from '../src/utils/dateUtils.js';

const TODAY = '2026-12-23';

const availability = {
  mon: 3,
  tue: 2,
  wed: 2,
  thu: 2,
  fri: 2,
  sat: 4,
  sun: 4,
};

const settings = {
  sessionLength: 60,
  preferredStartHour: 17,
  maxSessionsPerDay: 4,
};

const subjects = [
  { id: 's1', name: 'Calculus II', color: '#4F46E5', examDate: addDays(TODAY, 4) },
  { id: 's2', name: 'Organic Chemistry', color: '#0D9488', examDate: addDays(TODAY, 9) },
];

const topics = [
  { id: 't1', subjectId: 's1', title: 'Integration by Parts', estimatedHours: 2, difficulty: 5, confidence: 2, status: 'in_progress', missedCount: 0 },
  { id: 't2', subjectId: 's1', title: 'Taylor Series', estimatedHours: 2, difficulty: 4, confidence: 2, status: 'not_started', missedCount: 0 },
  { id: 't3', subjectId: 's2', title: 'SN1/SN2', estimatedHours: 2, difficulty: 4, confidence: 3, status: 'not_started', missedCount: 0 },
  { id: 't4', subjectId: 's2', title: 'Stereochemistry', estimatedHours: 1, difficulty: 2, confidence: 5, status: 'completed', missedCount: 0 },
];

// Test 1: generateSchedule creates sessions only for incomplete topics & respects daily caps
const generated = generateSchedule({
  subjects,
  topics,
  existingSessions: [],
  availability,
  settings,
  todayKey: TODAY,
});

assert.ok(generated.sessions.length > 0, 'Should generate study sessions');
assert.equal(
  generated.sessions.some((s) => s.topicId === 't4'),
  false,
  'Completed topics should not be scheduled'
);

// Verify total scheduled minutes match remaining hours (6h = 360m)
const totalScheduledMin = generated.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
assert.equal(totalScheduledMin, 360, 'Total scheduled minutes should equal remaining topic hours');

// Verify no day exceeds its availability cap
const minutesByDay = new Map();
for (const s of generated.sessions) {
  minutesByDay.set(s.date, (minutesByDay.get(s.date) || 0) + s.durationMinutes);
}
assert.ok((minutesByDay.get(TODAY) || 0) <= 120, 'Today (Wed) should not exceed 2h = 120m');

// Test 2: autoRearrangeOnMiss marks target missed, increments missedCount, and reschedules forward
const firstTodaySession = generated.sessions.find((s) => s.status === 'scheduled' && s.date === TODAY);
assert.ok(firstTodaySession, 'Should have a session scheduled today');

const missedResult = autoRearrangeOnMiss({
  missedSessionId: firstTodaySession.id,
  subjects,
  topics,
  sessions: generated.sessions,
  availability,
  settings,
  todayKey: TODAY,
  pushToTomorrow: true,
});

assert.equal(missedResult.changed, true, 'autoRearrangeOnMiss should report changed');
const markedMissed = missedResult.sessions.find((s) => s.id === firstTodaySession.id);
assert.equal(markedMissed.status, 'missed', 'Original session should be marked missed');
assert.ok(markedMissed.rescheduledToDate, 'Missed session should record rescheduledToDate');
assert.ok(markedMissed.rescheduledToDate > TODAY, 'Push to tomorrow should reschedule after today');

const updatedTopic = missedResult.topics.find((t) => t.id === firstTodaySession.topicId);
assert.equal(updatedTopic.missedCount, 1, 'Topic missedCount should increment');

const remainingScheduledMin = missedResult.sessions
  .filter((s) => s.status === 'scheduled')
  .reduce((sum, s) => sum + s.durationMinutes, 0);
assert.equal(remainingScheduledMin, 360, 'Remaining scheduled minutes must still cover full 360m after rearrangement');

// Test 3: computeAttentionTopics prioritizes low-confidence, close-exam, missed topics
const attention = computeAttentionTopics({
  subjects,
  topics: missedResult.topics,
  sessions: missedResult.sessions,
  todayKey: TODAY,
});
assert.equal(attention.length, 3, 'Only incomplete topics appear in attention radar');
assert.equal(attention[0].subject.id, 's1', 'Calculus II (exam in 4d, low confidence) should rank highest');
assert.ok(attention[0].score >= 65, 'Top attention topic should be flagged critical');

// Test 4: rearrangeOverdueSessions catches past due sessions
const withOverdue = [
  {
    id: 'old_ses',
    subjectId: 's1',
    topicId: 't1',
    date: addDays(TODAY, -2),
    durationMinutes: 60,
    status: 'scheduled',
    orderIndex: 0,
  },
  ...generated.sessions.slice(1),
];
const overdueRes = rearrangeOverdueSessions({
  subjects,
  topics,
  sessions: withOverdue,
  availability,
  settings,
  todayKey: TODAY,
});
assert.equal(overdueRes.changed, true, 'Overdue session should trigger rearrange');
assert.equal(overdueRes.count, 1, 'Should detect 1 overdue session');

console.log('All FocusFlow scheduler tests passed!');
