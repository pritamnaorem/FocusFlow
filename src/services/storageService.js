import { createSeedState } from '../utils/seedData.js';

const STORAGE_KEY = 'focusflow_state_v1';

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveLocalState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.subjects) || !Array.isArray(parsed.topics)) {
      const seed = createSeedState();
      saveLocalState(seed);
      return seed;
    }
    return parsed;
  } catch (err) {
    console.warn('Could not read local FocusFlow state:', err);
    return createSeedState();
  }
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        lastUpdated: new Date().toISOString(),
      })
    );
    return true;
  } catch (err) {
    console.warn('Could not persist local FocusFlow state:', err);
    return false;
  }
}

export function exportStateAsJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `focusflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
