# Claude Usage Dashboard

A single-page dashboard with a liquid glass aesthetic for viewing Claude Code usage statistics.

![Dashboard Preview](https://img.shields.io/badge/status-beta-blue)

## Features

- **Local Data Loading** - Read usage data directly from `~/.claude/` folder
- **Anthropic Admin API** - Connect with your organization's admin API key
- **Demo Mode** - Try the dashboard with mock data
- **Token Usage Chart** - Interactive area chart with 1D/7D/30D period selector
- **Model Distribution** - Donut chart showing usage across Claude models
- **Recent Sessions** - List of recent coding sessions with token counts
- **Responsive Design** - Works on desktop and mobile
- **No Build Step** - Pure ES modules, just open in browser

## Quick Start

1. Clone the repo:
   ```bash
   git clone https://github.com/mattjbones/dashy.git
   cd dashy
   ```

2. Start a local server (required for ES modules):
   ```bash
   python3 -m http.server 8080
   ```

3. Open http://localhost:8080 in your browser

4. Choose a data source:
   - **Load Local Data** - Select your `~/.claude/` folder (press `Cmd+Shift+.` to show hidden files)
   - **Use Anthropic API** - Enter your admin API key
   - **Demo with Mock Data** - See sample data

## Browser Support

| Browser | Local Folder Selection |
|---------|----------------------|
| Chrome/Edge | Full support (File System Access API) |
| Safari | Supported (folder input fallback) |
| Firefox | Supported (folder input fallback) |

## Data Sources

### Local Claude Data
Reads from your `~/.claude/` directory:
- `projects/*/*.jsonl` - Session files with token usage
- `history.jsonl` - Conversation history

### Anthropic Admin API
Requires an organization admin API key (`sk-ant-admin-...`). Get one from:
https://console.anthropic.com/settings/admin-keys

Endpoints used:
- `/v1/organizations/usage_report/messages` - Token usage
- `/v1/organizations/cost_report` - Costs
- `/v1/organizations/usage_report/claude_code` - Productivity metrics

## Project Structure

```
dashy/
├── index.html           # Entry point
├── styles.css           # Global styles + glass effects
├── components/
│   ├── dashboard-app.js     # Main app shell
│   ├── stat-card.js         # Metric card component
│   ├── usage-chart.js       # Canvas area chart
│   ├── model-donut.js       # SVG donut chart
│   ├── session-list.js      # Recent sessions list
│   └── settings-panel.js    # Settings modal
└── lib/
    └── data-loader.js       # Data fetching module
```

## Tech Stack

- **Web Components** - Native custom elements with Shadow DOM
- **Canvas** - Token usage chart
- **SVG** - Model distribution donut chart
- **CSS Variables** - Liquid glass design tokens
- **No dependencies** - Zero npm packages

## License

MIT
