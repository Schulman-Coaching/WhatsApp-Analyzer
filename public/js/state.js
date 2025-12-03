/**
 * State Management Module
 * Simple reactive state management for the application
 */

// Initial state
const initialState = {
  user: null,
  theme: localStorage.getItem('theme') || 'light',
  selectedFile: null,
  analysisType: 'sales',
  customPrompt: '',
  apiKey: localStorage.getItem('openai_api_key') || '',
  isAnalyzing: false,
  analysisProgress: 0,
  analysisData: null,
  analysisHistory: [],
  activeTab: 'opportunities',
  error: null,
};

// State container
let state = { ...initialState };

// Subscribers for state changes
const subscribers = new Map();

/**
 * Get current state
 * @returns {object} - Current state
 */
export function getState() {
  return { ...state };
}

/**
 * Update state
 * @param {object} updates - State updates
 */
export function setState(updates) {
  const prevState = { ...state };
  state = { ...state, ...updates };

  // Notify subscribers
  for (const [key, callbacks] of subscribers) {
    if (updates.hasOwnProperty(key)) {
      callbacks.forEach(cb => cb(state[key], prevState[key]));
    }
  }

  // Notify global subscribers
  if (subscribers.has('*')) {
    subscribers.get('*').forEach(cb => cb(state, prevState));
  }
}

/**
 * Subscribe to state changes
 * @param {string} key - State key to watch (or '*' for all changes)
 * @param {function} callback - Callback function
 * @returns {function} - Unsubscribe function
 */
export function subscribe(key, callback) {
  if (!subscribers.has(key)) {
    subscribers.set(key, new Set());
  }
  subscribers.get(key).add(callback);

  return () => {
    subscribers.get(key).delete(callback);
  };
}

/**
 * Reset state to initial values
 */
export function resetState() {
  setState({ ...initialState });
}

/**
 * Persist state to localStorage
 */
export function persistState() {
  localStorage.setItem('theme', state.theme);
  if (state.apiKey) {
    localStorage.setItem('openai_api_key', state.apiKey);
  }
}

// Persist theme and API key on change
subscribe('theme', (theme) => {
  localStorage.setItem('theme', theme);
  document.documentElement.setAttribute('data-theme', theme);
});

subscribe('apiKey', (apiKey) => {
  if (apiKey) {
    localStorage.setItem('openai_api_key', apiKey);
  } else {
    localStorage.removeItem('openai_api_key');
  }
});

// Initialize theme on load
document.documentElement.setAttribute('data-theme', state.theme);

export default {
  getState,
  setState,
  subscribe,
  resetState,
  persistState,
};
