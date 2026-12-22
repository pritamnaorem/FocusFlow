import { addDays, toDateKey } from './dateUtils.js';
import { generateSchedule } from './scheduler.js';

export const SUBJECT_COLORS = [
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#E11D48', // Rose
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#0284C7', // Sky
  '#16A34A', // Emerald
  '#DB2777', // Pink
];

export const DEFAULT_AVAILABILITY = {
  mon: 3,
  tue: 2.5,
  wed: 3,
  thu: 2.5,
  fri: 2,
  sat: 4.5,
  sun: 4,
};

export const DEFAULT_SETTINGS = {
  sessionLength: 60,
  preferredStartHour: 17,
  maxSessionsPerDay: 5,
  autoRearrangePastDue: true,
  pomodoroWork: 25,
  pomodoroBreak: 5,
  studentName: 'Alex',
  theme: 'light',
};

export function createSeedState(todayKey = toDateKey()) {
  const subjects = [
    {
      id: 'sub_calc',
      name: 'Calculus II',
      code: 'MATH 202',
      color: '#4F46E5',
      examDate: addDays(todayKey, 6),
      notes: 'Focus on past paper integration tricks and convergence tests.',
    },
    {
      id: 'sub_orgchem',
      name: 'Organic Chemistry',
      code: 'CHEM 210',
      color: '#0D9488',
      examDate: addDays(todayKey, 9),
      notes: 'Memorize core SN1/SN2/E1/E2 reagents and stereochemistry rules.',
    },
    {
      id: 'sub_algo',
      name: 'Data Structures & Algorithms',
      code: 'CS 301',
      color: '#7C3AED',
      examDate: addDays(todayKey, 13),
      notes: 'Trace DP recurrences and shortest-path algorithms by hand.',
    },
    {
      id: 'sub_psych',
      name: 'Cognitive Psychology',
      code: 'PSYC 105',
      color: '#D97706',
      examDate: addDays(todayKey, 18),
      notes: 'Review memory models and key experimental findings.',
    },
  ];

  const topics = [
    // Calculus II
    {
      id: 'top_calc_1',
      subjectId: 'sub_calc',
      title: 'Integration by Parts & Partial Fractions',
      estimatedHours: 2.5,
      difficulty: 4,
      confidence: 2,
      status: 'in_progress',
      missedCount: 1,
      notes: 'Struggling with repeated linear factors in partial fractions.',
    },
    {
      id: 'top_calc_2',
      subjectId: 'sub_calc',
      title: 'Improper Integrals & Convergence',
      estimatedHours: 1.5,
      difficulty: 3,
      confidence: 3,
      status: 'not_started',
      missedCount: 0,
      notes: 'Practice comparison and p-test criteria.',
    },
    {
      id: 'top_calc_3',
      subjectId: 'sub_calc',
      title: 'Power Series & Taylor Polynomials',
      estimatedHours: 2.5,
      difficulty: 5,
      confidence: 2,
      status: 'not_started',
      missedCount: 0,
      notes: 'Radius of convergence and Maclaurin series derivations.',
    },
    {
      id: 'top_calc_4',
      subjectId: 'sub_calc',
      title: 'Area Between Curves & Volumes',
      estimatedHours: 1.5,
      difficulty: 2,
      confidence: 5,
      status: 'completed',
      missedCount: 0,
      notes: 'Comfortable with disk and washer method.',
    },
    // Organic Chemistry
    {
      id: 'top_chem_1',
      subjectId: 'sub_orgchem',
      title: 'SN1 / SN2 / E1 / E2 Mechanisms',
      estimatedHours: 3,
      difficulty: 5,
      confidence: 2,
      status: 'in_progress',
      missedCount: 0,
      notes: 'Create a comparison chart for polar protic vs aprotic solvents.',
    },
    {
      id: 'top_chem_2',
      subjectId: 'sub_orgchem',
      title: 'Stereochemistry & Chirality (R/S)',
      estimatedHours: 2,
      difficulty: 3,
      confidence: 4,
      status: 'completed',
      missedCount: 0,
      notes: 'Reviewed Newman projections and enantiomers.',
    },
    {
      id: 'top_chem_3',
      subjectId: 'sub_orgchem',
      title: 'Alkene Addition Reactions',
      estimatedHours: 2,
      difficulty: 4,
      confidence: 3,
      status: 'not_started',
      missedCount: 0,
      notes: 'Markovnikov vs anti-Markovnikov stereoselectivity.',
    },
    // CS 301
    {
      id: 'top_algo_1',
      subjectId: 'sub_algo',
      title: 'Dynamic Programming Patterns',
      estimatedHours: 3.5,
      difficulty: 5,
      confidence: 2,
      status: 'not_started',
      missedCount: 0,
      notes: 'Knapsack, LIS, and grid DP state transitions.',
    },
    {
      id: 'top_algo_2',
      subjectId: 'sub_algo',
      title: 'Graph Traversal: BFS, DFS & Dijkstra',
      estimatedHours: 2,
      difficulty: 3,
      confidence: 4,
      status: 'in_progress',
      missedCount: 0,
      notes: 'Priority queue implementation and time complexity.',
    },
    {
      id: 'top_algo_3',
      subjectId: 'sub_algo',
      title: 'Asymptotic Analysis & Recurrences',
      estimatedHours: 1.5,
      difficulty: 2,
      confidence: 5,
      status: 'completed',
      missedCount: 0,
      notes: 'Master theorem cases memorized.',
    },
    // Psychology
    {
      id: 'top_psy_1',
      subjectId: 'sub_psych',
      title: 'Working Memory & Encoding Models',
      estimatedHours: 2,
      difficulty: 2,
      confidence: 3,
      status: 'not_started',
      missedCount: 0,
      notes: 'Baddeley’s multi-component model and levels of processing.',
    },
    {
      id: 'top_psy_2',
      subjectId: 'sub_psych',
      title: 'Attention & Cognitive Biases',
      estimatedHours: 1.5,
      difficulty: 2,
      confidence: 4,
      status: 'not_started',
      missedCount: 0,
      notes: 'Availability heuristic, framing, and selective attention.',
    },
  ];

  // Historical completed sessions & one earlier missed example for rich initial dashboard
  const initialHistory = [
    {
      id: 'ses_hist_1',
      subjectId: 'sub_calc',
      topicId: 'top_calc_4',
      date: addDays(todayKey, -3),
      startMinutes: 17 * 60,
      durationMinutes: 90,
      completedMinutes: 90,
      status: 'completed',
      orderIndex: 0,
    },
    {
      id: 'ses_hist_2',
      subjectId: 'sub_orgchem',
      topicId: 'top_chem_2',
      date: addDays(todayKey, -2),
      startMinutes: 17 * 60,
      durationMinutes: 120,
      completedMinutes: 120,
      status: 'completed',
      orderIndex: 0,
    },
    {
      id: 'ses_hist_3',
      subjectId: 'sub_algo',
      topicId: 'top_algo_3',
      date: addDays(todayKey, -1),
      startMinutes: 17 * 60,
      durationMinutes: 90,
      completedMinutes: 90,
      status: 'completed',
      orderIndex: 0,
    },
    {
      id: 'ses_hist_4',
      subjectId: 'sub_calc',
      topicId: 'top_calc_1',
      date: addDays(todayKey, -1),
      startMinutes: 18 * 60 + 40,
      durationMinutes: 60,
      completedMinutes: 60,
      status: 'completed',
      orderIndex: 1,
    },
    {
      id: 'ses_hist_5',
      subjectId: 'sub_calc',
      topicId: 'top_calc_1',
      date: addDays(todayKey, -2),
      startMinutes: 19 * 60 + 10,
      durationMinutes: 60,
      status: 'missed',
      rescheduledToDate: todayKey,
      orderIndex: 1,
    },
  ];

  const scheduled = generateSchedule({
    subjects,
    topics,
    existingSessions: initialHistory,
    availability: DEFAULT_AVAILABILITY,
    settings: DEFAULT_SETTINGS,
    todayKey,
  });

  return {
    subjects,
    topics,
    sessions: scheduled.sessions,
    availability: { ...DEFAULT_AVAILABILITY },
    settings: { ...DEFAULT_SETTINGS },
    rearrangementHistory: [
      {
        id: 'rearr_demo_1',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
        missedTopicTitle: 'Integration by Parts & Partial Fractions',
        missedSubjectName: 'Calculus II',
        missedSubjectColor: '#4F46E5',
        fromDate: addDays(todayKey, -2),
        toDate: todayKey,
        changes: [
          {
            type: 'recovered',
            topicTitle: 'Integration by Parts & Partial Fractions',
            subjectName: 'Calculus II',
            subjectColor: '#4F46E5',
            fromDate: addDays(todayKey, -2),
            toDate: todayKey,
            durationMinutes: 60,
          },
        ],
        totalShiftedCount: 2,
        overflowCount: scheduled.overflowCount,
      },
    ],
    lastUpdated: new Date().toISOString(),
    schemaVersion: 1,
  };
}
