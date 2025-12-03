/**
 * Export Modal Component
 * Handles export options and file downloads
 */

import { getState } from '../state.js';

let modalOverlay = null;

/**
 * Initialize export modal
 */
export function initExportModal() {
  // Create modal if it doesn't exist
  if (!document.getElementById('exportModal')) {
    createModal();
  }

  // Setup export button listeners
  const exportBtn = document.getElementById('openExportModal');
  if (exportBtn) {
    exportBtn.addEventListener('click', openModal);
  }

  // Legacy export buttons (for backwards compatibility)
  const exportJsonBtn = document.getElementById('exportJson');
  const exportCsvBtn = document.getElementById('exportCsv');

  if (exportJsonBtn) {
    exportJsonBtn.addEventListener('click', () => exportFormat('json'));
  }
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', () => exportFormat('csv'));
  }
}

/**
 * Create export modal HTML
 */
function createModal() {
  const modal = document.createElement('div');
  modal.id = 'exportModal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3 class="modal-title">Export Analysis</h3>
        <button class="modal-close" onclick="closeExportModal()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <div class="export-options">
        <div class="export-option" onclick="exportFormat('json')">
          <div class="export-option-icon json">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#92400e" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14,2 14,8 20,8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </div>
          <div class="export-option-info">
            <h4>JSON Report</h4>
            <p>Complete analysis data in JSON format</p>
          </div>
        </div>

        <div class="export-option" onclick="exportFormat('csv')">
          <div class="export-option-icon csv">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#047857" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14,2 14,8 20,8"/>
              <line x1="8" y1="13" x2="16" y2="13"/>
              <line x1="8" y1="17" x2="16" y2="17"/>
            </svg>
          </div>
          <div class="export-option-info">
            <h4>CSV Directory</h4>
            <p>Member directory as spreadsheet</p>
          </div>
        </div>

        <div class="export-option" onclick="exportFormat('excel')">
          <div class="export-option-icon excel">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0369a1" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <line x1="3" y1="9" x2="21" y2="9"/>
              <line x1="3" y1="15" x2="21" y2="15"/>
              <line x1="9" y1="3" x2="9" y2="21"/>
              <line x1="15" y1="3" x2="15" y2="21"/>
            </svg>
          </div>
          <div class="export-option-info">
            <h4>Excel Workbook</h4>
            <p>Multi-sheet Excel file with all data</p>
          </div>
        </div>

        <div class="export-option" onclick="exportFormat('pdf')">
          <div class="export-option-icon pdf">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#991b1b" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14,2 14,8 20,8"/>
              <path d="M9 15v-2h2a2 2 0 0 1 0 4H9v1"/>
            </svg>
          </div>
          <div class="export-option-info">
            <h4>PDF Report</h4>
            <p>Formatted report document</p>
          </div>
        </div>

        <div class="export-option" onclick="exportToGoogleSheets()">
          <div class="export-option-icon sheets">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#166534" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <line x1="3" y1="9" x2="21" y2="9"/>
              <line x1="3" y1="15" x2="21" y2="15"/>
              <line x1="12" y1="3" x2="12" y2="21"/>
            </svg>
          </div>
          <div class="export-option-info">
            <h4>Google Sheets</h4>
            <p>Export directly to Google Sheets</p>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modalOverlay = modal;

  // Close on overlay click
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('visible')) {
      closeModal();
    }
  });

  // Make functions globally available
  window.closeExportModal = closeModal;
  window.exportFormat = exportFormat;
  window.exportToGoogleSheets = exportToGoogleSheets;
}

/**
 * Open export modal
 */
export function openModal() {
  if (modalOverlay) {
    modalOverlay.classList.add('visible');
  }
}

/**
 * Close export modal
 */
export function closeModal() {
  if (modalOverlay) {
    modalOverlay.classList.remove('visible');
  }
}

/**
 * Export in specified format
 * @param {string} format - Export format (json, csv, excel, pdf)
 */
export async function exportFormat(format) {
  const { analysisData } = getState();
  if (!analysisData) {
    alert('No analysis data to export');
    return;
  }

  closeModal();

  try {
    switch (format) {
      case 'json':
        exportJson(analysisData);
        break;
      case 'csv':
        exportCsv(analysisData);
        break;
      case 'excel':
        await exportExcel(analysisData);
        break;
      case 'pdf':
        await exportPdf(analysisData);
        break;
      default:
        console.error('Unknown export format:', format);
    }
  } catch (error) {
    console.error('Export error:', error);
    alert('Export failed: ' + error.message);
  }
}

/**
 * Export as JSON
 * @param {object} data - Analysis data
 */
function exportJson(data) {
  const blob = new Blob([JSON.stringify(data.report || data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'whatsapp-analysis.json');
}

/**
 * Export as CSV
 * @param {object} data - Analysis data
 */
function exportCsv(data) {
  const members = data.memberDirectory || [];
  const headers = ['Name', 'Phone', 'Messages', 'Engagement', 'Last Active', 'Sentiment'];

  const rows = members.map(m => [
    m.name,
    m.phone || '',
    m.messageCount,
    m.engagementLevel || '',
    m.lastActive ? new Date(m.lastActive).toLocaleDateString() : '',
    m.sentiment_score || m.sentimentScore || '',
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv' });
  downloadBlob(blob, 'member-directory.csv');
}

/**
 * Export as Excel (via API)
 * @param {object} data - Analysis data
 */
async function exportExcel(data) {
  // If we have an analysis ID, use the API
  if (data.id) {
    const response = await fetch(`/api/export/excel?id=${data.id}`);
    if (!response.ok) throw new Error('Excel export failed');
    const blob = await response.blob();
    downloadBlob(blob, 'whatsapp-analysis.xlsx');
    return;
  }

  // Otherwise, create a simple CSV (Excel can open it)
  exportCsv(data);
  alert('Note: Full Excel export requires server-side processing. Downloaded as CSV instead.');
}

/**
 * Export as PDF (via API)
 * @param {object} data - Analysis data
 */
async function exportPdf(data) {
  if (data.id) {
    const response = await fetch(`/api/export/pdf?id=${data.id}`);
    if (!response.ok) throw new Error('PDF export failed');
    const blob = await response.blob();
    downloadBlob(blob, 'whatsapp-analysis.pdf');
    return;
  }

  alert('PDF export requires saving the analysis first.');
}

/**
 * Export to Google Sheets
 */
async function exportToGoogleSheets() {
  const { analysisData } = getState();
  if (!analysisData) {
    alert('No analysis data to export');
    return;
  }

  closeModal();

  try {
    // Check if we need to authenticate
    const authCheck = await fetch('/api/crm/google-sheets/auth-check');
    const authData = await authCheck.json();

    if (!authData.authenticated) {
      // Redirect to Google OAuth
      window.location.href = '/api/crm/google-sheets/auth';
      return;
    }

    // Perform export
    const response = await fetch('/api/crm/google-sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: analysisData }),
    });

    const result = await response.json();

    if (result.success) {
      // Open the sheet in a new tab
      window.open(result.url, '_blank');
    } else {
      throw new Error(result.error || 'Google Sheets export failed');
    }
  } catch (error) {
    console.error('Google Sheets export error:', error);
    alert('Google Sheets export failed: ' + error.message);
  }
}

/**
 * Download a blob as a file
 * @param {Blob} blob - File blob
 * @param {string} filename - Download filename
 */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default { initExportModal, openModal, closeModal, exportFormat };
