/**
 * SessionList Web Component
 * A recent sessions list with liquid glass aesthetic
 */

class SessionList extends HTMLElement {
  static get observedAttributes() {
    return ['title'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._sessions = [];
    this._modelColors = {
      opus: '#a855f7',
      sonnet: '#3b82f6',
      haiku: '#10b981',
      claude: '#f59e0b',
      gpt: '#22c55e',
      default: '#6b7280'
    };
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.render();
    }
  }

  get title() {
    return this.getAttribute('title') || 'Recent Sessions';
  }

  set title(value) {
    this.setAttribute('title', value);
  }

  /**
   * Set the sessions data
   * @param {Array<{project: string, timestamp: Date|string, tokens: number, model?: string}>} sessions
   */
  setData(sessions) {
    this._sessions = Array.isArray(sessions) ? sessions : [];
    this.render();
  }

  /**
   * Format a timestamp to relative time (e.g., "2h ago", "1d ago")
   * @param {Date|string} date
   * @returns {string}
   */
  formatRelativeTime(date) {
    const now = new Date();
    const then = date instanceof Date ? date : new Date(date);
    const diffMs = now - then;
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);
    const diffWeeks = Math.floor(diffDays / 7);
    const diffMonths = Math.floor(diffDays / 30);
    const diffYears = Math.floor(diffDays / 365);

    if (diffSeconds < 60) {
      return 'just now';
    } else if (diffMinutes < 60) {
      return `${diffMinutes}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else if (diffWeeks < 4) {
      return `${diffWeeks}w ago`;
    } else if (diffMonths < 12) {
      return `${diffMonths}mo ago`;
    } else {
      return `${diffYears}y ago`;
    }
  }

  /**
   * Format token count with K/M suffixes
   * @param {number} tokens
   * @returns {string}
   */
  formatTokens(tokens) {
    if (tokens >= 1000000) {
      return `${(tokens / 1000000).toFixed(1)}M`;
    } else if (tokens >= 1000) {
      return `${(tokens / 1000).toFixed(1)}K`;
    }
    return tokens.toString();
  }

  /**
   * Get color for model indicator
   * @param {string} model
   * @returns {string}
   */
  getModelColor(model) {
    if (!model) return null;
    const modelLower = model.toLowerCase();
    for (const [key, color] of Object.entries(this._modelColors)) {
      if (modelLower.includes(key)) {
        return color;
      }
    }
    return this._modelColors.default;
  }

  render() {
    const styles = `
      :host {
        display: block;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      }

      .glass-panel {
        background: var(--glass-bg, rgba(255, 255, 255, 0.1));
        backdrop-filter: blur(var(--glass-blur, 20px));
        -webkit-backdrop-filter: blur(var(--glass-blur, 20px));
        border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.2));
        border-radius: 16px;
        overflow: hidden;
        box-shadow:
          0 8px 32px rgba(0, 0, 0, 0.1),
          inset 0 1px 0 rgba(255, 255, 255, 0.2);
      }

      .panel-header {
        padding: 16px 20px;
        border-bottom: 1px solid var(--glass-border, rgba(255, 255, 255, 0.1));
        background: var(--glass-bg, rgba(255, 255, 255, 0.05));
      }

      .panel-title {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary, rgba(255, 255, 255, 0.95));
        letter-spacing: 0.02em;
        text-transform: uppercase;
      }

      .session-list {
        max-height: 320px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-border, rgba(255, 255, 255, 0.2)) transparent;
      }

      .session-list::-webkit-scrollbar {
        width: 6px;
      }

      .session-list::-webkit-scrollbar-track {
        background: transparent;
      }

      .session-list::-webkit-scrollbar-thumb {
        background: var(--glass-border, rgba(255, 255, 255, 0.2));
        border-radius: 3px;
      }

      .session-list::-webkit-scrollbar-thumb:hover {
        background: var(--glass-border, rgba(255, 255, 255, 0.3));
      }

      .session-row {
        display: flex;
        align-items: center;
        padding: 12px 20px;
        gap: 12px;
        cursor: pointer;
        transition: all 0.2s ease;
        border-bottom: 1px solid var(--glass-border, rgba(255, 255, 255, 0.05));
      }

      .session-row:last-child {
        border-bottom: none;
      }

      .session-row:hover {
        background: var(--glass-bg, rgba(255, 255, 255, 0.1));
        transform: translateX(4px);
      }

      .session-row:active {
        transform: translateX(2px);
      }

      .model-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
        box-shadow: 0 0 8px currentColor;
      }

      .model-indicator.hidden {
        visibility: hidden;
      }

      .session-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .project-name {
        font-size: 14px;
        font-weight: 500;
        color: var(--text-primary, rgba(255, 255, 255, 0.95));
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .session-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: var(--text-muted, rgba(255, 255, 255, 0.5));
      }

      .timestamp {
        color: var(--text-secondary, rgba(255, 255, 255, 0.7));
      }

      .token-count {
        padding: 2px 8px;
        background: var(--glass-bg, rgba(255, 255, 255, 0.1));
        border-radius: 12px;
        font-size: 11px;
        font-weight: 500;
        color: var(--text-secondary, rgba(255, 255, 255, 0.7));
        white-space: nowrap;
      }

      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 40px 20px;
        text-align: center;
      }

      .empty-icon {
        width: 48px;
        height: 48px;
        margin-bottom: 12px;
        opacity: 0.3;
      }

      .empty-message {
        font-size: 14px;
        color: var(--text-muted, rgba(255, 255, 255, 0.5));
      }
    `;

    const sessionsHtml = this._sessions.length > 0
      ? this._sessions.map(session => {
          const modelColor = this.getModelColor(session.model);
          return `
            <div class="session-row">
              <div
                class="model-indicator ${modelColor ? '' : 'hidden'}"
                style="background-color: ${modelColor || 'transparent'}; color: ${modelColor || 'transparent'};"
                title="${session.model || ''}"
              ></div>
              <div class="session-info">
                <span class="project-name" title="${session.project}">${session.project}</span>
                <div class="session-meta">
                  <span class="timestamp">${this.formatRelativeTime(session.timestamp)}</span>
                </div>
              </div>
              <span class="token-count">${this.formatTokens(session.tokens)} tokens</span>
            </div>
          `;
        }).join('')
      : `
        <div class="empty-state">
          <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="empty-message">No recent sessions</span>
        </div>
      `;

    this.shadowRoot.innerHTML = `
      <style>${styles}</style>
      <div class="glass-panel">
        <div class="panel-header">
          <h3 class="panel-title">${this.title}</h3>
        </div>
        <div class="session-list">
          ${sessionsHtml}
        </div>
      </div>
    `;
  }
}

// Register the custom element
customElements.define('session-list', SessionList);

export { SessionList };
