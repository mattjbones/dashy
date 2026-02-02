/**
 * UsageChart Web Component
 * A Canvas-based area chart for displaying token usage over time
 * with a liquid glass aesthetic
 */

class UsageChart extends HTMLElement {
  static get observedAttributes() {
    return ['title', 'period'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._data = [];
    this._selectedPeriod = '7D';
    this._hoveredPoint = null;
    this._padding = { top: 40, right: 20, bottom: 50, left: 60 };
    this._animationProgress = 0;
    this._animationId = null;
  }

  connectedCallback() {
    this._render();
    this._setupCanvas();
    this._setupEventListeners();
    this._setupResizeObserver();
  }

  disconnectedCallback() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    if (this._animationId) {
      cancelAnimationFrame(this._animationId);
    }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      if (name === 'period') {
        this._selectedPeriod = newValue || '7D';
        this._updatePeriodButtons();
      }
      this._draw();
    }
  }

  get title() {
    return this.getAttribute('title') || 'Usage Chart';
  }

  set title(value) {
    this.setAttribute('title', value);
  }

  get period() {
    return this.getAttribute('period') || '7 days';
  }

  set period(value) {
    this.setAttribute('period', value);
  }

  setData(data) {
    this._data = data || [];
    this._animateIn();
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          --glass-bg: var(--usage-chart-bg, rgba(255, 255, 255, 0.08));
          --glass-border: var(--usage-chart-border, rgba(255, 255, 255, 0.15));
          --glass-shadow: var(--usage-chart-shadow, 0 8px 32px rgba(0, 0, 0, 0.3));
          --glass-blur: var(--usage-chart-blur, 12px);
          --text-primary: var(--usage-chart-text-primary, rgba(255, 255, 255, 0.95));
          --text-secondary: var(--usage-chart-text-secondary, rgba(255, 255, 255, 0.6));
          --gradient-start: var(--usage-chart-gradient-start, rgba(147, 51, 234, 0.6));
          --gradient-end: var(--usage-chart-gradient-end, rgba(236, 72, 153, 0.6));
          --line-color: var(--usage-chart-line, rgba(192, 132, 252, 1));
          --grid-color: var(--usage-chart-grid, rgba(255, 255, 255, 0.08));
          --button-bg: var(--usage-chart-button-bg, rgba(255, 255, 255, 0.1));
          --button-hover: var(--usage-chart-button-hover, rgba(255, 255, 255, 0.15));
          --button-active: var(--usage-chart-button-active, rgba(147, 51, 234, 0.4));

          display: block;
          width: 100%;
          height: 100%;
          min-height: 300px;
        }

        .container {
          position: relative;
          width: 100%;
          height: 100%;
          background: var(--glass-bg);
          backdrop-filter: blur(var(--glass-blur));
          -webkit-backdrop-filter: blur(var(--glass-blur));
          border: 1px solid var(--glass-border);
          border-radius: 16px;
          box-shadow: var(--glass-shadow);
          overflow: hidden;
          box-sizing: border-box;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid var(--glass-border);
        }

        .title-section {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .chart-title {
          font-size: 16px;
          font-weight: 600;
          color: var(--text-primary);
          margin: 0;
        }

        .chart-period {
          font-size: 12px;
          color: var(--text-secondary);
        }

        .period-selector {
          display: flex;
          gap: 4px;
          padding: 4px;
          background: rgba(0, 0, 0, 0.2);
          border-radius: 8px;
        }

        .period-btn {
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 500;
          color: var(--text-secondary);
          background: transparent;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .period-btn:hover {
          background: var(--button-hover);
          color: var(--text-primary);
        }

        .period-btn.active {
          background: var(--button-active);
          color: var(--text-primary);
        }

        .chart-wrapper {
          position: relative;
          width: 100%;
          height: 250px;
          padding: 16px;
          box-sizing: border-box;
        }

        canvas {
          display: block;
          width: 100%;
          height: 100%;
        }

        .tooltip {
          position: absolute;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.15s ease;
          z-index: 10;
        }

        .tooltip.visible {
          opacity: 1;
        }

        .tooltip-content {
          background: rgba(15, 15, 20, 0.95);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid var(--glass-border);
          border-radius: 8px;
          padding: 10px 14px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
        }

        .tooltip-date {
          font-size: 11px;
          color: var(--text-secondary);
          margin-bottom: 4px;
        }

        .tooltip-value {
          font-size: 16px;
          font-weight: 600;
          color: var(--text-primary);
        }

        .tooltip-indicator {
          position: absolute;
          width: 12px;
          height: 12px;
          background: var(--line-color);
          border: 2px solid rgba(255, 255, 255, 0.9);
          border-radius: 50%;
          transform: translate(-50%, -50%);
          box-shadow: 0 0 12px var(--gradient-start);
        }

        .no-data {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          color: var(--text-secondary);
          font-size: 14px;
        }
      </style>

      <div class="container">
        <div class="header">
          <div class="title-section">
            <h3 class="chart-title">${this.title}</h3>
            <span class="chart-period">${this.period}</span>
          </div>
          <div class="period-selector">
            <button class="period-btn" data-period="1D">1D</button>
            <button class="period-btn active" data-period="7D">7D</button>
            <button class="period-btn" data-period="30D">30D</button>
          </div>
        </div>
        <div class="chart-wrapper">
          <canvas></canvas>
          <div class="tooltip">
            <div class="tooltip-indicator"></div>
            <div class="tooltip-content">
              <div class="tooltip-date"></div>
              <div class="tooltip-value"></div>
            </div>
          </div>
          <div class="no-data" style="display: none;">No data available</div>
        </div>
      </div>
    `;
  }

  _setupCanvas() {
    this._canvas = this.shadowRoot.querySelector('canvas');
    this._ctx = this._canvas.getContext('2d');
    this._resizeCanvas();
  }

  _setupEventListeners() {
    const periodBtns = this.shadowRoot.querySelectorAll('.period-btn');
    periodBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        this._selectedPeriod = e.target.dataset.period;
        this._updatePeriodButtons();
        this.dispatchEvent(new CustomEvent('period-change', {
          detail: { period: this._selectedPeriod },
          bubbles: true,
          composed: true
        }));
      });
    });

    this._canvas.addEventListener('mousemove', (e) => this._handleMouseMove(e));
    this._canvas.addEventListener('mouseleave', () => this._handleMouseLeave());
  }

  _setupResizeObserver() {
    this._resizeObserver = new ResizeObserver((entries) => {
      // Only resize if dimensions actually changed
      const entry = entries[0];
      if (entry) {
        const { width, height } = entry.contentRect;
        if (width !== this._lastWidth || height !== this._lastHeight) {
          this._lastWidth = width;
          this._lastHeight = height;
          this._resizeCanvas();
          this._draw();
        }
      }
    });
    this._resizeObserver.observe(this.shadowRoot.querySelector('.chart-wrapper'));
  }

  _resizeCanvas() {
    const wrapper = this.shadowRoot.querySelector('.chart-wrapper');
    const rect = wrapper.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;

    this._canvas.width = rect.width * dpr;
    this._canvas.height = rect.height * dpr;

    this._ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform before scaling
    this._ctx.scale(dpr, dpr);
    this._width = rect.width;
    this._height = rect.height;
  }

  _updatePeriodButtons() {
    const btns = this.shadowRoot.querySelectorAll('.period-btn');
    btns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.period === this._selectedPeriod);
    });
  }

  _animateIn() {
    this._animationProgress = 0;
    const animate = () => {
      this._animationProgress += 0.03;
      if (this._animationProgress >= 1) {
        this._animationProgress = 1;
        this._draw();
        return;
      }
      this._draw();
      this._animationId = requestAnimationFrame(animate);
    };
    animate();
  }

  _draw() {
    if (!this._ctx || !this._width || !this._height) return;

    const ctx = this._ctx;
    const noDataEl = this.shadowRoot.querySelector('.no-data');

    // Clear canvas
    ctx.clearRect(0, 0, this._width, this._height);

    if (!this._data || this._data.length === 0) {
      noDataEl.style.display = 'block';
      return;
    }
    noDataEl.style.display = 'none';

    const chartWidth = this._width - this._padding.left - this._padding.right;
    const chartHeight = this._height - this._padding.top - this._padding.bottom;

    // Calculate data bounds
    const values = this._data.map(d => d.value);
    const minValue = 0;
    const maxValue = Math.max(...values) * 1.1;

    // Draw grid
    this._drawGrid(ctx, chartWidth, chartHeight, minValue, maxValue);

    // Draw area and line
    this._drawChart(ctx, chartWidth, chartHeight, minValue, maxValue);

    // Draw axes labels
    this._drawAxisLabels(ctx, chartWidth, chartHeight, minValue, maxValue);
  }

  _drawGrid(ctx, chartWidth, chartHeight, minValue, maxValue) {
    const gridLines = 5;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;

    // Horizontal grid lines
    for (let i = 0; i <= gridLines; i++) {
      const y = this._padding.top + (chartHeight / gridLines) * i;
      ctx.beginPath();
      ctx.moveTo(this._padding.left, y);
      ctx.lineTo(this._padding.left + chartWidth, y);
      ctx.stroke();
    }

    // Vertical grid lines (one per data point, max 10)
    const step = Math.ceil(this._data.length / 10);
    for (let i = 0; i < this._data.length; i += step) {
      const x = this._padding.left + (chartWidth / (this._data.length - 1)) * i;
      ctx.beginPath();
      ctx.moveTo(x, this._padding.top);
      ctx.lineTo(x, this._padding.top + chartHeight);
      ctx.stroke();
    }
  }

  _drawChart(ctx, chartWidth, chartHeight, minValue, maxValue) {
    if (this._data.length < 2) return;

    const points = this._data.map((d, i) => ({
      x: this._padding.left + (chartWidth / (this._data.length - 1)) * i,
      y: this._padding.top + chartHeight - ((d.value - minValue) / (maxValue - minValue)) * chartHeight * this._animationProgress,
      data: d
    }));

    this._points = points;

    // Create gradient for fill
    const gradient = ctx.createLinearGradient(0, this._padding.top, 0, this._padding.top + chartHeight);
    gradient.addColorStop(0, 'rgba(147, 51, 234, 0.4)');
    gradient.addColorStop(0.5, 'rgba(192, 132, 252, 0.2)');
    gradient.addColorStop(1, 'rgba(236, 72, 153, 0.05)');

    // Draw filled area with bezier curves
    ctx.beginPath();
    ctx.moveTo(points[0].x, this._padding.top + chartHeight);
    ctx.lineTo(points[0].x, points[0].y);

    // Bezier curve through points
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpx = (p0.x + p1.x) / 2;

      ctx.bezierCurveTo(cpx, p0.y, cpx, p1.y, p1.x, p1.y);
    }

    ctx.lineTo(points[points.length - 1].x, this._padding.top + chartHeight);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Draw line with glow effect
    ctx.shadowColor = 'rgba(192, 132, 252, 0.5)';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(192, 132, 252, 1)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpx = (p0.x + p1.x) / 2;

      ctx.bezierCurveTo(cpx, p0.y, cpx, p1.y, p1.x, p1.y);
    }

    ctx.stroke();
    ctx.shadowBlur = 0;

    // Draw data points
    points.forEach((point, i) => {
      const isHovered = this._hoveredPoint === i;
      const radius = isHovered ? 6 : 4;

      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isHovered ? 'rgba(255, 255, 255, 1)' : 'rgba(192, 132, 252, 1)';
      ctx.fill();

      if (isHovered) {
        ctx.strokeStyle = 'rgba(192, 132, 252, 1)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
  }

  _drawAxisLabels(ctx, chartWidth, chartHeight, minValue, maxValue) {
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    // Y-axis labels
    const yLabels = 5;
    for (let i = 0; i <= yLabels; i++) {
      const value = minValue + ((maxValue - minValue) / yLabels) * (yLabels - i);
      const y = this._padding.top + (chartHeight / yLabels) * i;
      ctx.fillText(this._formatValue(value), this._padding.left - 10, y);
    }

    // X-axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const step = Math.ceil(this._data.length / 7);
    for (let i = 0; i < this._data.length; i += step) {
      const x = this._padding.left + (chartWidth / (this._data.length - 1)) * i;
      const label = this._formatDate(this._data[i].date);
      ctx.fillText(label, x, this._padding.top + chartHeight + 10);
    }
  }

  _formatValue(value) {
    if (value >= 1000000) {
      return (value / 1000000).toFixed(1) + 'M';
    }
    if (value >= 1000) {
      return (value / 1000).toFixed(1) + 'K';
    }
    return Math.round(value).toString();
  }

  _formatDate(dateStr) {
    const date = new Date(dateStr);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    return `${month} ${day}`;
  }

  _handleMouseMove(e) {
    if (!this._points || this._points.length === 0) return;

    const rect = this._canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Find closest point
    let closestIndex = -1;
    let closestDist = Infinity;

    this._points.forEach((point, i) => {
      const dist = Math.abs(point.x - x);
      if (dist < closestDist && dist < 30) {
        closestDist = dist;
        closestIndex = i;
      }
    });

    if (closestIndex !== this._hoveredPoint) {
      this._hoveredPoint = closestIndex;
      this._draw();
      this._updateTooltip(closestIndex, e.clientX, e.clientY);
    } else if (closestIndex >= 0) {
      this._updateTooltipPosition(e.clientX, e.clientY);
    }
  }

  _handleMouseLeave() {
    this._hoveredPoint = null;
    this._draw();

    const tooltip = this.shadowRoot.querySelector('.tooltip');
    tooltip.classList.remove('visible');
  }

  _updateTooltip(index, clientX, clientY) {
    const tooltip = this.shadowRoot.querySelector('.tooltip');
    const tooltipDate = tooltip.querySelector('.tooltip-date');
    const tooltipValue = tooltip.querySelector('.tooltip-value');
    const indicator = tooltip.querySelector('.tooltip-indicator');

    if (index < 0) {
      tooltip.classList.remove('visible');
      return;
    }

    const point = this._points[index];
    const data = this._data[index];

    tooltipDate.textContent = new Date(data.date).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
    tooltipValue.textContent = this._formatValue(data.value) + ' tokens';

    // Position indicator
    indicator.style.left = point.x + 'px';
    indicator.style.top = point.y + 'px';

    this._updateTooltipPosition(clientX, clientY);
    tooltip.classList.add('visible');
  }

  _updateTooltipPosition(clientX, clientY) {
    const tooltip = this.shadowRoot.querySelector('.tooltip');
    const content = tooltip.querySelector('.tooltip-content');
    const rect = this._canvas.getBoundingClientRect();
    const containerRect = this.shadowRoot.querySelector('.chart-wrapper').getBoundingClientRect();

    const x = clientX - containerRect.left;
    const y = clientY - containerRect.top;

    // Position tooltip above and to the right of cursor
    let tooltipX = x + 15;
    let tooltipY = y - 60;

    // Adjust if tooltip would go off screen
    const contentRect = content.getBoundingClientRect();
    if (tooltipX + contentRect.width > containerRect.width) {
      tooltipX = x - contentRect.width - 15;
    }
    if (tooltipY < 0) {
      tooltipY = y + 20;
    }

    content.style.transform = `translate(${tooltipX}px, ${tooltipY}px)`;
  }
}

customElements.define('usage-chart', UsageChart);

export default UsageChart;
