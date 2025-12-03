/**
 * Word Cloud Component
 * Generates word clouds from keyword data using d3-cloud
 */

let cloudInstance = null;

/**
 * Initialize word cloud
 * @param {array} keywords - Array of keyword objects with word and weight/count
 * @param {string} containerId - Container element ID
 */
export function initWordCloud(keywords, containerId = 'wordcloudContainer') {
  const container = document.getElementById(containerId);
  if (!container || !keywords || keywords.length === 0) {
    console.log('No keywords available for word cloud');
    return;
  }

  // Clear previous content
  container.innerHTML = '';

  // Check if d3 and d3.layout.cloud are available
  if (typeof d3 === 'undefined') {
    console.log('d3 not loaded, creating simple word cloud');
    createSimpleWordCloud(keywords, container);
    return;
  }

  // Use d3-cloud if available
  if (d3.layout && d3.layout.cloud) {
    createD3WordCloud(keywords, container);
  } else {
    createSimpleWordCloud(keywords, container);
  }
}

/**
 * Create a d3-cloud word cloud
 * @param {array} keywords - Keywords array
 * @param {HTMLElement} container - Container element
 */
function createD3WordCloud(keywords, container) {
  const width = container.clientWidth || 600;
  const height = container.clientHeight || 400;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Normalize weights
  const maxWeight = Math.max(...keywords.map(k => k.weight || k.count || k.score || 1));
  const minWeight = Math.min(...keywords.map(k => k.weight || k.count || k.score || 1));

  const words = keywords.slice(0, 100).map(k => ({
    text: k.word || k.keyword || k.text,
    size: normalize(k.weight || k.count || k.score || 1, minWeight, maxWeight, 12, 64),
    weight: k.weight || k.count || k.score || 1,
  }));

  const colors = [
    '#25D366', '#128C7E', '#075E54', '#34B7F1',
    '#FFB800', '#8B5CF6', '#EC4899', '#06B6D4',
  ];

  const layout = d3.layout.cloud()
    .size([width, height])
    .words(words)
    .padding(5)
    .rotate(() => ~~(Math.random() * 2) * 90)
    .font('Inter, sans-serif')
    .fontSize(d => d.size)
    .on('end', draw);

  layout.start();

  function draw(words) {
    d3.select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${width / 2},${height / 2})`)
      .selectAll('text')
      .data(words)
      .enter()
      .append('text')
      .style('font-size', d => `${d.size}px`)
      .style('font-family', 'Inter, sans-serif')
      .style('font-weight', d => d.size > 30 ? '600' : '400')
      .style('fill', (d, i) => colors[i % colors.length])
      .attr('text-anchor', 'middle')
      .attr('transform', d => `translate(${d.x},${d.y})rotate(${d.rotate})`)
      .text(d => d.text)
      .style('cursor', 'pointer')
      .on('mouseover', function() {
        d3.select(this).style('opacity', 0.7);
      })
      .on('mouseout', function() {
        d3.select(this).style('opacity', 1);
      });
  }
}

/**
 * Create a simple CSS-based word cloud (fallback)
 * @param {array} keywords - Keywords array
 * @param {HTMLElement} container - Container element
 */
function createSimpleWordCloud(keywords, container) {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  // Normalize weights
  const maxWeight = Math.max(...keywords.map(k => k.weight || k.count || k.score || 1));
  const minWeight = Math.min(...keywords.map(k => k.weight || k.count || k.score || 1));

  const colors = [
    '#25D366', '#128C7E', '#075E54', '#34B7F1',
    '#FFB800', '#8B5CF6', '#EC4899', '#06B6D4',
  ];

  const cloudDiv = document.createElement('div');
  cloudDiv.className = 'simple-wordcloud';
  cloudDiv.style.cssText = `
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px;
    padding: 16px;
    height: 100%;
  `;

  keywords.slice(0, 50).forEach((k, i) => {
    const word = k.word || k.keyword || k.text;
    const weight = k.weight || k.count || k.score || 1;
    const fontSize = normalize(weight, minWeight, maxWeight, 14, 48);

    const span = document.createElement('span');
    span.textContent = word;
    span.style.cssText = `
      font-size: ${fontSize}px;
      font-weight: ${fontSize > 28 ? '600' : '400'};
      color: ${colors[i % colors.length]};
      cursor: pointer;
      transition: opacity 0.2s;
      line-height: 1.2;
    `;

    span.addEventListener('mouseover', () => {
      span.style.opacity = '0.7';
    });
    span.addEventListener('mouseout', () => {
      span.style.opacity = '1';
    });

    cloudDiv.appendChild(span);
  });

  container.appendChild(cloudDiv);
}

/**
 * Normalize value to a range
 * @param {number} value - Value to normalize
 * @param {number} min - Input minimum
 * @param {number} max - Input maximum
 * @param {number} newMin - Output minimum
 * @param {number} newMax - Output maximum
 * @returns {number} - Normalized value
 */
function normalize(value, min, max, newMin, newMax) {
  if (max === min) return (newMax + newMin) / 2;
  return ((value - min) / (max - min)) * (newMax - newMin) + newMin;
}

/**
 * Update word cloud for theme change
 * @param {array} keywords - Keywords array
 * @param {string} containerId - Container element ID
 */
export function updateWordCloudTheme(keywords, containerId = 'wordcloudContainer') {
  initWordCloud(keywords, containerId);
}

export default { initWordCloud, updateWordCloudTheme };
