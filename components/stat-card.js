/**
 * StatCard Web Component
 * A reusable stat card for displaying metrics with a liquid glass aesthetic
 *
 * @example
 * <stat-card title="Total Tokens" value="1200000" trend="+12%"></stat-card>
 * <stat-card title="Revenue" value="45000" trend="-5%" icon="dollar"></stat-card>
 */
class StatCard extends HTMLElement {
    static get observedAttributes() {
        return ['title', 'value', 'trend', 'icon', 'prefix'];
    }

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
        this.render();
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue !== newValue) {
            this.render();
        }
    }

    /**
     * Format large numbers with K/M/B suffixes
     * @param {number|string} num - The number to format
     * @returns {string} Formatted number string
     */
    formatNumber(num) {
        const value = parseFloat(num);
        if (isNaN(value)) return num;

        const absValue = Math.abs(value);

        if (absValue >= 1e9) {
            return (value / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
        }
        if (absValue >= 1e6) {
            return (value / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
        }
        if (absValue >= 1e3) {
            return (value / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
        }

        return value.toLocaleString();
    }

    /**
     * Determine if trend is positive, negative, or neutral
     * @param {string} trend - The trend string (e.g., "+12%", "-5%")
     * @returns {string} 'positive', 'negative', or 'neutral'
     */
    getTrendDirection(trend) {
        if (!trend) return 'neutral';
        const trimmed = trend.trim();
        if (trimmed.startsWith('+') || (parseFloat(trimmed) > 0 && !trimmed.startsWith('-'))) {
            return 'positive';
        }
        if (trimmed.startsWith('-') || parseFloat(trimmed) < 0) {
            return 'negative';
        }
        return 'neutral';
    }

    /**
     * Get SVG icon markup based on icon name
     * @param {string} iconName - Name of the icon
     * @returns {string} SVG markup
     */
    getIcon(iconName) {
        const icons = {
            'chart': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>`,
            'users': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>`,
            'dollar': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="1" x2="12" y2="23"></line>
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
            </svg>`,
            'activity': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
            </svg>`,
            'zap': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>`,
            'database': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
            </svg>`,
            'cpu': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect>
                <rect x="9" y="9" width="6" height="6"></rect>
                <line x1="9" y1="1" x2="9" y2="4"></line>
                <line x1="15" y1="1" x2="15" y2="4"></line>
                <line x1="9" y1="20" x2="9" y2="23"></line>
                <line x1="15" y1="20" x2="15" y2="23"></line>
                <line x1="20" y1="9" x2="23" y2="9"></line>
                <line x1="20" y1="14" x2="23" y2="14"></line>
                <line x1="1" y1="9" x2="4" y2="9"></line>
                <line x1="1" y1="14" x2="4" y2="14"></line>
            </svg>`,
            'clock': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
            </svg>`,
            'calendar': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>`,
            'trending-up': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
                <polyline points="17 6 23 6 23 12"></polyline>
            </svg>`,
            'trending-down': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 18 13.5 8.5 8.5 13.5 1 6"></polyline>
                <polyline points="17 18 23 18 23 12"></polyline>
            </svg>`,
            'token': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M12 6v12"></path>
                <path d="M8 10h8"></path>
                <path d="M8 14h8"></path>
            </svg>`,
            'default': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="3" y1="9" x2="21" y2="9"></line>
                <line x1="9" y1="21" x2="9" y2="9"></line>
            </svg>`
        };

        return icons[iconName] || icons['default'];
    }

    /**
     * Get the trend arrow SVG
     * @param {string} direction - 'positive', 'negative', or 'neutral'
     * @returns {string} SVG markup
     */
    getTrendArrow(direction) {
        if (direction === 'positive') {
            return `<svg class="trend-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="18 15 12 9 6 15"></polyline>
            </svg>`;
        }
        if (direction === 'negative') {
            return `<svg class="trend-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 12 15 18 9"></polyline>
            </svg>`;
        }
        return '';
    }

    render() {
        const title = this.getAttribute('title') || '';
        const value = this.getAttribute('value') || '0';
        const trend = this.getAttribute('trend') || '';
        const icon = this.getAttribute('icon');
        const prefix = this.getAttribute('prefix') || '';

        const trendDirection = this.getTrendDirection(trend);
        const formattedValue = prefix + this.formatNumber(value);

        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                }

                .stat-card {
                    /* Glass morphism effect */
                    background: var(--glass-bg, rgba(255, 255, 255, 0.12));
                    backdrop-filter: var(--glass-blur, blur(20px));
                    -webkit-backdrop-filter: var(--glass-blur, blur(20px));
                    border: var(--glass-border, 1px solid rgba(255, 255, 255, 0.2));
                    border-radius: var(--radius-lg, 16px);
                    box-shadow: var(--glass-shadow, 0 8px 32px rgba(0, 0, 0, 0.15));

                    /* Layout */
                    padding: var(--spacing-lg, 1.5rem);
                    display: flex;
                    align-items: flex-start;
                    gap: var(--spacing-md, 1rem);

                    /* Animation */
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    cursor: default;
                    position: relative;
                    overflow: hidden;
                }

                .stat-card::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: linear-gradient(
                        135deg,
                        rgba(255, 255, 255, 0.1) 0%,
                        rgba(255, 255, 255, 0) 50%,
                        rgba(255, 255, 255, 0.05) 100%
                    );
                    pointer-events: none;
                }

                .stat-card:hover {
                    background: var(--glass-bg-hover, rgba(255, 255, 255, 0.18));
                    border: var(--glass-border-hover, 1px solid rgba(255, 255, 255, 0.35));
                    box-shadow: var(--glass-shadow-hover, 0 12px 40px rgba(0, 0, 0, 0.2));
                    transform: translateY(-4px);
                }

                .icon-container {
                    flex-shrink: 0;
                    width: 48px;
                    height: 48px;
                    border-radius: var(--radius-md, 12px);
                    background: linear-gradient(135deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.05) 100%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid rgba(255, 255, 255, 0.1);
                }

                .icon-container svg {
                    width: 24px;
                    height: 24px;
                    color: var(--text-secondary, rgba(255, 255, 255, 0.7));
                }

                .content {
                    flex: 1;
                    min-width: 0;
                    display: flex;
                    flex-direction: column;
                    gap: var(--spacing-xs, 0.5rem);
                }

                .title {
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--text-secondary, rgba(255, 255, 255, 0.7));
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    margin: 0;
                    line-height: 1.2;
                }

                .value-row {
                    display: flex;
                    align-items: baseline;
                    gap: var(--spacing-sm, 0.75rem);
                    flex-wrap: wrap;
                }

                .value {
                    font-size: 2rem;
                    font-weight: 700;
                    color: var(--text-primary, rgba(255, 255, 255, 0.95));
                    line-height: 1;
                    margin: 0;
                    letter-spacing: -0.02em;
                }

                .trend {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.25rem;
                    font-size: 0.875rem;
                    font-weight: 600;
                    padding: 0.25rem 0.5rem;
                    border-radius: var(--radius-sm, 8px);
                    line-height: 1;
                }

                .trend.positive {
                    color: var(--accent-green, #10b981);
                    background: rgba(16, 185, 129, 0.15);
                }

                .trend.negative {
                    color: var(--accent-pink, #ec4899);
                    background: rgba(236, 72, 153, 0.15);
                }

                .trend.neutral {
                    color: var(--text-muted, rgba(255, 255, 255, 0.5));
                    background: rgba(255, 255, 255, 0.1);
                }

                .trend-arrow {
                    width: 14px;
                    height: 14px;
                }

                /* Responsive adjustments */
                @media (max-width: 480px) {
                    .stat-card {
                        padding: var(--spacing-md, 1rem);
                    }

                    .icon-container {
                        width: 40px;
                        height: 40px;
                    }

                    .icon-container svg {
                        width: 20px;
                        height: 20px;
                    }

                    .value {
                        font-size: 1.5rem;
                    }

                    .title {
                        font-size: 0.75rem;
                    }
                }
            </style>

            <div class="stat-card">
                ${icon ? `
                    <div class="icon-container">
                        ${this.getIcon(icon)}
                    </div>
                ` : ''}
                <div class="content">
                    <h3 class="title">${title}</h3>
                    <div class="value-row">
                        <span class="value">${formattedValue}</span>
                        ${trend ? `
                            <span class="trend ${trendDirection}">
                                ${this.getTrendArrow(trendDirection)}
                                ${trend}
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }
}

// Register the custom element
customElements.define('stat-card', StatCard);

export default StatCard;
