/**
 * API Client Module
 * Handles all communication with the backend
 */

const API_BASE = '';

/**
 * Analyze a WhatsApp chat file
 * @param {File} file - The chat file
 * @param {object} options - Analysis options
 * @returns {Promise<object>} - Analysis results
 */
export async function analyzeChat(file, options = {}) {
  const formData = new FormData();
  formData.append('chatFile', file);

  if (options.apiKey) {
    formData.append('apiKey', options.apiKey);
  }

  if (options.analysisType) {
    formData.append('analysisType', options.analysisType);
  }

  if (options.customPrompt) {
    formData.append('customPrompt', options.customPrompt);
  }

  if (options.includePythonAnalysis !== undefined) {
    formData.append('includePythonAnalysis', options.includePythonAnalysis);
  }

  const response = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Analysis failed');
  }

  return data;
}

/**
 * Get analysis history for the current user
 * @returns {Promise<array>} - List of past analyses
 */
export async function getAnalysisHistory() {
  const response = await fetch(`${API_BASE}/api/analyses`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch history');
  }

  return data;
}

/**
 * Get a specific analysis by ID
 * @param {string} id - Analysis ID
 * @returns {Promise<object>} - Analysis data
 */
export async function getAnalysis(id) {
  const response = await fetch(`${API_BASE}/api/analyses/${id}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch analysis');
  }

  return data;
}

/**
 * Delete an analysis
 * @param {string} id - Analysis ID
 * @returns {Promise<void>}
 */
export async function deleteAnalysis(id) {
  const response = await fetch(`${API_BASE}/api/analyses/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const data = await response.json();
    throw new Error(data.error || 'Failed to delete analysis');
  }
}

/**
 * Export analysis in a specific format
 * @param {string} analysisId - Analysis ID
 * @param {string} format - Export format (json, csv, excel, pdf)
 * @returns {Promise<Blob>} - File blob
 */
export async function exportAnalysis(analysisId, format) {
  const response = await fetch(`${API_BASE}/api/export/${format}?id=${analysisId}`);

  if (!response.ok) {
    const data = await response.json();
    throw new Error(data.error || 'Export failed');
  }

  return await response.blob();
}

/**
 * Export to Google Sheets
 * @param {string} analysisId - Analysis ID
 * @returns {Promise<object>} - Google Sheets URL and metadata
 */
export async function exportToGoogleSheets(analysisId) {
  const response = await fetch(`${API_BASE}/api/crm/google-sheets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysisId }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Google Sheets export failed');
  }

  return data;
}

export default {
  analyzeChat,
  getAnalysisHistory,
  getAnalysis,
  deleteAnalysis,
  exportAnalysis,
  exportToGoogleSheets,
};
