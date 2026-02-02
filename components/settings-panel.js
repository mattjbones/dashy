/**
 * Settings Panel Web Component
 * A liquid glass styled modal for API configuration
 */
class SettingsPanel extends HTMLElement {
    static STORAGE_KEY = 'dashy-settings';

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._directoryHandle = null;
        this._isOpen = false;
    }

    connectedCallback() {
        this.render();
        this.setupEventListeners();
        this.loadSettings();
    }

    render() {
        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    /* Inherit CSS custom properties from parent */
                    --glass-bg: var(--glass-bg, rgba(255, 255, 255, 0.12));
                    --glass-bg-hover: var(--glass-bg-hover, rgba(255, 255, 255, 0.18));
                    --glass-blur: var(--glass-blur, blur(20px));
                    --glass-border: var(--glass-border, 1px solid rgba(255, 255, 255, 0.2));
                    --glass-border-hover: var(--glass-border-hover, 1px solid rgba(255, 255, 255, 0.35));
                    --glass-shadow: var(--glass-shadow, 0 8px 32px rgba(0, 0, 0, 0.15));
                    --text-primary: var(--text-primary, rgba(255, 255, 255, 0.95));
                    --text-secondary: var(--text-secondary, rgba(255, 255, 255, 0.7));
                    --text-muted: var(--text-muted, rgba(255, 255, 255, 0.5));
                    --accent-purple: var(--accent-purple, #a855f7);
                    --accent-blue: var(--accent-blue, #3b82f6);
                    --accent-green: var(--accent-green, #10b981);
                    --accent-pink: var(--accent-pink, #ec4899);
                    --gradient-primary: var(--gradient-primary, linear-gradient(135deg, #667eea 0%, #764ba2 100%));
                    --radius-sm: var(--radius-sm, 8px);
                    --radius-md: var(--radius-md, 12px);
                    --radius-lg: var(--radius-lg, 16px);
                    --radius-xl: var(--radius-xl, 24px);
                    --spacing-xs: var(--spacing-xs, 0.5rem);
                    --spacing-sm: var(--spacing-sm, 0.75rem);
                    --spacing-md: var(--spacing-md, 1rem);
                    --spacing-lg: var(--spacing-lg, 1.5rem);
                    --spacing-xl: var(--spacing-xl, 2rem);
                    --transition-smooth: var(--transition-smooth, all 0.3s cubic-bezier(0.4, 0, 0.2, 1));
                }

                * {
                    box-sizing: border-box;
                    margin: 0;
                    padding: 0;
                }

                .overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.6);
                    backdrop-filter: blur(4px);
                    -webkit-backdrop-filter: blur(4px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    opacity: 0;
                    visibility: hidden;
                    transition: opacity 0.3s ease, visibility 0.3s ease;
                }

                .overlay.open {
                    opacity: 1;
                    visibility: visible;
                }

                .modal {
                    background: var(--glass-bg);
                    backdrop-filter: var(--glass-blur);
                    -webkit-backdrop-filter: var(--glass-blur);
                    border: var(--glass-border);
                    border-radius: var(--radius-xl);
                    box-shadow: var(--glass-shadow), 0 0 60px rgba(168, 85, 247, 0.1);
                    width: 90%;
                    max-width: 480px;
                    padding: var(--spacing-xl);
                    transform: scale(0.9) translateY(20px);
                    opacity: 0;
                    transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease;
                }

                .overlay.open .modal {
                    transform: scale(1) translateY(0);
                    opacity: 1;
                }

                .modal-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: var(--spacing-lg);
                }

                .modal-title {
                    font-size: 1.5rem;
                    font-weight: 600;
                    color: var(--text-primary);
                    display: flex;
                    align-items: center;
                    gap: var(--spacing-sm);
                }

                .modal-title svg {
                    width: 24px;
                    height: 24px;
                    stroke: var(--accent-purple);
                }

                .close-btn {
                    background: transparent;
                    border: none;
                    color: var(--text-secondary);
                    cursor: pointer;
                    padding: var(--spacing-xs);
                    border-radius: var(--radius-sm);
                    transition: var(--transition-smooth);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .close-btn:hover {
                    background: rgba(255, 255, 255, 0.1);
                    color: var(--text-primary);
                }

                .close-btn svg {
                    width: 20px;
                    height: 20px;
                }

                .section {
                    margin-bottom: var(--spacing-lg);
                }

                .section-title {
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--text-secondary);
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    margin-bottom: var(--spacing-md);
                }

                .option-card {
                    background: rgba(0, 0, 0, 0.2);
                    border: var(--glass-border);
                    border-radius: var(--radius-md);
                    padding: var(--spacing-md);
                    margin-bottom: var(--spacing-sm);
                    cursor: pointer;
                    transition: var(--transition-smooth);
                }

                .option-card:hover {
                    background: rgba(0, 0, 0, 0.3);
                    border-color: rgba(255, 255, 255, 0.3);
                }

                .option-card.selected {
                    border-color: var(--accent-purple);
                    background: rgba(168, 85, 247, 0.1);
                }

                .option-header {
                    display: flex;
                    align-items: center;
                    gap: var(--spacing-sm);
                    margin-bottom: var(--spacing-sm);
                }

                .option-radio {
                    width: 18px;
                    height: 18px;
                    border: 2px solid var(--text-muted);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: var(--transition-smooth);
                }

                .option-card.selected .option-radio {
                    border-color: var(--accent-purple);
                }

                .option-radio::after {
                    content: '';
                    width: 8px;
                    height: 8px;
                    background: var(--accent-purple);
                    border-radius: 50%;
                    transform: scale(0);
                    transition: var(--transition-smooth);
                }

                .option-card.selected .option-radio::after {
                    transform: scale(1);
                }

                .option-label {
                    font-weight: 500;
                    color: var(--text-primary);
                }

                .option-description {
                    font-size: 0.875rem;
                    color: var(--text-muted);
                    margin-left: calc(18px + var(--spacing-sm));
                }

                .option-content {
                    margin-top: var(--spacing-md);
                    margin-left: calc(18px + var(--spacing-sm));
                }

                .folder-btn {
                    display: flex;
                    align-items: center;
                    gap: var(--spacing-sm);
                    padding: var(--spacing-sm) var(--spacing-md);
                    background: var(--glass-bg);
                    border: var(--glass-border);
                    border-radius: var(--radius-sm);
                    color: var(--text-primary);
                    font-size: 0.875rem;
                    cursor: pointer;
                    transition: var(--transition-smooth);
                    width: 100%;
                    justify-content: center;
                }

                .folder-btn:hover {
                    background: var(--glass-bg-hover);
                    border-color: rgba(255, 255, 255, 0.3);
                }

                .folder-btn svg {
                    width: 18px;
                    height: 18px;
                }

                .folder-btn.selected {
                    background: rgba(16, 185, 129, 0.2);
                    border-color: var(--accent-green);
                    color: var(--accent-green);
                }

                .input-group {
                    position: relative;
                }

                .api-input {
                    width: 100%;
                    background: rgba(0, 0, 0, 0.3);
                    border: var(--glass-border);
                    border-radius: var(--radius-sm);
                    padding: var(--spacing-sm) var(--spacing-md);
                    padding-right: 44px;
                    color: var(--text-primary);
                    font-size: 0.875rem;
                    font-family: 'Monaco', 'Menlo', monospace;
                    transition: var(--transition-smooth);
                }

                .api-input:focus {
                    outline: none;
                    border-color: var(--accent-purple);
                    box-shadow: 0 0 0 3px rgba(168, 85, 247, 0.2);
                }

                .api-input::placeholder {
                    color: var(--text-muted);
                    font-family: inherit;
                }

                .api-input.invalid {
                    border-color: var(--accent-pink);
                    box-shadow: 0 0 0 3px rgba(236, 72, 153, 0.2);
                }

                .api-input.valid {
                    border-color: var(--accent-green);
                }

                .toggle-visibility {
                    position: absolute;
                    right: 8px;
                    top: 50%;
                    transform: translateY(-50%);
                    background: transparent;
                    border: none;
                    color: var(--text-muted);
                    cursor: pointer;
                    padding: 4px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 4px;
                    transition: var(--transition-smooth);
                }

                .toggle-visibility:hover {
                    color: var(--text-primary);
                    background: rgba(255, 255, 255, 0.1);
                }

                .toggle-visibility svg {
                    width: 18px;
                    height: 18px;
                }

                .validation-message {
                    font-size: 0.75rem;
                    margin-top: var(--spacing-xs);
                    color: var(--accent-pink);
                    display: none;
                }

                .validation-message.show {
                    display: block;
                }

                .modal-actions {
                    display: flex;
                    gap: var(--spacing-sm);
                    justify-content: flex-end;
                    margin-top: var(--spacing-xl);
                    padding-top: var(--spacing-lg);
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                }

                .btn {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: var(--spacing-xs);
                    padding: var(--spacing-sm) var(--spacing-lg);
                    background: var(--glass-bg);
                    border: var(--glass-border);
                    border-radius: var(--radius-md);
                    color: var(--text-primary);
                    font-size: 0.875rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: var(--transition-smooth);
                }

                .btn:hover {
                    background: var(--glass-bg-hover);
                    transform: translateY(-2px);
                }

                .btn:active {
                    transform: translateY(0);
                }

                .btn-primary {
                    background: var(--gradient-primary);
                    border-color: transparent;
                }

                .btn-primary:hover {
                    box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
                }

                .btn-primary:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                    transform: none;
                }
            </style>

            <div class="overlay" part="overlay">
                <div class="modal" part="modal">
                    <div class="modal-header">
                        <h2 class="modal-title">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="3"></circle>
                                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                            </svg>
                            Settings
                        </h2>
                        <button class="close-btn" aria-label="Close settings">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                        </button>
                    </div>

                    <div class="section">
                        <h3 class="section-title">Data Source</h3>

                        <div class="option-card" data-source="local">
                            <div class="option-header">
                                <div class="option-radio"></div>
                                <span class="option-label">Local Claude Data</span>
                            </div>
                            <p class="option-description">Read data directly from your ~/.claude/ folder</p>
                            <div class="option-content">
                                <button class="folder-btn" id="select-folder">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                    </svg>
                                    <span id="folder-text">Select ~/.claude/ folder</span>
                                </button>
                                <input type="file" id="folder-input" webkitdirectory directory multiple style="display: none;">
                            </div>
                        </div>

                        <div class="option-card" data-source="api">
                            <div class="option-header">
                                <div class="option-radio"></div>
                                <span class="option-label">Anthropic Admin API</span>
                            </div>
                            <p class="option-description">Connect using your Anthropic API key</p>
                            <div class="option-content">
                                <div class="input-group">
                                    <input
                                        type="password"
                                        class="api-input"
                                        id="api-key"
                                        placeholder="sk-ant-admin..."
                                        autocomplete="off"
                                        spellcheck="false"
                                    >
                                    <button class="toggle-visibility" id="toggle-password" aria-label="Toggle password visibility">
                                        <svg id="eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                            <circle cx="12" cy="12" r="3"></circle>
                                        </svg>
                                        <svg id="eye-off-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;">
                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                            <line x1="1" y1="1" x2="23" y2="23"></line>
                                        </svg>
                                    </button>
                                </div>
                                <p class="validation-message" id="validation-msg">API key must start with "sk-"</p>
                            </div>
                        </div>
                    </div>

                    <div class="modal-actions">
                        <button class="btn" id="cancel-btn">Cancel</button>
                        <button class="btn btn-primary" id="save-btn">Save Settings</button>
                    </div>
                </div>
            </div>
        `;
    }

    setupEventListeners() {
        const overlay = this.shadowRoot.querySelector('.overlay');
        const closeBtn = this.shadowRoot.querySelector('.close-btn');
        const cancelBtn = this.shadowRoot.querySelector('#cancel-btn');
        const saveBtn = this.shadowRoot.querySelector('#save-btn');
        const optionCards = this.shadowRoot.querySelectorAll('.option-card');
        const selectFolderBtn = this.shadowRoot.querySelector('#select-folder');
        const apiKeyInput = this.shadowRoot.querySelector('#api-key');
        const togglePasswordBtn = this.shadowRoot.querySelector('#toggle-password');

        // Close modal on overlay click (outside modal)
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                this.close();
            }
        });

        // Close button
        closeBtn.addEventListener('click', () => this.close());
        cancelBtn.addEventListener('click', () => this.close());

        // Save button
        saveBtn.addEventListener('click', () => this.save());

        // Option card selection
        optionCards.forEach(card => {
            card.addEventListener('click', (e) => {
                // Don't toggle if clicking on input or button inside
                if (e.target.closest('input') || e.target.closest('button')) return;
                this.selectOption(card.dataset.source);
            });
        });

        // Select folder button
        selectFolderBtn.addEventListener('click', () => this.selectFolder());

        // Folder input change (fallback for Safari/Firefox)
        const folderInput = this.shadowRoot.querySelector('#folder-input');
        folderInput.addEventListener('change', (e) => this.handleFolderInputChange(e));

        // API key input validation
        apiKeyInput.addEventListener('input', () => this.validateApiKey());
        apiKeyInput.addEventListener('focus', () => {
            this.selectOption('api');
        });

        // Toggle password visibility
        togglePasswordBtn.addEventListener('click', () => this.togglePasswordVisibility());

        // Keyboard handling
        this.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this._isOpen) {
                this.close();
            }
        });
    }

    selectOption(source) {
        const cards = this.shadowRoot.querySelectorAll('.option-card');
        cards.forEach(card => {
            card.classList.toggle('selected', card.dataset.source === source);
        });
    }

    async selectFolder() {
        // Check if File System Access API is supported (Chrome/Edge)
        if ('showDirectoryPicker' in window) {
            try {
                const handle = await window.showDirectoryPicker({
                    id: 'claude-data',
                    mode: 'read',
                    startIn: 'documents'
                });

                this._directoryHandle = handle;
                this._selectedFiles = null;

                const folderBtn = this.shadowRoot.querySelector('#select-folder');
                const folderText = this.shadowRoot.querySelector('#folder-text');

                folderBtn.classList.add('selected');
                folderText.textContent = handle.name;

                this.selectOption('local');
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.error('Error selecting folder:', err);
                }
            }
        } else {
            // Fallback for Safari/Firefox: use file input with webkitdirectory
            const folderInput = this.shadowRoot.querySelector('#folder-input');
            folderInput.click();
        }
    }

    handleFolderInputChange(event) {
        const files = event.target.files;
        if (files && files.length > 0) {
            this._selectedFiles = files;
            this._directoryHandle = null;

            const folderBtn = this.shadowRoot.querySelector('#select-folder');
            const folderText = this.shadowRoot.querySelector('#folder-text');

            // Get folder name from first file's path
            const firstFile = files[0];
            const pathParts = firstFile.webkitRelativePath.split('/');
            const folderName = pathParts[0] || 'Selected folder';

            folderBtn.classList.add('selected');
            folderText.textContent = folderName + ` (${files.length} files)`;

            this.selectOption('local');
        }
    }

    validateApiKey() {
        const input = this.shadowRoot.querySelector('#api-key');
        const validationMsg = this.shadowRoot.querySelector('#validation-msg');
        const value = input.value.trim();

        if (value === '') {
            input.classList.remove('invalid', 'valid');
            validationMsg.classList.remove('show');
            return false;
        }

        const isValid = value.startsWith('sk-');

        input.classList.toggle('invalid', !isValid);
        input.classList.toggle('valid', isValid);
        validationMsg.classList.toggle('show', !isValid);

        return isValid;
    }

    togglePasswordVisibility() {
        const input = this.shadowRoot.querySelector('#api-key');
        const eyeIcon = this.shadowRoot.querySelector('#eye-icon');
        const eyeOffIcon = this.shadowRoot.querySelector('#eye-off-icon');

        if (input.type === 'password') {
            input.type = 'text';
            eyeIcon.style.display = 'none';
            eyeOffIcon.style.display = 'block';
        } else {
            input.type = 'password';
            eyeIcon.style.display = 'block';
            eyeOffIcon.style.display = 'none';
        }
    }

    loadSettings() {
        try {
            const saved = localStorage.getItem(SettingsPanel.STORAGE_KEY);
            if (saved) {
                const settings = JSON.parse(saved);

                if (settings.source) {
                    this.selectOption(settings.source);
                }

                if (settings.apiKey) {
                    const input = this.shadowRoot.querySelector('#api-key');
                    input.value = settings.apiKey;
                    this.validateApiKey();
                }

                if (settings.folderName) {
                    const folderBtn = this.shadowRoot.querySelector('#select-folder');
                    const folderText = this.shadowRoot.querySelector('#folder-text');
                    folderBtn.classList.add('selected');
                    folderText.textContent = settings.folderName;
                }
            }
        } catch (err) {
            console.error('Error loading settings:', err);
        }
    }

    save() {
        const selectedCard = this.shadowRoot.querySelector('.option-card.selected');
        const source = selectedCard ? selectedCard.dataset.source : null;

        if (!source) {
            // Flash the options to indicate selection needed
            const cards = this.shadowRoot.querySelectorAll('.option-card');
            cards.forEach(card => {
                card.style.animation = 'none';
                card.offsetHeight; // Trigger reflow
                card.style.animation = 'shake 0.3s ease-in-out';
            });
            return;
        }

        const settings = { source };
        const eventDetail = { source };

        if (source === 'api') {
            const apiKey = this.shadowRoot.querySelector('#api-key').value.trim();

            if (!this.validateApiKey()) {
                return;
            }

            settings.apiKey = apiKey;
            eventDetail.apiKey = apiKey;
        } else if (source === 'local') {
            if (this._directoryHandle) {
                eventDetail.directoryHandle = this._directoryHandle;
                settings.folderName = this._directoryHandle.name;
            } else if (this._selectedFiles) {
                eventDetail.files = this._selectedFiles;
                const pathParts = this._selectedFiles[0].webkitRelativePath.split('/');
                settings.folderName = pathParts[0];
            }
        }

        // Save to localStorage (note: directoryHandle cannot be serialized)
        localStorage.setItem(SettingsPanel.STORAGE_KEY, JSON.stringify(settings));

        // Dispatch event
        this.dispatchEvent(new CustomEvent('settings-saved', {
            detail: eventDetail,
            bubbles: true,
            composed: true
        }));

        this.close();
    }

    /**
     * Opens the settings modal
     */
    open() {
        const overlay = this.shadowRoot.querySelector('.overlay');
        overlay.classList.add('open');
        this._isOpen = true;

        // Focus management
        const firstFocusable = this.shadowRoot.querySelector('.close-btn');
        if (firstFocusable) {
            firstFocusable.focus();
        }
    }

    /**
     * Closes the settings modal
     */
    close() {
        const overlay = this.shadowRoot.querySelector('.overlay');
        overlay.classList.remove('open');
        this._isOpen = false;
    }

    /**
     * Returns current saved settings
     * @returns {Object|null} The saved settings or null if none exist
     */
    getSettings() {
        try {
            const saved = localStorage.getItem(SettingsPanel.STORAGE_KEY);
            if (saved) {
                const settings = JSON.parse(saved);
                // Add directoryHandle if we have one in memory
                if (this._directoryHandle) {
                    settings.directoryHandle = this._directoryHandle;
                }
                return settings;
            }
        } catch (err) {
            console.error('Error getting settings:', err);
        }
        return null;
    }
}

// Register the custom element
customElements.define('settings-panel', SettingsPanel);

export default SettingsPanel;
