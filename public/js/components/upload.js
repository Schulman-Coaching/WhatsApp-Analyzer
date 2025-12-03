/**
 * Upload Component
 * Handles file upload and drag-drop functionality
 */

import { getState, setState } from '../state.js';

/**
 * Initialize upload component
 */
export function initUpload() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');

  if (!dropZone || !fileInput) return;

  // Click to upload
  dropZone.addEventListener('click', () => fileInput.click());

  // Drag and drop
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  });

  // File input change
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  });
}

/**
 * Handle file selection
 * @param {File} file - Selected file
 */
function handleFile(file) {
  const dropZone = document.getElementById('dropZone');
  const analyzeBtn = document.getElementById('analyzeBtn');

  if (!file.name.endsWith('.txt')) {
    showError('Please upload a .txt file exported from WhatsApp');
    return;
  }

  setState({ selectedFile: file, error: null });

  // Update UI
  const title = dropZone.querySelector('h3');
  const subtitle = dropZone.querySelector('p');

  if (title) title.textContent = file.name;
  if (subtitle) subtitle.textContent = `${(file.size / 1024).toFixed(1)} KB - Click to change`;
  if (analyzeBtn) analyzeBtn.disabled = false;
}

/**
 * Show error message
 * @param {string} message - Error message
 */
function showError(message) {
  setState({ error: message });
  const errorEl = document.getElementById('errorMessage');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
}

/**
 * Reset upload UI
 */
export function resetUpload() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const analyzeBtn = document.getElementById('analyzeBtn');

  if (dropZone) {
    const title = dropZone.querySelector('h3');
    const subtitle = dropZone.querySelector('p');
    if (title) title.textContent = 'Drop your WhatsApp chat export here';
    if (subtitle) subtitle.textContent = 'or click to browse (.txt file from WhatsApp export)';
  }

  if (fileInput) fileInput.value = '';
  if (analyzeBtn) analyzeBtn.disabled = true;

  setState({ selectedFile: null });
}

export default { initUpload, resetUpload };
