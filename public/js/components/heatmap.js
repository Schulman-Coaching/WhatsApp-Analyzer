/**
 * Heatmap Component
 * Activity heatmap showing message patterns by day and hour
 */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

/**
 * Initialize activity heatmap
 * @param {object} activityByDay - Activity data by day of week
 * @param {object} activityByHour - Activity data by hour
 * @param {string} containerId - Container element ID
 */
export function initHeatmap(activityByDay, activityByHour, containerId = 'activityHeatmap') {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Generate sample data if we only have aggregated data
  const heatmapData = generateHeatmapData(activityByDay, activityByHour);

  // Clear previous content
  container.innerHTML = '';

  // Create heatmap grid
  const grid = document.createElement('div');
  grid.className = 'heatmap';
  grid.style.cssText = `
    display: grid;
    grid-template-columns: 60px repeat(7, 1fr);
    gap: 2px;
    font-size: 0.75rem;
    max-width: 100%;
    overflow-x: auto;
  `;

  // Header row with days
  const emptyHeader = document.createElement('div');
  emptyHeader.className = 'heatmap-cell header';
  grid.appendChild(emptyHeader);

  DAYS.forEach(day => {
    const header = document.createElement('div');
    header.className = 'heatmap-cell header';
    header.textContent = day;
    header.style.cssText = `
      text-align: center;
      font-weight: 600;
      padding: 8px 4px;
    `;
    grid.appendChild(header);
  });

  // Find max value for intensity scaling
  let maxValue = 0;
  for (const hour in heatmapData) {
    for (const day in heatmapData[hour]) {
      maxValue = Math.max(maxValue, heatmapData[hour][day] || 0);
    }
  }

  // Data rows
  HOURS.forEach(hour => {
    // Hour label
    const hourLabel = document.createElement('div');
    hourLabel.className = 'heatmap-cell time-label';
    hourLabel.textContent = formatHour(hour);
    hourLabel.style.cssText = `
      text-align: right;
      padding-right: 8px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      color: var(--text-light);
    `;
    grid.appendChild(hourLabel);

    // Day cells
    DAYS.forEach((day, dayIndex) => {
      const value = heatmapData[hour]?.[dayIndex] || 0;
      const intensity = getIntensity(value, maxValue);

      const cell = document.createElement('div');
      cell.className = `heatmap-cell heat-${intensity}`;
      cell.style.cssText = `
        min-width: 32px;
        min-height: 32px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.15s ease;
      `;

      cell.title = `${day} ${formatHour(hour)}: ${value} messages`;

      cell.addEventListener('mouseover', () => {
        cell.style.transform = 'scale(1.1)';
      });
      cell.addEventListener('mouseout', () => {
        cell.style.transform = 'scale(1)';
      });

      grid.appendChild(cell);
    });
  });

  container.appendChild(grid);

  // Add legend
  const legend = createLegend();
  container.appendChild(legend);
}

/**
 * Generate heatmap data from aggregated activity data
 * @param {object} activityByDay - Activity by day
 * @param {object} activityByHour - Activity by hour
 * @returns {object} - Heatmap data structure
 */
function generateHeatmapData(activityByDay, activityByHour) {
  const data = {};

  // Initialize with zeros
  HOURS.forEach(hour => {
    data[hour] = {};
    DAYS.forEach((_, dayIndex) => {
      data[hour][dayIndex] = 0;
    });
  });

  // If we have real data, try to distribute it
  if (activityByHour && activityByDay) {
    const totalByHour = Object.values(activityByHour).reduce((a, b) => a + b, 0) || 1;
    const totalByDay = Object.values(activityByDay).reduce((a, b) => a + b, 0) || 1;

    HOURS.forEach(hour => {
      const hourValue = activityByHour[hour] || activityByHour[hour.toString()] || 0;
      const hourRatio = hourValue / totalByHour;

      DAYS.forEach((day, dayIndex) => {
        const dayKey = day.toLowerCase();
        const dayValue = activityByDay[dayKey] || activityByDay[dayIndex] || activityByDay[day] || 0;
        const dayRatio = dayValue / totalByDay;

        // Distribute value based on both hour and day ratios
        data[hour][dayIndex] = Math.round((hourRatio * dayRatio) * totalByHour * 10);
      });
    });
  }

  return data;
}

/**
 * Get intensity level (0-5) for a value
 * @param {number} value - Cell value
 * @param {number} max - Maximum value
 * @returns {number} - Intensity level 0-5
 */
function getIntensity(value, max) {
  if (value === 0 || max === 0) return 0;

  const ratio = value / max;

  if (ratio > 0.8) return 5;
  if (ratio > 0.6) return 4;
  if (ratio > 0.4) return 3;
  if (ratio > 0.2) return 2;
  if (ratio > 0) return 1;
  return 0;
}

/**
 * Format hour for display
 * @param {number} hour - Hour (0-23)
 * @returns {string} - Formatted hour
 */
function formatHour(hour) {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  if (hour < 12) return `${hour} AM`;
  return `${hour - 12} PM`;
}

/**
 * Create legend for heatmap
 * @returns {HTMLElement} - Legend element
 */
function createLegend() {
  const legend = document.createElement('div');
  legend.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 16px;
    font-size: 0.75rem;
    color: var(--text-light);
  `;

  legend.innerHTML = `
    <span>Less</span>
    <div style="display: flex; gap: 2px;">
      ${[0, 1, 2, 3, 4, 5].map(i => `
        <div class="heat-${i}" style="
          width: 16px;
          height: 16px;
          border-radius: 3px;
        "></div>
      `).join('')}
    </div>
    <span>More</span>
  `;

  return legend;
}

/**
 * Update heatmap for theme change
 * @param {object} activityByDay - Activity by day
 * @param {object} activityByHour - Activity by hour
 * @param {string} containerId - Container element ID
 */
export function updateHeatmapTheme(activityByDay, activityByHour, containerId = 'activityHeatmap') {
  initHeatmap(activityByDay, activityByHour, containerId);
}

export default { initHeatmap, updateHeatmapTheme };
