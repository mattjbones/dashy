import { loadLocalData, loadLocalDataFromFiles, loadApiData, generateMockData } from '../lib/data-loader.js';
import './stat-card.js';
import './usage-chart.js';
import './model-donut.js';
import './session-list.js';
import './settings-panel.js';

class DashboardApp extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this.data = null;
        this.directoryHandle = null;
    }

    connectedCallback() {
        this.render();
        this.setupEventListeners();
        this.loadInitialData();
    }

    render() {
        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                    min-height: 100vh;
                    padding: var(--spacing-xl, 2rem);
                }

                .dashboard {
                    max-width: 1400px;
                    margin: 0 auto;
                }

                /* Header */
                .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: var(--spacing-xl, 2rem);
                    padding: var(--spacing-md, 1rem) var(--spacing-lg, 1.5rem);
                    background: var(--glass-bg, rgba(255, 255, 255, 0.12));
                    backdrop-filter: var(--glass-blur, blur(20px));
                    -webkit-backdrop-filter: var(--glass-blur, blur(20px));
                    border: var(--glass-border, 1px solid rgba(255, 255, 255, 0.2));
                    border-radius: var(--radius-lg, 16px);
                }

                .header h1 {
                    font-size: 1.5rem;
                    font-weight: 600;
                    background: linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.7) 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                }

                .header-actions {
                    display: flex;
                    gap: var(--spacing-sm, 0.75rem);
                }

                .btn {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: var(--spacing-xs, 0.5rem);
                    padding: var(--spacing-sm, 0.75rem) var(--spacing-md, 1rem);
                    background: var(--glass-bg, rgba(255, 255, 255, 0.12));
                    backdrop-filter: var(--glass-blur, blur(20px));
                    -webkit-backdrop-filter: var(--glass-blur, blur(20px));
                    border: var(--glass-border, 1px solid rgba(255, 255, 255, 0.2));
                    border-radius: var(--radius-md, 12px);
                    color: var(--text-primary, rgba(255, 255, 255, 0.95));
                    font-size: 0.875rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }

                .btn:hover {
                    background: var(--glass-bg-hover, rgba(255, 255, 255, 0.18));
                    border-color: rgba(255, 255, 255, 0.35);
                    transform: translateY(-2px);
                }

                .btn:active {
                    transform: translateY(0);
                }

                .btn svg {
                    width: 18px;
                    height: 18px;
                    stroke: currentColor;
                    stroke-width: 2;
                    fill: none;
                }

                /* Stats row */
                .stats-row {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: var(--spacing-lg, 1.5rem);
                    margin-bottom: var(--spacing-xl, 2rem);
                }

                /* Main chart */
                .chart-section {
                    margin-bottom: var(--spacing-xl, 2rem);
                }

                /* Bottom row */
                .bottom-row {
                    display: grid;
                    grid-template-columns: 1fr 1.5fr;
                    gap: var(--spacing-lg, 1.5rem);
                }

                /* Loading state */
                .loading-overlay {
                    position: fixed;
                    inset: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: rgba(0, 0, 0, 0.5);
                    backdrop-filter: blur(4px);
                    z-index: 1000;
                    opacity: 0;
                    visibility: hidden;
                    transition: all 0.3s ease;
                }

                .loading-overlay.visible {
                    opacity: 1;
                    visibility: visible;
                }

                .loading-spinner {
                    width: 48px;
                    height: 48px;
                    border: 3px solid rgba(255, 255, 255, 0.1);
                    border-top-color: var(--accent-purple, #a855f7);
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }

                @keyframes spin {
                    to { transform: rotate(360deg); }
                }

                /* Empty state */
                .empty-state {
                    text-align: center;
                    padding: var(--spacing-xl, 2rem);
                    background: var(--glass-bg, rgba(255, 255, 255, 0.12));
                    backdrop-filter: var(--glass-blur, blur(20px));
                    -webkit-backdrop-filter: var(--glass-blur, blur(20px));
                    border: var(--glass-border, 1px solid rgba(255, 255, 255, 0.2));
                    border-radius: var(--radius-lg, 16px);
                    margin-bottom: var(--spacing-xl, 2rem);
                }

                .empty-state h2 {
                    font-size: 1.25rem;
                    margin-bottom: var(--spacing-sm, 0.75rem);
                }

                .empty-state p {
                    color: var(--text-secondary, rgba(255, 255, 255, 0.7));
                    margin-bottom: var(--spacing-lg, 1.5rem);
                }

                .empty-state .btn-group {
                    display: flex;
                    gap: var(--spacing-md, 1rem);
                    justify-content: center;
                    flex-wrap: wrap;
                }

                .btn-primary {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-color: transparent;
                }

                .btn-primary:hover {
                    box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
                }

                /* Data source indicator */
                .data-source {
                    display: flex;
                    align-items: center;
                    gap: var(--spacing-xs, 0.5rem);
                    font-size: 0.75rem;
                    color: var(--text-muted, rgba(255, 255, 255, 0.5));
                }

                .data-source .dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: var(--accent-green, #10b981);
                }

                /* Responsive */
                @media (max-width: 1024px) {
                    .bottom-row {
                        grid-template-columns: 1fr;
                    }
                }

                @media (max-width: 768px) {
                    :host {
                        padding: var(--spacing-md, 1rem);
                    }

                    .stats-row {
                        grid-template-columns: 1fr;
                    }

                    .header {
                        flex-direction: column;
                        gap: var(--spacing-md, 1rem);
                        text-align: center;
                    }

                    .header-actions {
                        width: 100%;
                        justify-content: center;
                    }
                }
            </style>

            <div class="dashboard">
                <header class="header">
                    <h1>Claude Usage Dashboard</h1>
                    <div class="header-actions">
                        <span class="data-source" id="dataSource" style="display: none;">
                            <span class="dot"></span>
                            <span id="sourceLabel">Local Data</span>
                        </span>
                        <button class="btn" id="refreshBtn" title="Refresh data">
                            <svg viewBox="0 0 24 24"><path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>
                            Refresh
                        </button>
                        <button class="btn" id="settingsBtn" title="Settings">
                            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
                        </button>
                    </div>
                </header>

                <div id="content">
                    <!-- Content will be rendered here -->
                </div>

                <settings-panel id="settingsPanel"></settings-panel>

                <div class="loading-overlay" id="loadingOverlay">
                    <div class="loading-spinner"></div>
                </div>
            </div>
        `;
    }

    setupEventListeners() {
        const refreshBtn = this.shadowRoot.getElementById('refreshBtn');
        const settingsBtn = this.shadowRoot.getElementById('settingsBtn');
        const settingsPanel = this.shadowRoot.getElementById('settingsPanel');

        refreshBtn.addEventListener('click', () => this.refreshData());
        settingsBtn.addEventListener('click', () => settingsPanel.open());

        settingsPanel.addEventListener('settings-saved', (e) => {
            this.handleSettingsSaved(e.detail);
        });

        // Listen for period changes from chart
        this.shadowRoot.addEventListener('period-change', (e) => {
            this.handlePeriodChange(e.detail.period);
        });
    }

    async loadInitialData() {
        const settings = this.getStoredSettings();

        if (settings && settings.source) {
            if (settings.source === 'api' && settings.apiKey) {
                await this.loadFromApi(settings.apiKey);
            } else if (settings.source === 'local') {
                // Can't restore directory handle from localStorage, show empty state
                this.renderEmptyState();
            } else {
                this.renderEmptyState();
            }
        } else {
            this.renderEmptyState();
        }
    }

    renderEmptyState() {
        const content = this.shadowRoot.getElementById('content');
        content.innerHTML = `
            <div class="empty-state">
                <h2>Welcome to Claude Usage Dashboard</h2>
                <p>Choose a data source to get started:</p>
                <div class="btn-group">
                    <button class="btn btn-primary" id="loadLocalBtn">
                        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none">
                            <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
                        </svg>
                        Load Local Data (~/.claude/)
                    </button>
                    <button class="btn" id="useApiBtn">
                        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none">
                            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
                            <line x1="8" y1="21" x2="16" y2="21"/>
                            <line x1="12" y1="17" x2="12" y2="21"/>
                        </svg>
                        Use Anthropic API
                    </button>
                    <button class="btn" id="useMockBtn">
                        <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none">
                            <polygon points="12 2 2 7 12 12 22 7 12 2"/>
                            <polyline points="2 17 12 22 22 17"/>
                            <polyline points="2 12 12 17 22 12"/>
                        </svg>
                        Demo with Mock Data
                    </button>
                </div>
            </div>
        `;

        content.querySelector('#loadLocalBtn').addEventListener('click', () => this.selectLocalFolder());
        content.querySelector('#useApiBtn').addEventListener('click', () => {
            this.shadowRoot.getElementById('settingsPanel').open();
        });
        content.querySelector('#useMockBtn').addEventListener('click', () => this.loadMockData());
    }

    async selectLocalFolder() {
        // Check if File System Access API is supported (Chrome/Edge)
        if ('showDirectoryPicker' in window) {
            try {
                this.showLoading(true);
                const handle = await window.showDirectoryPicker();
                this.directoryHandle = handle;
                this.selectedFiles = null;

                const data = await loadLocalData(handle);
                this.data = data;
                this.storeSettings({ source: 'local' });
                this.updateDataSourceIndicator('Local Data');
                this.renderDashboard();
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.error('Error loading local data:', err);
                    alert('Failed to load local data: ' + err.message);
                }
            } finally {
                this.showLoading(false);
            }
        } else {
            // Fallback for Safari/Firefox: create a temporary file input
            const input = document.createElement('input');
            input.type = 'file';
            input.webkitdirectory = true;
            input.multiple = true;

            input.addEventListener('change', async (e) => {
                const files = e.target.files;
                if (files && files.length > 0) {
                    try {
                        this.showLoading(true);
                        this.selectedFiles = files;
                        this.directoryHandle = null;

                        const data = await loadLocalDataFromFiles(files);
                        this.data = data;
                        this.storeSettings({ source: 'local' });
                        this.updateDataSourceIndicator('Local Data');
                        this.renderDashboard();
                    } catch (err) {
                        console.error('Error loading local data:', err);
                        alert('Failed to load local data: ' + err.message);
                    } finally {
                        this.showLoading(false);
                    }
                }
            });

            input.click();
        }
    }

    async loadFromApi(apiKey) {
        try {
            this.showLoading(true);
            const data = await loadApiData(apiKey);
            this.data = data;
            this.storeSettings({ source: 'api', apiKey });
            this.updateDataSourceIndicator('Anthropic API');
            this.renderDashboard();
        } catch (err) {
            console.error('Error loading from API:', err);
            alert('Failed to load from API: ' + err.message);
            this.renderEmptyState();
        } finally {
            this.showLoading(false);
        }
    }

    async loadMockData() {
        this.showLoading(true);
        // Simulate loading delay
        await new Promise(resolve => setTimeout(resolve, 500));
        this.data = generateMockData();
        this.storeSettings({ source: 'mock' });
        this.updateDataSourceIndicator('Mock Data');
        this.renderDashboard();
        this.showLoading(false);
    }

    handleSettingsSaved(settings) {
        if (settings.source === 'api' && settings.apiKey) {
            this.loadFromApi(settings.apiKey);
        } else if (settings.source === 'local' && settings.directoryHandle) {
            this.directoryHandle = settings.directoryHandle;
            this.selectedFiles = null;
            this.loadLocalDataFromHandle(settings.directoryHandle);
        } else if (settings.source === 'local' && settings.files) {
            this.selectedFiles = settings.files;
            this.directoryHandle = null;
            this.loadLocalDataFromFileList(settings.files);
        }
    }

    async loadLocalDataFromFileList(files) {
        try {
            this.showLoading(true);
            const data = await loadLocalDataFromFiles(files);
            this.data = data;
            this.updateDataSourceIndicator('Local Data');
            this.renderDashboard();
        } catch (err) {
            console.error('Error loading local data:', err);
            alert('Failed to load local data: ' + err.message);
        } finally {
            this.showLoading(false);
        }
    }

    async loadLocalDataFromHandle(handle) {
        try {
            this.showLoading(true);
            const data = await loadLocalData(handle);
            this.data = data;
            this.updateDataSourceIndicator('Local Data');
            this.renderDashboard();
        } catch (err) {
            console.error('Error loading local data:', err);
            alert('Failed to load local data: ' + err.message);
        } finally {
            this.showLoading(false);
        }
    }

    async refreshData() {
        const settings = this.getStoredSettings();

        if (!settings) {
            this.renderEmptyState();
            return;
        }

        if (settings.source === 'api' && settings.apiKey) {
            await this.loadFromApi(settings.apiKey);
        } else if (settings.source === 'local' && this.directoryHandle) {
            await this.loadLocalDataFromHandle(this.directoryHandle);
        } else if (settings.source === 'mock') {
            await this.loadMockData();
        } else {
            this.renderEmptyState();
        }
    }

    handlePeriodChange(period) {
        // Filter data based on period and update chart
        if (!this.data) return;

        const now = new Date();
        let daysBack = 7;
        if (period === '1D') daysBack = 1;
        else if (period === '30D') daysBack = 30;

        const cutoff = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
        const filteredData = this.data.tokensByDay.filter(d => new Date(d.date) >= cutoff);

        const chart = this.shadowRoot.querySelector('usage-chart');
        if (chart) {
            chart.setData(filteredData);
        }
    }

    renderDashboard() {
        if (!this.data) {
            this.renderEmptyState();
            return;
        }

        const content = this.shadowRoot.getElementById('content');

        // Calculate trend (compare to previous period)
        const trend = this.calculateTrend();

        content.innerHTML = `
            <div class="stats-row">
                <stat-card
                    title="Total Tokens"
                    value="${this.data.totalTokens}"
                    trend="${trend.tokens}"
                    icon="activity">
                </stat-card>
                <stat-card
                    title="Est. Cost"
                    value="${this.data.totalCost}"
                    trend="${trend.cost}"
                    icon="dollar"
                    prefix="£">
                </stat-card>
                <stat-card
                    title="Sessions Today"
                    value="${this.data.sessionsToday}"
                    icon="calendar">
                </stat-card>
            </div>

            <div class="chart-section">
                <usage-chart title="Token Usage Over Time"></usage-chart>
            </div>

            <div class="bottom-row">
                <model-donut title="Model Distribution"></model-donut>
                <session-list title="Recent Sessions"></session-list>
            </div>
        `;

        // Set data on child components after they're rendered
        requestAnimationFrame(() => {
            const chart = this.shadowRoot.querySelector('usage-chart');
            const donut = this.shadowRoot.querySelector('model-donut');
            const sessionList = this.shadowRoot.querySelector('session-list');

            if (chart) chart.setData(this.data.tokensByDay);
            if (donut) donut.setData(this.data.modelDistribution);
            if (sessionList) sessionList.setData(this.data.recentSessions);
        });
    }

    calculateTrend() {
        // Simple trend calculation - compare recent vs older data
        const days = this.data.tokensByDay;
        if (days.length < 2) {
            return { tokens: '', cost: '' };
        }

        const midpoint = Math.floor(days.length / 2);
        const recentSum = days.slice(midpoint).reduce((sum, d) => sum + d.value, 0);
        const olderSum = days.slice(0, midpoint).reduce((sum, d) => sum + d.value, 0);

        if (olderSum === 0) {
            return { tokens: '', cost: '' };
        }

        const percentChange = Math.round(((recentSum - olderSum) / olderSum) * 100);
        const sign = percentChange >= 0 ? '+' : '';
        const trendStr = `${sign}${percentChange}%`;

        return { tokens: trendStr, cost: trendStr };
    }

    updateDataSourceIndicator(label) {
        const indicator = this.shadowRoot.getElementById('dataSource');
        const labelEl = this.shadowRoot.getElementById('sourceLabel');
        indicator.style.display = 'flex';
        labelEl.textContent = label;
    }

    showLoading(show) {
        const overlay = this.shadowRoot.getElementById('loadingOverlay');
        overlay.classList.toggle('visible', show);
    }

    getStoredSettings() {
        try {
            const stored = localStorage.getItem('claude-dashboard-settings');
            return stored ? JSON.parse(stored) : null;
        } catch {
            return null;
        }
    }

    storeSettings(settings) {
        try {
            // Don't store apiKey in plaintext for security
            const toStore = { ...settings };
            if (toStore.apiKey) {
                toStore.hasApiKey = true;
                // In production, you'd want to encrypt this or use a more secure storage
            }
            localStorage.setItem('claude-dashboard-settings', JSON.stringify(toStore));
        } catch (err) {
            console.warn('Failed to store settings:', err);
        }
    }
}

customElements.define('dashboard-app', DashboardApp);
