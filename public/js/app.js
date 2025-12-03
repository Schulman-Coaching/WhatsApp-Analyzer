/**
 * WhatsApp Analyzer - Main Application
 * Initializes all components and handles main app logic
 */

import { getState, setState, subscribe } from './state.js';
import { analyzeChat } from './api.js';
import { initUpload } from './components/upload.js';
import { displayResults } from './components/results.js';
import { initCharts, updateChartsTheme } from './components/charts.js';
import { initWordCloud, updateWordCloudTheme } from './components/wordcloud.js';
import { initHeatmap, updateHeatmapTheme } from './components/heatmap.js';
import { initExportModal } from './components/export-modal.js';

// Make state globally accessible for debugging
window.appState = getState();

/**
 * Initialize the application
 */
function initApp() {
  console.log('Initializing WhatsApp Analyzer...');

  // Initialize components
  initUpload();
  initExportModal();
  initTabs();
  initAnalysisTypes();
  initThemeToggle();
  initApiKeyInput();
  initAnalyzeButton();
  initUploadMethodTabs();
  initEmailCopy();

  // Subscribe to state changes
  subscribe('analysisData', onAnalysisDataChange);
  subscribe('theme', onThemeChange);

  // Apply saved theme
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  console.log('App initialized');
}

/**
 * Initialize tab navigation
 */
function initTabs() {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;

      // Update active tab
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      const content = document.getElementById(`tab-${tabId}`);
      if (content) content.classList.add('active');

      setState({ activeTab: tabId });
    });
  });
}

/**
 * Initialize analysis type selector
 */
function initAnalysisTypes() {
  document.querySelectorAll('.analysis-type').forEach(type => {
    type.addEventListener('click', () => {
      const analysisType = type.dataset.type;

      // Update selection
      document.querySelectorAll('.analysis-type').forEach(t => t.classList.remove('selected'));
      type.classList.add('selected');

      setState({ analysisType });

      // Show/hide custom prompt input
      const customPromptSection = document.getElementById('customPromptSection');
      if (customPromptSection) {
        customPromptSection.style.display = analysisType === 'custom' ? 'block' : 'none';
      }
    });
  });
}

/**
 * Initialize theme toggle
 */
function initThemeToggle() {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    const current = getState().theme;
    const newTheme = current === 'dark' ? 'light' : 'dark';
    setState({ theme: newTheme });
  });
}

/**
 * Initialize API key input
 */
function initApiKeyInput() {
  const input = document.getElementById('apiKey');
  if (!input) return;

  // Load saved key
  const savedKey = localStorage.getItem('openai_api_key');
  if (savedKey) {
    input.value = savedKey;
    setState({ apiKey: savedKey });
  }

  input.addEventListener('change', (e) => {
    setState({ apiKey: e.target.value });
  });
}

/**
 * Initialize analyze button
 */
function initAnalyzeButton() {
  const btn = document.getElementById('analyzeBtn');
  if (!btn) return;

  btn.addEventListener('click', handleAnalyze);
}

/**
 * Handle analyze button click
 */
async function handleAnalyze() {
  const state = getState();
  const { selectedFile, apiKey, analysisType, customPrompt } = state;

  if (!selectedFile) return;

  // Show loading
  showLoading(true);
  hideError();
  hideResults();

  try {
    const data = await analyzeChat(selectedFile, {
      apiKey,
      analysisType,
      customPrompt: analysisType === 'custom' ? customPrompt : null,
      includePythonAnalysis: true,
    });

    setState({ analysisData: data });

  } catch (error) {
    showError(error.message);
  } finally {
    showLoading(false);
  }
}

/**
 * Handle analysis data change
 * @param {object} data - New analysis data
 */
function onAnalysisDataChange(data) {
  if (!data) return;

  // Update global state for components
  window.appState = getState();

  // Display results
  displayResults(data);

  // Initialize visualizations
  if (data.visualizationData || data.pythonAnalysis) {
    initCharts(data);

    // Word cloud
    const keywords = data.pythonAnalysis?.keywords?.keywords ||
                    data.visualizationData?.topKeywords;
    if (keywords) {
      initWordCloud(keywords);
    }

    // Heatmap
    const activityByDay = data.pythonAnalysis?.metrics?.activity_by_day ||
                         data.visualizationData?.activityByDay;
    const activityByHour = data.pythonAnalysis?.metrics?.activity_by_hour ||
                          data.visualizationData?.activityByHour;
    if (activityByDay || activityByHour) {
      initHeatmap(activityByDay, activityByHour);
    }
  }
}

/**
 * Handle theme change
 * @param {string} theme - New theme
 */
function onThemeChange(theme) {
  document.documentElement.setAttribute('data-theme', theme);

  // Update theme toggle icon
  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.innerHTML = theme === 'dark'
      ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="5"/>
          <line x1="12" y1="1" x2="12" y2="3"/>
          <line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/>
          <line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>`
      : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>`;
  }

  // Update charts for theme
  const data = getState().analysisData;
  if (data) {
    updateChartsTheme();

    const keywords = data.pythonAnalysis?.keywords?.keywords;
    if (keywords) {
      updateWordCloudTheme(keywords);
    }

    const activityByDay = data.pythonAnalysis?.metrics?.activity_by_day;
    const activityByHour = data.pythonAnalysis?.metrics?.activity_by_hour;
    if (activityByDay || activityByHour) {
      updateHeatmapTheme(activityByDay, activityByHour);
    }
  }
}

/**
 * Initialize upload method tabs
 */
function initUploadMethodTabs() {
  document.querySelectorAll('.upload-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const method = tab.dataset.method;

      document.querySelectorAll('.upload-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.upload-method').forEach(m => m.classList.remove('active'));

      tab.classList.add('active');
      const methodEl = document.getElementById(`method-${method}`);
      if (methodEl) methodEl.classList.add('active');
    });
  });
}

/**
 * Initialize email copy functionality
 */
function initEmailCopy() {
  const copyBtn = document.querySelector('.copy-btn');
  if (!copyBtn) return;

  copyBtn.addEventListener('click', () => {
    const emailSpan = document.querySelector('#emailAddress span');
    if (!emailSpan) return;

    navigator.clipboard.writeText(emailSpan.textContent).then(() => {
      copyBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20,6 9,17 4,12"/>
        </svg>
      `;
      setTimeout(() => {
        copyBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
        `;
      }, 2000);
    });
  });
}

/**
 * Show/hide loading state
 * @param {boolean} show - Whether to show loading
 */
function showLoading(show) {
  const loading = document.getElementById('loading');
  const analyzeBtn = document.getElementById('analyzeBtn');

  if (loading) {
    loading.classList.toggle('visible', show);
  }
  if (analyzeBtn) {
    analyzeBtn.disabled = show;
  }

  setState({ isAnalyzing: show });
}

/**
 * Show error message
 * @param {string} message - Error message
 */
function showError(message) {
  const errorEl = document.getElementById('errorMessage');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
  setState({ error: message });
}

/**
 * Hide error message
 */
function hideError() {
  const errorEl = document.getElementById('errorMessage');
  if (errorEl) {
    errorEl.classList.remove('visible');
  }
  setState({ error: null });
}

/**
 * Hide results section
 */
function hideResults() {
  const results = document.getElementById('results');
  if (results) {
    results.classList.remove('visible');
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

export default { initApp };
