const GEMINI_KEY_STORAGE = 'focusflow_gemini_api_key_v1';

export function getGeminiApiKey() {
  try {
    const stored = localStorage.getItem(GEMINI_KEY_STORAGE);
    if (stored && stored.trim()) return stored.trim();
  } catch {
    // ignore
  }
  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  return envKey && envKey.trim() ? envKey.trim() : '';
}

export function saveGeminiApiKey(key) {
  const cleaned = (key || '').trim();
  if (!cleaned) {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
  } else {
    localStorage.setItem(GEMINI_KEY_STORAGE, cleaned);
  }
}

export function hasGeminiKey() {
  return Boolean(getGeminiApiKey());
}

async function callGemini(prompt, { jsonMode = false } = {}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('NO_KEY');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.5,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Empty response from Gemini API.');
  return text;
}

/**
 * Generate structured study topics from a subject name and optional syllabus notes.
 * Falls back cleanly to a smart local breakdown if Gemini API key is not configured.
 */
export async function generateTopicsWithAI({ subjectName, syllabusNotes = '', daysUntilExam = 14 }) {
  if (!hasGeminiKey()) {
    return {
      source: 'local',
      topics: buildSmartLocalTopics(subjectName, syllabusNotes),
    };
  }

  const prompt = `You are a study planning assistant. Create 4 to 6 concrete, realistic exam study topics for the subject "${subjectName}".
Exam is in roughly ${daysUntilExam} days.
${syllabusNotes ? `Student syllabus/notes:\n${syllabusNotes}` : ''}

Return strictly a JSON array of objects with keys:
- "title" (short clear topic name, max 55 chars)
- "estimatedHours" (number between 0.5 and 4, increments of 0.5)
- "difficulty" (integer 1 to 5)
- "confidence" (integer 2 to 4)
- "notes" (1 short sentence describing what to practice)
No markdown fences, just the JSON array.`;

  const raw = await callGemini(prompt, { jsonMode: true });
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Could not parse topics returned by Gemini.');
  }

  return {
    source: 'gemini',
    topics: parsed.slice(0, 8).map((t) => ({
      title: String(t.title || 'Core Topic').slice(0, 70),
      estimatedHours: Math.max(0.5, Math.min(8, Number(t.estimatedHours) || 1.5)),
      difficulty: Math.max(1, Math.min(5, Math.round(Number(t.difficulty) || 3))),
      confidence: Math.max(1, Math.min(5, Math.round(Number(t.confidence) || 3))),
      notes: String(t.notes || 'Review core concepts and practice problems.'),
    })),
  };
}

function buildSmartLocalTopics(subjectName, syllabusNotes) {
  const lines = syllabusNotes
    .split(/[\n,;•]+/)
    .map((l) => l.trim().replace(/^[-*\d.)\s]+/, ''))
    .filter((l) => l.length >= 3 && l.length <= 75);

  if (lines.length >= 2) {
    return lines.slice(0, 6).map((title, i) => ({
      title,
      estimatedHours: i === 0 ? 2 : 1.5,
      difficulty: Math.min(5, 2 + (i % 3)),
      confidence: 3,
      notes: `Active recall notes + targeted practice questions for ${title}.`,
    }));
  }

  return [
    {
      title: `${subjectName}: Core Foundations & Definitions`,
      estimatedHours: 1.5,
      difficulty: 2,
      confidence: 3,
      notes: 'Build a concise one-page summary sheet of key concepts.',
    },
    {
      title: `${subjectName}: High-Yield Problem Solving`,
      estimatedHours: 2.5,
      difficulty: 4,
      confidence: 2,
      notes: 'Work through textbook exercises without peeking at solutions.',
    },
    {
      title: `${subjectName}: Difficult Concepts Deep Dive`,
      estimatedHours: 2,
      difficulty: 5,
      confidence: 2,
      notes: 'Use Feynman technique to explain tricky steps out loud.',
    },
    {
      title: `${subjectName}: Timed Past-Paper Drill`,
      estimatedHours: 1.5,
      difficulty: 3,
      confidence: 3,
      notes: 'Simulate exam timing and log every mistake to revisit.',
    },
  ];
}

/**
 * Generate a short encouraging study recovery brief after a missed session triggers auto-rearrange.
 */
export async function generateRecoveryBrief(report, attentionTopics = []) {
  const topFocus = attentionTopics.slice(0, 2).map((a) => `${a.topic.title} (${a.subject?.name})`).join(', ');

  if (!hasGeminiKey()) {
    const movedText = report.toDate
      ? `Moved to ${report.toDate} so you stay on pace.`
      : 'Re-queued in your upcoming available slot.';
    return {
      source: 'local',
      text: `No stress—one missed block won't derail your plan. "${report.missedTopicTitle}" was prioritized and automatically adjusted. ${movedText}${
        topFocus ? ` Right now, give extra energy to ${topFocus}.` : ''
      } Try a quick 25-minute Focus Timer sprint to rebuild momentum.`,
    };
  }

  const prompt = `A student using FocusFlow missed a study session for "${report.missedTopicTitle}" (${report.missedSubjectName}). The app automatically rearranged their schedule from ${report.fromDate} to ${report.toDate || 'later this week'}, shifting ${report.totalShiftedCount} downstream session(s). Overflow warning sessions: ${report.overflowCount}. Highest-risk topics: ${topFocus || 'none'}.
Write a calm, encouraging, super-actionable 2-3 sentence recovery plan (no bullet lists, no emojis, plain concise text).`;

  const text = await callGemini(prompt);
  return { source: 'gemini', text: text.trim() };
}

/**
 * Generate a targeted active-recall study tip for a single topic.
 */
export async function generateTopicStudyTip({ topicTitle, subjectName, difficulty, confidence }) {
  if (!hasGeminiKey()) {
    if (confidence <= 2 && difficulty >= 4) {
      return {
        source: 'local',
        text: `Break "${topicTitle}" into 25-min sprints: spend 10 min reviewing one worked example, then 15 min solving a similar problem from memory. Write down the exact step where you hesitated.`,
      };
    }
    return {
      source: 'local',
      text: `For "${topicTitle}", close your notes and write a 3-bullet recap from memory. Check your gaps, then do 2 timed practice questions to lock it in before your ${subjectName} exam.`,
    };
  }

  const prompt = `Give one concrete, high-impact active-recall study strategy (max 2 sentences, no emojis) for a student studying "${topicTitle}" in "${subjectName}". Difficulty: ${difficulty}/5. Current confidence: ${confidence}/5.`;
  const text = await callGemini(prompt);
  return { source: 'gemini', text: text.trim() };
}
