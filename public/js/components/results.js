/**
 * Results Component
 * Displays analysis results including opportunities, members, and insights
 */

import { getState, setState } from '../state.js';

/**
 * Display analysis results
 * @param {object} data - Analysis data
 */
export function displayResults(data) {
  setState({ analysisData: data });

  // Update stats
  updateStats(data);

  // Display opportunities
  displayOpportunities(data.opportunities);

  // Display members
  displayMembers(data.memberDirectory);

  // Display group profile
  displayGroupProfile(data.opportunities?.groupProfile);

  // Display NLP insights if available
  if (data.pythonAnalysis) {
    displayNLPInsights(data.pythonAnalysis);
  }

  // Show results section
  const resultsSection = document.getElementById('results');
  if (resultsSection) {
    resultsSection.classList.add('visible');
  }
}

/**
 * Update stats display
 * @param {object} data - Analysis data
 */
function updateStats(data) {
  const { summary } = data;

  setElementText('statMembers', summary.totalMembers);
  setElementText('statMessages', summary.totalMessages.toLocaleString());
  setElementText('statOpportunities', summary.opportunitiesFound);

  if (summary.dateRange?.start && summary.dateRange?.end) {
    const start = new Date(summary.dateRange.start).toLocaleDateString();
    const end = new Date(summary.dateRange.end).toLocaleDateString();
    setElementText('statDateRange', `${start} - ${end}`);
  }

  // Add NLP stats if available
  if (data.pythonAnalysis?.sentiment) {
    const sentiment = data.pythonAnalysis.sentiment;
    const avgCompound = sentiment.overall?.compound || 0;
    const sentimentLabel = avgCompound > 0.05 ? 'Positive' : avgCompound < -0.05 ? 'Negative' : 'Neutral';
    setElementText('statSentiment', sentimentLabel);
  }
}

/**
 * Display opportunities
 * @param {object} opportunities - Opportunities data
 */
function displayOpportunities(opportunities) {
  // Recommendation
  setElementText('recommendationText', opportunities?.overallRecommendation || 'Analysis complete.');

  // Quick Wins
  const quickWinsList = document.getElementById('quickWinsList');
  const quickWinsSection = document.getElementById('quickWinsSection');

  if (quickWinsList) {
    quickWinsList.innerHTML = '';

    if (opportunities?.quickWins?.length > 0) {
      opportunities.quickWins.forEach(win => {
        quickWinsList.innerHTML += createQuickWinHTML(win);
      });
      if (quickWinsSection) quickWinsSection.style.display = 'block';
    } else {
      if (quickWinsSection) quickWinsSection.style.display = 'none';
    }
  }

  // Main Opportunities
  const opportunitiesList = document.getElementById('opportunitiesList');
  if (opportunitiesList) {
    opportunitiesList.innerHTML = '';

    if (opportunities?.opportunities?.length > 0) {
      opportunities.opportunities.forEach(opp => {
        opportunitiesList.innerHTML += createOpportunityHTML(opp);
      });
    } else {
      opportunitiesList.innerHTML = `
        <div class="message message-info">
          No specific opportunities identified. Add an OpenAI API key for detailed analysis.
        </div>
      `;
    }
  }
}

/**
 * Create quick win HTML
 * @param {object} win - Quick win data
 * @returns {string} - HTML string
 */
function createQuickWinHTML(win) {
  return `
    <div class="quick-win">
      <h5>${escapeHtml(win.title)}</h5>
      <p>${escapeHtml(win.description)}</p>
      <small>Effort: ${escapeHtml(win.effort)} | Impact: ${escapeHtml(win.impact)}</small>
    </div>
  `;
}

/**
 * Create opportunity HTML
 * @param {object} opp - Opportunity data
 * @returns {string} - HTML string
 */
function createOpportunityHTML(opp) {
  const priorityClass = opp.priority === 'high' ? 'high-priority' :
                       opp.priority === 'medium' ? 'medium-priority' : '';

  return `
    <div class="opportunity-card ${priorityClass}">
      <h4>
        ${escapeHtml(opp.title)}
        <span class="priority-badge ${opp.priority}">${opp.priority}</span>
        <span class="category-badge">${escapeHtml(opp.category || opp.serviceType || 'general')}</span>
      </h4>
      <p>${escapeHtml(opp.description)}</p>

      ${opp.painPoints?.length > 0 ? `
        <div class="opportunity-section">
          <h5>Pain Points Identified</h5>
          <ul>
            ${opp.painPoints.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${opp.evidence?.length > 0 ? `
        <div class="opportunity-section">
          <h5>Evidence</h5>
          ${opp.evidence.map(e => `<div class="evidence-quote">${escapeHtml(e)}</div>`).join('')}
        </div>
      ` : ''}

      ${opp.solution ? `
        <div class="opportunity-section">
          <h5>Proposed Solution</h5>
          <p>${escapeHtml(opp.solution)}</p>
        </div>
      ` : ''}

      ${opp.valueProposition ? `
        <div class="opportunity-section">
          <h5>Value Proposition</h5>
          <p>${escapeHtml(opp.valueProposition)}</p>
        </div>
      ` : ''}

      ${opp.estimatedImpact ? `
        <div class="opportunity-section">
          <h5>Estimated Impact</h5>
          <p>${escapeHtml(opp.estimatedImpact)}</p>
        </div>
      ` : ''}

      ${opp.targetMembers?.length > 0 ? `
        <div class="opportunity-section">
          <h5>Target Members</h5>
          <div class="target-members">
            ${opp.targetMembers.map(m => `<span class="target-member">${escapeHtml(m)}</span>`).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Display members directory
 * @param {array} members - Member directory
 */
function displayMembers(members) {
  const memberGrid = document.getElementById('memberGrid');
  if (!memberGrid) return;

  // Store for filtering
  window.allMembers = members;

  renderMembers(members);

  // Setup search
  const searchInput = document.getElementById('memberSearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      const filtered = members.filter(m =>
        m.name.toLowerCase().includes(query) ||
        (m.phone && m.phone.includes(query))
      );
      renderMembers(filtered);
    });
  }
}

/**
 * Render members to grid
 * @param {array} members - Members to render
 */
function renderMembers(members) {
  const memberGrid = document.getElementById('memberGrid');
  if (!memberGrid) return;

  memberGrid.innerHTML = members.map(member => createMemberHTML(member)).join('');
}

/**
 * Create member card HTML
 * @param {object} member - Member data
 * @returns {string} - HTML string
 */
function createMemberHTML(member) {
  const engagementClass = (member.engagementLevel || '').toLowerCase().replace(' ', '-');
  const sentimentScore = member.sentiment_score || member.sentimentScore || 0;
  const sentimentClass = sentimentScore > 0.05 ? 'positive' :
                        sentimentScore < -0.05 ? 'negative' : 'neutral';
  const sentimentWidth = Math.abs(sentimentScore) * 100;

  return `
    <div class="member-card">
      <h4>
        ${escapeHtml(member.name)}
        <span class="engagement-badge ${engagementClass}">${escapeHtml(member.engagementLevel || 'Unknown')}</span>
      </h4>
      ${member.phone ? `<div class="phone">${escapeHtml(member.phone)}</div>` : ''}
      <div class="stats">
        <span>${member.messageCount} messages</span>
        <span>Last: ${member.lastActive ? new Date(member.lastActive).toLocaleDateString() : 'N/A'}</span>
      </div>
      ${sentimentScore !== 0 ? `
        <div class="sentiment-bar">
          <div class="fill ${sentimentClass}" style="width: ${sentimentWidth}%"></div>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Display group profile
 * @param {object} profile - Group profile data
 */
function displayGroupProfile(profile) {
  const groupProfile = document.getElementById('groupProfile');
  if (!groupProfile || !profile) return;

  groupProfile.innerHTML = `
    <div class="profile-item">
      <label>Group Type</label>
      <span>${escapeHtml(profile.type || 'Unknown')}</span>
    </div>
    <div class="profile-item">
      <label>Industry</label>
      <span>${escapeHtml(profile.industry || 'Unknown')}</span>
    </div>
    <div class="profile-item">
      <label>Size</label>
      <span>${escapeHtml(profile.size || 'Unknown')}</span>
    </div>
    <div class="profile-item">
      <label>Activity Level</label>
      <span>${escapeHtml(profile.activityLevel || 'Unknown')}</span>
    </div>
    ${profile.primaryTopics ? `
      <div class="profile-item" style="grid-column: span 2;">
        <label>Primary Topics</label>
        <span>${escapeHtml(profile.primaryTopics.join(', '))}</span>
      </div>
    ` : ''}
  `;
}

/**
 * Display NLP insights from Python analysis
 * @param {object} pythonAnalysis - Python NLP analysis results
 */
function displayNLPInsights(pythonAnalysis) {
  const insightsContainer = document.getElementById('nlpInsights');
  if (!insightsContainer) return;

  const { sentiment, topics, keywords, emojis, language, metrics } = pythonAnalysis;

  let html = '<div class="nlp-insights">';

  // Sentiment overview
  if (sentiment?.overall) {
    const compound = sentiment.overall.compound || 0;
    const sentimentLabel = compound > 0.05 ? 'Positive' : compound < -0.05 ? 'Negative' : 'Neutral';
    const sentimentColor = compound > 0.05 ? '#25D366' : compound < -0.05 ? '#FF3B30' : '#FFB800';

    html += `
      <div class="nlp-insight-card">
        <h4>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
            <line x1="9" y1="9" x2="9.01" y2="9"/>
            <line x1="15" y1="9" x2="15.01" y2="9"/>
          </svg>
          Overall Sentiment
        </h4>
        <div class="value" style="color: ${sentimentColor}">${sentimentLabel}</div>
        <small>Score: ${compound.toFixed(2)}</small>
      </div>
    `;
  }

  // Language
  if (language?.primary) {
    html += `
      <div class="nlp-insight-card">
        <h4>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
          Primary Language
        </h4>
        <div class="value">${escapeHtml(language.primary.toUpperCase())}</div>
        ${language.confidence ? `<small>Confidence: ${(language.confidence * 100).toFixed(0)}%</small>` : ''}
      </div>
    `;
  }

  // Message metrics
  if (metrics) {
    html += `
      <div class="nlp-insight-card">
        <h4>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          Avg Response Time
        </h4>
        <div class="value">${formatDuration(metrics.avg_response_time || 0)}</div>
      </div>
    `;
  }

  // Top emojis
  if (emojis?.top_emojis?.length > 0) {
    html += `
      <div class="nlp-insight-card">
        <h4>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
            <line x1="9" y1="9" x2="9.01" y2="9"/>
            <line x1="15" y1="9" x2="15.01" y2="9"/>
          </svg>
          Top Emojis
        </h4>
        <div style="font-size: 1.5rem; display: flex; gap: 8px; flex-wrap: wrap;">
          ${emojis.top_emojis.slice(0, 8).map(e => `<span title="${e.count} uses">${e.emoji}</span>`).join('')}
        </div>
      </div>
    `;
  }

  html += '</div>';

  // Topics
  if (topics?.topics?.length > 0) {
    html += `
      <div class="card" style="margin-top: 16px;">
        <h3>Discovered Topics</h3>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px;">
          ${topics.topics.slice(0, 10).map((t, i) => `
            <span class="topic-tag">
              ${escapeHtml(t.name || `Topic ${i + 1}`)}: ${t.words?.slice(0, 4).join(', ') || ''}
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Keywords
  if (keywords?.keywords?.length > 0) {
    html += `
      <div class="card" style="margin-top: 16px;">
        <h3>Key Terms</h3>
        <div class="keyword-cloud" style="margin-top: 12px;">
          ${keywords.keywords.slice(0, 30).map(k => `
            <span class="keyword">${escapeHtml(k.word || k.keyword)}</span>
          `).join('')}
        </div>
      </div>
    `;
  }

  insightsContainer.innerHTML = html;
  insightsContainer.style.display = 'block';
}

/**
 * Format duration in seconds to readable string
 * @param {number} seconds - Duration in seconds
 * @returns {string} - Formatted duration
 */
function formatDuration(seconds) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

/**
 * Set element text content safely
 * @param {string} id - Element ID
 * @param {string} text - Text content
 */
function setElementText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} - Escaped string
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return str;
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

export default { displayResults };
