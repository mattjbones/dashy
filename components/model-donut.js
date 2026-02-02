/**
 * ModelDonut Web Component
 * An SVG donut chart with liquid glass aesthetic for displaying model distribution
 */
class ModelDonut extends HTMLElement {
  static get observedAttributes() {
    return ['title'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._data = [];
    this._segments = [];
    this._hoveredIndex = null;
    this._animationProgress = 0;
    this._animationFrame = null;

    // Default colors for Claude models
    this._defaultColors = {
      'opus': '#a855f7',
      'sonnet': '#3b82f6',
      'haiku': '#ec4899'
    };

    // Fallback colors for unknown models
    this._fallbackColors = [
      '#10b981', // emerald
      '#f59e0b', // amber
      '#ef4444', // red
      '#06b6d4', // cyan
      '#8b5cf6', // violet
      '#f97316'  // orange
    ];
  }

  connectedCallback() {
    this._render();
  }

  disconnectedCallback() {
    if (this._animationFrame) {
      cancelAnimationFrame(this._animationFrame);
    }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this._render();
    }
  }

  get title() {
    return this.getAttribute('title') || 'Model Distribution';
  }

  set title(value) {
    this.setAttribute('title', value);
  }

  /**
   * Set chart data
   * @param {Array<{label: string, value: number, color?: string}>} data
   */
  setData(data) {
    this._data = data.map((item, index) => ({
      ...item,
      color: item.color || this._getDefaultColor(item.label, index)
    }));
    this._calculateSegments();
    this._animateIn();
  }

  _getDefaultColor(label, index) {
    const lowerLabel = label.toLowerCase();
    for (const [key, color] of Object.entries(this._defaultColors)) {
      if (lowerLabel.includes(key)) {
        return color;
      }
    }
    return this._fallbackColors[index % this._fallbackColors.length];
  }

  _calculateSegments() {
    const total = this._data.reduce((sum, item) => sum + item.value, 0);
    let currentAngle = -90; // Start from top

    this._segments = this._data.map((item, index) => {
      const percentage = total > 0 ? (item.value / total) * 100 : 0;
      const angle = (percentage / 100) * 360;
      const segment = {
        ...item,
        percentage,
        startAngle: currentAngle,
        endAngle: currentAngle + angle,
        index
      };
      currentAngle += angle;
      return segment;
    });

    this._total = total;
  }

  _animateIn() {
    this._animationProgress = 0;
    const duration = 800;
    const startTime = performance.now();

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      this._animationProgress = Math.min(elapsed / duration, 1);

      // Easing function (ease-out cubic)
      this._animationProgress = 1 - Math.pow(1 - this._animationProgress, 3);

      this._render();

      if (this._animationProgress < 1) {
        this._animationFrame = requestAnimationFrame(animate);
      }
    };

    if (this._animationFrame) {
      cancelAnimationFrame(this._animationFrame);
    }
    this._animationFrame = requestAnimationFrame(animate);
  }

  _polarToCartesian(cx, cy, radius, angleInDegrees) {
    const angleInRadians = (angleInDegrees * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(angleInRadians),
      y: cy + radius * Math.sin(angleInRadians)
    };
  }

  _describeArc(cx, cy, outerRadius, innerRadius, startAngle, endAngle) {
    // Apply animation progress
    const animatedEndAngle = startAngle + (endAngle - startAngle) * this._animationProgress;

    const outerStart = this._polarToCartesian(cx, cy, outerRadius, startAngle);
    const outerEnd = this._polarToCartesian(cx, cy, outerRadius, animatedEndAngle);
    const innerStart = this._polarToCartesian(cx, cy, innerRadius, animatedEndAngle);
    const innerEnd = this._polarToCartesian(cx, cy, innerRadius, startAngle);

    const largeArcFlag = animatedEndAngle - startAngle > 180 ? 1 : 0;

    return [
      'M', outerStart.x, outerStart.y,
      'A', outerRadius, outerRadius, 0, largeArcFlag, 1, outerEnd.x, outerEnd.y,
      'L', innerStart.x, innerStart.y,
      'A', innerRadius, innerRadius, 0, largeArcFlag, 0, innerEnd.x, innerEnd.y,
      'Z'
    ].join(' ');
  }

  _formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toLocaleString();
  }

  _handleSegmentHover(index) {
    this._hoveredIndex = index;
    this._render();
  }

  _handleSegmentLeave() {
    this._hoveredIndex = null;
    this._render();
  }

  _render() {
    const size = 280;
    const cx = size / 2;
    const cy = size / 2;
    const outerRadius = 100;
    const innerRadius = 60;
    const hoverScale = 1.05;

    const hoveredSegment = this._hoveredIndex !== null ? this._segments[this._hoveredIndex] : null;
    const centerLabel = hoveredSegment ? hoveredSegment.label : 'Total';
    const centerValue = hoveredSegment ? this._formatNumber(hoveredSegment.value) : this._formatNumber(this._total || 0);
    const centerPercent = hoveredSegment ? `${hoveredSegment.percentage.toFixed(1)}%` : '';

    const gradientDefs = this._segments.map((segment, i) => `
      <linearGradient id="gradient-${i}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color: ${segment.color}; stop-opacity: 1" />
        <stop offset="50%" style="stop-color: ${segment.color}; stop-opacity: 0.85" />
        <stop offset="100%" style="stop-color: ${this._lightenColor(segment.color, 20)}; stop-opacity: 1" />
      </linearGradient>
      <linearGradient id="gradient-hover-${i}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color: ${this._lightenColor(segment.color, 15)}; stop-opacity: 1" />
        <stop offset="100%" style="stop-color: ${this._lightenColor(segment.color, 30)}; stop-opacity: 1" />
      </linearGradient>
    `).join('');

    const segmentPaths = this._segments.map((segment, i) => {
      const isHovered = this._hoveredIndex === i;
      const scale = isHovered ? hoverScale : 1;
      const transform = isHovered ? `transform="scale(${scale})" transform-origin="${cx}px ${cy}px"` : '';
      const path = this._describeArc(cx, cy, outerRadius, innerRadius, segment.startAngle, segment.endAngle);

      return `
        <path
          d="${path}"
          fill="url(#gradient${isHovered ? '-hover' : ''}-${i})"
          ${transform}
          class="segment ${isHovered ? 'hovered' : ''}"
          data-index="${i}"
          style="filter: ${isHovered ? 'drop-shadow(0 4px 12px ' + segment.color + '80)' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))'}"
        />
      `;
    }).join('');

    const legendItems = this._segments.map((segment, i) => `
      <div class="legend-item ${this._hoveredIndex === i ? 'active' : ''}" data-index="${i}">
        <span class="legend-color" style="background: linear-gradient(135deg, ${segment.color}, ${this._lightenColor(segment.color, 20)})"></span>
        <span class="legend-label">${segment.label}</span>
        <span class="legend-value">${segment.percentage.toFixed(1)}%</span>
      </div>
    `).join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .container {
          background: var(--glass-bg, linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.05)));
          backdrop-filter: var(--glass-blur, blur(20px));
          -webkit-backdrop-filter: var(--glass-blur, blur(20px));
          border: var(--glass-border, 1px solid rgba(255,255,255,0.18));
          box-shadow: var(--glass-shadow, 0 8px 32px rgba(0,0,0,0.1));
          border-radius: 20px;
          padding: 24px;
          box-sizing: border-box;
        }

        .title {
          font-size: 18px;
          font-weight: 600;
          color: var(--text-primary, #1f2937);
          margin: 0 0 20px 0;
          text-align: center;
        }

        .chart-wrapper {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }

        @media (min-width: 500px) {
          .chart-wrapper {
            flex-direction: row;
            justify-content: center;
          }
        }

        .svg-container {
          position: relative;
          width: ${size}px;
          height: ${size}px;
          flex-shrink: 0;
        }

        svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }

        .segment {
          cursor: pointer;
          transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), filter 0.3s ease;
        }

        .segment:hover {
          transform: scale(1.05);
        }

        .center-text {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          text-align: center;
          pointer-events: none;
        }

        .center-label {
          font-size: 14px;
          color: var(--text-secondary, #6b7280);
          margin-bottom: 4px;
        }

        .center-value {
          font-size: 28px;
          font-weight: 700;
          color: var(--text-primary, #1f2937);
          line-height: 1;
        }

        .center-percent {
          font-size: 14px;
          color: var(--text-accent, #a855f7);
          margin-top: 4px;
          font-weight: 500;
        }

        .legend {
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 160px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 10px;
          cursor: pointer;
          transition: all 0.2s ease;
          background: rgba(255,255,255,0.05);
        }

        .legend-item:hover,
        .legend-item.active {
          background: rgba(255,255,255,0.15);
          transform: translateX(4px);
        }

        .legend-color {
          width: 14px;
          height: 14px;
          border-radius: 4px;
          flex-shrink: 0;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .legend-label {
          flex: 1;
          font-size: 14px;
          color: var(--text-primary, #1f2937);
          font-weight: 500;
        }

        .legend-value {
          font-size: 14px;
          color: var(--text-secondary, #6b7280);
          font-weight: 600;
        }

        .tooltip {
          position: absolute;
          background: rgba(0,0,0,0.85);
          color: white;
          padding: 10px 14px;
          border-radius: 8px;
          font-size: 13px;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.2s ease;
          z-index: 100;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }

        .tooltip.visible {
          opacity: 1;
        }

        .tooltip-label {
          font-weight: 600;
          margin-bottom: 4px;
        }

        .tooltip-value {
          color: rgba(255,255,255,0.8);
        }

        .empty-state {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 200px;
          color: var(--text-secondary, #6b7280);
          font-size: 14px;
        }

        /* Glass shine effect */
        .container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          border-radius: 20px 20px 0 0;
        }
      </style>

      <div class="container">
        <h2 class="title">${this.title}</h2>

        ${this._segments.length === 0 ? `
          <div class="empty-state">No data available</div>
        ` : `
          <div class="chart-wrapper">
            <div class="svg-container">
              <svg viewBox="0 0 ${size} ${size}">
                <defs>
                  ${gradientDefs}
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>

                <!-- Background circle for glass effect -->
                <circle
                  cx="${cx}"
                  cy="${cy}"
                  r="${innerRadius - 5}"
                  fill="rgba(255,255,255,0.03)"
                />

                <!-- Donut segments -->
                <g class="segments">
                  ${segmentPaths}
                </g>
              </svg>

              <div class="center-text">
                <div class="center-label">${centerLabel}</div>
                <div class="center-value">${centerValue}</div>
                ${centerPercent ? `<div class="center-percent">${centerPercent}</div>` : ''}
              </div>

              <div class="tooltip" id="tooltip">
                <div class="tooltip-label"></div>
                <div class="tooltip-value"></div>
              </div>
            </div>

            <div class="legend">
              ${legendItems}
            </div>
          </div>
        `}
      </div>
    `;

    this._attachEventListeners();
  }

  _attachEventListeners() {
    // Segment hover events
    const segments = this.shadowRoot.querySelectorAll('.segment');
    segments.forEach(segment => {
      segment.addEventListener('mouseenter', (e) => {
        const index = parseInt(e.target.dataset.index);
        this._handleSegmentHover(index);
        this._showTooltip(e, index);
      });
      segment.addEventListener('mousemove', (e) => {
        this._moveTooltip(e);
      });
      segment.addEventListener('mouseleave', () => {
        this._handleSegmentLeave();
        this._hideTooltip();
      });
    });

    // Legend hover events
    const legendItems = this.shadowRoot.querySelectorAll('.legend-item');
    legendItems.forEach(item => {
      item.addEventListener('mouseenter', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        this._handleSegmentHover(index);
      });
      item.addEventListener('mouseleave', () => {
        this._handleSegmentLeave();
      });
    });
  }

  _showTooltip(event, index) {
    const tooltip = this.shadowRoot.getElementById('tooltip');
    if (!tooltip || !this._segments[index]) return;

    const segment = this._segments[index];
    tooltip.querySelector('.tooltip-label').textContent = segment.label;
    tooltip.querySelector('.tooltip-value').textContent =
      `${this._formatNumber(segment.value)} (${segment.percentage.toFixed(1)}%)`;
    tooltip.classList.add('visible');
    this._moveTooltip(event);
  }

  _moveTooltip(event) {
    const tooltip = this.shadowRoot.getElementById('tooltip');
    if (!tooltip) return;

    const container = this.shadowRoot.querySelector('.svg-container');
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left + 15;
    const y = event.clientY - rect.top - 10;

    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }

  _hideTooltip() {
    const tooltip = this.shadowRoot.getElementById('tooltip');
    if (tooltip) {
      tooltip.classList.remove('visible');
    }
  }

  _lightenColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, (num >> 16) + amt);
    const G = Math.min(255, ((num >> 8) & 0x00FF) + amt);
    const B = Math.min(255, (num & 0x0000FF) + amt);
    return `#${(1 << 24 | R << 16 | G << 8 | B).toString(16).slice(1)}`;
  }
}

// Register the custom element
customElements.define('model-donut', ModelDonut);

export default ModelDonut;
