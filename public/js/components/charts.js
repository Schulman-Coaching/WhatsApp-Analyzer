/**
 * Charts Component
 * Chart.js visualizations for analysis data
 */

// Chart instances storage
const chartInstances = {};

/**
 * Initialize all charts
 * @param {object} data - Analysis data with visualization data
 */
export function initCharts(data) {
  if (!data.visualizationData && !data.pythonAnalysis) {
    console.log('No visualization data available');
    return;
  }

  const vizData = data.visualizationData || {};
  const pythonData = data.pythonAnalysis || {};

  // Destroy existing charts
  destroyAllCharts();

  // Create charts
  if (vizData.sentimentTimeline || pythonData.sentiment?.timeline) {
    createSentimentChart(vizData.sentimentTimeline || pythonData.sentiment?.timeline);
  }

  if (vizData.activityByHour || pythonData.metrics?.activity_by_hour) {
    createActivityByHourChart(vizData.activityByHour || pythonData.metrics?.activity_by_hour);
  }

  if (pythonData.topics?.topics) {
    createTopicsChart(pythonData.topics.topics);
  }

  if (data.memberDirectory) {
    createEngagementChart(data.memberDirectory);
  }

  if (pythonData.sentiment?.distribution) {
    createSentimentDistributionChart(pythonData.sentiment.distribution);
  }
}

/**
 * Destroy all chart instances
 */
function destroyAllCharts() {
  for (const key in chartInstances) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      delete chartInstances[key];
    }
  }
}

/**
 * Create sentiment timeline chart
 * @param {array} timeline - Sentiment data over time
 */
function createSentimentChart(timeline) {
  const canvas = document.getElementById('sentimentChart');
  if (!canvas || !timeline || timeline.length === 0) return;

  const ctx = canvas.getContext('2d');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Sort by date
  const sorted = [...timeline].sort((a, b) => new Date(a.date) - new Date(b.date));

  chartInstances.sentiment = new Chart(ctx, {
    type: 'line',
    data: {
      labels: sorted.map(d => formatDate(d.date)),
      datasets: [
        {
          label: 'Positive',
          data: sorted.map(d => d.positive || d.pos || 0),
          borderColor: '#25D366',
          backgroundColor: 'rgba(37, 211, 102, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Negative',
          data: sorted.map(d => d.negative || d.neg || 0),
          borderColor: '#FF3B30',
          backgroundColor: 'rgba(255, 59, 48, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Neutral',
          data: sorted.map(d => d.neutral || d.neu || 0),
          borderColor: '#FFB800',
          backgroundColor: 'rgba(255, 184, 0, 0.1)',
          fill: true,
          tension: 0.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: isDark ? '#e9edef' : '#1a1a1a',
          },
        },
        title: {
          display: false,
        },
      },
      scales: {
        x: {
          grid: {
            color: isDark ? '#2a3942' : '#e9edef',
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
          },
        },
        y: {
          beginAtZero: true,
          max: 1,
          grid: {
            color: isDark ? '#2a3942' : '#e9edef',
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
          },
        },
      },
    },
  });
}

/**
 * Create activity by hour chart
 * @param {object} activityByHour - Activity data by hour
 */
function createActivityByHourChart(activityByHour) {
  const canvas = document.getElementById('activityHourChart');
  if (!canvas || !activityByHour) return;

  const ctx = canvas.getContext('2d');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Ensure all 24 hours are represented
  const hours = [];
  const counts = [];
  for (let i = 0; i < 24; i++) {
    hours.push(`${i.toString().padStart(2, '0')}:00`);
    counts.push(activityByHour[i] || activityByHour[i.toString()] || 0);
  }

  chartInstances.activityHour = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: hours,
      datasets: [{
        label: 'Messages',
        data: counts,
        backgroundColor: 'rgba(52, 183, 241, 0.7)',
        borderColor: '#34B7F1',
        borderWidth: 1,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
            maxRotation: 45,
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            color: isDark ? '#2a3942' : '#e9edef',
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
          },
        },
      },
    },
  });
}

/**
 * Create topics chart
 * @param {array} topics - Topic data
 */
function createTopicsChart(topics) {
  const canvas = document.getElementById('topicsChart');
  if (!canvas || !topics || topics.length === 0) return;

  const ctx = canvas.getContext('2d');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Take top 8 topics
  const topTopics = topics.slice(0, 8);

  const colors = [
    '#25D366', '#34B7F1', '#075E54', '#128C7E',
    '#FFB800', '#FF3B30', '#8B5CF6', '#EC4899',
  ];

  chartInstances.topics = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: topTopics.map((t, i) => t.name || `Topic ${i + 1}`),
      datasets: [{
        data: topTopics.map(t => t.weight || t.score || 1),
        backgroundColor: colors.slice(0, topTopics.length),
        borderColor: isDark ? '#202c33' : '#ffffff',
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: isDark ? '#e9edef' : '#1a1a1a',
            padding: 12,
          },
        },
      },
    },
  });
}

/**
 * Create member engagement chart
 * @param {array} members - Member directory
 */
function createEngagementChart(members) {
  const canvas = document.getElementById('engagementChart');
  if (!canvas || !members) return;

  const ctx = canvas.getContext('2d');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Take top 15 members by message count
  const topMembers = members.slice(0, 15);

  chartInstances.engagement = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: topMembers.map(m => truncateName(m.name, 15)),
      datasets: [{
        label: 'Messages',
        data: topMembers.map(m => m.messageCount),
        backgroundColor: 'rgba(37, 211, 102, 0.7)',
        borderColor: '#25D366',
        borderWidth: 1,
        borderRadius: 4,
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: {
            color: isDark ? '#2a3942' : '#e9edef',
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
          },
        },
        y: {
          grid: {
            display: false,
          },
          ticks: {
            color: isDark ? '#aebac1' : '#667781',
          },
        },
      },
    },
  });
}

/**
 * Create sentiment distribution chart
 * @param {object} distribution - Sentiment distribution data
 */
function createSentimentDistributionChart(distribution) {
  const canvas = document.getElementById('sentimentDistChart');
  if (!canvas || !distribution) return;

  const ctx = canvas.getContext('2d');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  chartInstances.sentimentDist = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['Positive', 'Neutral', 'Negative'],
      datasets: [{
        data: [
          distribution.positive || 0,
          distribution.neutral || 0,
          distribution.negative || 0,
        ],
        backgroundColor: ['#25D366', '#FFB800', '#FF3B30'],
        borderColor: isDark ? '#202c33' : '#ffffff',
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: isDark ? '#e9edef' : '#1a1a1a',
          },
        },
      },
    },
  });
}

/**
 * Format date for display
 * @param {string} dateStr - Date string
 * @returns {string} - Formatted date
 */
function formatDate(dateStr) {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

/**
 * Truncate name for display
 * @param {string} name - Full name
 * @param {number} maxLength - Maximum length
 * @returns {string} - Truncated name
 */
function truncateName(name, maxLength) {
  if (name.length <= maxLength) return name;
  return name.substring(0, maxLength - 3) + '...';
}

/**
 * Update charts for theme change
 */
export function updateChartsTheme() {
  // Re-initialize charts with current data
  const { analysisData } = window.appState || {};
  if (analysisData) {
    initCharts(analysisData);
  }
}

export default { initCharts, updateChartsTheme };
