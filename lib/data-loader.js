/**
 * Data Loader Module
 * Fetches and parses Claude usage data from local files or the Anthropic API.
 */

// In-memory cache for results
let cache = {
  local: null,
  api: null,
  localTimestamp: null,
  apiTimestamp: null,
};

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Parses JSONL (JSON Lines) format text into an array of objects.
 * @param {string} text - JSONL formatted text
 * @returns {Array<Object>} Array of parsed JSON objects
 */
export function parseJsonl(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const lines = text.trim().split('\n');
  const results = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    try {
      results.push(JSON.parse(trimmed));
    } catch (error) {
      console.warn(`Failed to parse JSONL line: ${trimmed.substring(0, 50)}...`);
    }
  }

  return results;
}

/**
 * Aggregates token usage by day from session data.
 * @param {Array<Object>} sessions - Array of session objects with timestamp and tokens
 * @returns {Array<{date: string, value: number}>} Aggregated tokens by day
 */
export function aggregateByDay(sessions) {
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return [];
  }

  const dayMap = new Map();

  for (const session of sessions) {
    if (!session.timestamp || typeof session.tokens !== 'number') continue;

    const date = new Date(session.timestamp);
    if (isNaN(date.getTime())) continue;

    const dateKey = date.toISOString().split('T')[0];
    const current = dayMap.get(dateKey) || 0;
    dayMap.set(dateKey, current + session.tokens);
  }

  // Sort by date ascending
  const sorted = Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, value]) => ({ date, value }));

  return sorted;
}

/**
 * Formats a number with K/M suffixes for readability.
 * @param {number} n - Number to format
 * @returns {string} Formatted number string
 */
export function formatNumber(n) {
  if (typeof n !== 'number' || isNaN(n)) {
    return '0';
  }

  const absN = Math.abs(n);
  const sign = n < 0 ? '-' : '';

  if (absN >= 1_000_000) {
    return sign + (absN / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  }

  if (absN >= 1_000) {
    return sign + (absN / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  }

  return sign + Math.round(absN).toString();
}

/**
 * Creates an empty data structure with default values.
 * @returns {Object} Empty data structure
 */
function createEmptyData() {
  return {
    totalTokens: 0,
    totalCost: 0,
    sessionsToday: 0,
    tokensByDay: [],
    modelDistribution: [],
    recentSessions: [],
    lastUpdated: new Date(),
  };
}

/**
 * Parses session history from history.jsonl content.
 * @param {string} content - JSONL content from history.jsonl
 * @returns {Array<Object>} Parsed session data
 */
function parseHistoryFile(content) {
  const entries = parseJsonl(content);
  const sessions = [];

  for (const entry of entries) {
    sessions.push({
      project: entry.project || entry.cwd || 'Unknown',
      timestamp: entry.timestamp ? new Date(entry.timestamp) : new Date(),
      tokens: (entry.input_tokens || 0) + (entry.output_tokens || 0),
      model: entry.model || 'unknown',
      inputTokens: entry.input_tokens || 0,
      outputTokens: entry.output_tokens || 0,
    });
  }

  return sessions;
}

/**
 * Parses a project session file to extract token usage.
 * @param {string} content - JSONL content from project session file
 * @param {string} projectPath - Project path for labeling
 * @returns {Object} Aggregated usage data from this session
 */
function parseProjectSessionFile(content, projectPath) {
  const entries = parseJsonl(content);
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let cacheCreationTokens = 0;
  let cacheReadTokens = 0;
  const models = new Map();
  let lastTimestamp = null;

  for (const entry of entries) {
    // Usage data is nested inside message.usage for assistant entries
    const usage = entry.usage || (entry.message && entry.message.usage);
    if (usage) {
      totalInputTokens += usage.input_tokens || 0;
      totalOutputTokens += usage.output_tokens || 0;
      cacheCreationTokens += usage.cache_creation_input_tokens || 0;
      cacheReadTokens += usage.cache_read_input_tokens || 0;
    }

    // Model is in message.model for assistant entries
    const model = entry.model || (entry.message && entry.message.model);
    if (model) {
      models.set(model, (models.get(model) || 0) + 1);
    }

    // Get timestamp from message entries
    if (entry.timestamp) {
      const ts = new Date(entry.timestamp);
      if (!isNaN(ts.getTime()) && (!lastTimestamp || ts > lastTimestamp)) {
        lastTimestamp = ts;
      }
    }
  }

  // Extract project name from path (e.g., "-Users-mbarnettjones-projects-dashy" -> "dashy")
  const projectName = projectPath.split('/').filter(Boolean).pop() || 'Unknown';
  // Get last part after the last dash that looks like a project name
  const parts = projectName.split('-').filter(Boolean);
  const displayName = parts.length > 0 ? parts[parts.length - 1] : projectName;

  return {
    project: displayName,
    timestamp: lastTimestamp || new Date(),
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    cacheCreationTokens,
    cacheReadTokens,
    totalTokens: totalInputTokens + totalOutputTokens + cacheCreationTokens,
    models,
  };
}

/**
 * Parses debug log files to extract API interaction data.
 * @param {string} content - Log file content
 * @returns {Object} Extracted metrics
 */
function parseDebugLog(content) {
  const metrics = {
    apiCalls: 0,
    tokens: 0,
    rateLimits: 0,
    models: new Map(),
  };

  if (!content) return metrics;

  const lines = content.split('\n');

  for (const line of lines) {
    // Look for token usage patterns
    const tokenMatch = line.match(/tokens?[:\s]+(\d+)/i);
    if (tokenMatch) {
      metrics.tokens += parseInt(tokenMatch[1], 10);
    }

    // Look for API call patterns
    if (line.includes('api.anthropic.com') || line.includes('POST /v1/')) {
      metrics.apiCalls++;
    }

    // Look for rate limit warnings
    if (line.toLowerCase().includes('rate limit') || line.includes('429')) {
      metrics.rateLimits++;
    }

    // Look for model usage
    const modelMatch = line.match(/model[:\s]+"?(claude-[a-z0-9-]+)/i);
    if (modelMatch) {
      const model = modelMatch[1];
      metrics.models.set(model, (metrics.models.get(model) || 0) + 1);
    }
  }

  return metrics;
}

/**
 * Loads usage data from local files in ~/.claude/ directory.
 * Uses FileSystemDirectoryHandle for file access.
 * @param {FileSystemDirectoryHandle} directoryHandle - Handle to ~/.claude/ directory
 * @returns {Promise<Object>} Aggregated usage data
 */
export async function loadLocalData(directoryHandle) {
  // Check cache
  if (cache.local && cache.localTimestamp && Date.now() - cache.localTimestamp < CACHE_TTL_MS) {
    return cache.local;
  }

  if (!directoryHandle) {
    throw new Error('Directory handle is required. Please provide access to the ~/.claude/ directory.');
  }

  const data = createEmptyData();
  const allSessions = [];
  const modelCounts = new Map();

  try {
    // Read history.jsonl
    try {
      const historyHandle = await directoryHandle.getFileHandle('history.jsonl');
      const historyFile = await historyHandle.getFile();
      const historyContent = await historyFile.text();
      const sessions = parseHistoryFile(historyContent);
      allSessions.push(...sessions);
    } catch (error) {
      if (error.name !== 'NotFoundError') {
        console.warn(`Error reading history.jsonl: ${error.message}`);
      }
    }

    // Read project session files (this is where the real token data is)
    try {
      const projectsHandle = await directoryHandle.getDirectoryHandle('projects');

      for await (const projectEntry of projectsHandle.values()) {
        if (projectEntry.kind === 'directory') {
          try {
            const projectDirHandle = await projectsHandle.getDirectoryHandle(projectEntry.name);

            for await (const fileEntry of projectDirHandle.values()) {
              if (fileEntry.kind === 'file' && fileEntry.name.endsWith('.jsonl')) {
                try {
                  const fileHandle = await projectDirHandle.getFileHandle(fileEntry.name);
                  const file = await fileHandle.getFile();
                  const content = await file.text();
                  const sessionData = parseProjectSessionFile(content, projectEntry.name);

                  if (sessionData.totalTokens > 0) {
                    allSessions.push({
                      project: sessionData.project,
                      timestamp: sessionData.timestamp,
                      tokens: sessionData.totalTokens,
                      model: sessionData.models.size > 0 ? Array.from(sessionData.models.keys())[0] : 'claude',
                      inputTokens: sessionData.inputTokens,
                      outputTokens: sessionData.outputTokens,
                    });

                    for (const [model, count] of sessionData.models) {
                      modelCounts.set(model, (modelCounts.get(model) || 0) + count);
                    }
                  }
                } catch (fileError) {
                  console.warn(`Error reading session file ${fileEntry.name}: ${fileError.message}`);
                }
              }
            }
          } catch (dirError) {
            console.warn(`Error reading project directory ${projectEntry.name}: ${dirError.message}`);
          }
        }
      }
    } catch (error) {
      if (error.name !== 'NotFoundError') {
        console.warn(`Error reading projects directory: ${error.message}`);
      }
    }

    // Read debug logs (fallback for additional data)
    try {
      const debugHandle = await directoryHandle.getDirectoryHandle('debug');

      for await (const entry of debugHandle.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.log')) {
          try {
            const fileHandle = await debugHandle.getFileHandle(entry.name);
            const file = await fileHandle.getFile();
            const content = await file.text();
            const logMetrics = parseDebugLog(content);

            // Only add debug log tokens if we didn't get any from session files
            if (allSessions.length === 0) {
              data.totalTokens += logMetrics.tokens;
            }

            for (const [model, count] of logMetrics.models) {
              modelCounts.set(model, (modelCounts.get(model) || 0) + count);
            }
          } catch (fileError) {
            console.warn(`Error reading debug log ${entry.name}: ${fileError.message}`);
          }
        }
      }
    } catch (error) {
      if (error.name !== 'NotFoundError') {
        console.warn(`Error reading debug directory: ${error.message}`);
      }
    }

    // Process sessions
    if (allSessions.length > 0) {
      // Calculate total tokens from sessions
      const sessionTokens = allSessions.reduce((sum, s) => sum + s.tokens, 0);
      data.totalTokens += sessionTokens;

      // Count sessions today
      const today = new Date().toISOString().split('T')[0];
      data.sessionsToday = allSessions.filter((s) => {
        const sessionDate = s.timestamp.toISOString().split('T')[0];
        return sessionDate === today;
      }).length;

      // Aggregate tokens by day
      data.tokensByDay = aggregateByDay(allSessions);

      // Build model distribution from sessions
      for (const session of allSessions) {
        if (session.model) {
          modelCounts.set(session.model, (modelCounts.get(session.model) || 0) + 1);
        }
      }

      // Get recent sessions (last 10)
      data.recentSessions = allSessions
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, 10)
        .map((s) => ({
          project: s.project,
          timestamp: s.timestamp,
          tokens: s.tokens,
          model: s.model,
        }));
    }

    // Convert model counts to distribution
    data.modelDistribution = Array.from(modelCounts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    data.lastUpdated = new Date();

    // Update cache
    cache.local = data;
    cache.localTimestamp = Date.now();

    return data;
  } catch (error) {
    throw new Error(`Failed to load local data: ${error.message}`);
  }
}

/**
 * Loads usage data from a FileList (fallback for Safari/Firefox).
 * @param {FileList} files - Files from input[webkitdirectory]
 * @returns {Promise<Object>} Aggregated usage data
 */
export async function loadLocalDataFromFiles(files) {
  // Check cache
  if (cache.local && cache.localTimestamp && Date.now() - cache.localTimestamp < CACHE_TTL_MS) {
    return cache.local;
  }

  if (!files || files.length === 0) {
    throw new Error('No files provided. Please select the ~/.claude/ directory.');
  }

  const data = createEmptyData();
  const allSessions = [];
  const modelCounts = new Map();

  try {
    // Convert FileList to array for easier processing
    const fileArray = Array.from(files);

    // Find and read project session files (this is where the real token data is)
    const sessionFiles = fileArray.filter(f =>
      f.webkitRelativePath.includes('/projects/') &&
      f.name.endsWith('.jsonl') &&
      !f.name.includes('sessions-index')
    );

    for (const sessionFile of sessionFiles) {
      try {
        const content = await sessionFile.text();
        // Extract project name from path like ".claude/projects/-Users-foo-bar/session.jsonl"
        const pathParts = sessionFile.webkitRelativePath.split('/');
        const projectsIndex = pathParts.indexOf('projects');
        const projectName = projectsIndex >= 0 && pathParts[projectsIndex + 1]
          ? pathParts[projectsIndex + 1]
          : 'Unknown';

        const sessionData = parseProjectSessionFile(content, projectName);

        if (sessionData.totalTokens > 0) {
          allSessions.push({
            project: sessionData.project,
            timestamp: sessionData.timestamp,
            tokens: sessionData.totalTokens,
            model: sessionData.models.size > 0 ? Array.from(sessionData.models.keys())[0] : 'claude',
            inputTokens: sessionData.inputTokens,
            outputTokens: sessionData.outputTokens,
          });

          for (const [model, count] of sessionData.models) {
            modelCounts.set(model, (modelCounts.get(model) || 0) + count);
          }
        }
      } catch (error) {
        console.warn(`Error reading session file ${sessionFile.name}: ${error.message}`);
      }
    }

    // Find and read debug logs (fallback)
    const debugLogs = fileArray.filter(f => f.webkitRelativePath.includes('/debug/') && f.name.endsWith('.log'));
    for (const logFile of debugLogs) {
      try {
        const content = await logFile.text();
        const logMetrics = parseDebugLog(content);

        // Only add debug tokens if no session data found
        if (allSessions.length === 0) {
          data.totalTokens += logMetrics.tokens;
        }

        for (const [model, count] of logMetrics.models) {
          modelCounts.set(model, (modelCounts.get(model) || 0) + count);
        }
      } catch (error) {
        console.warn(`Error reading debug log ${logFile.name}: ${error.message}`);
      }
    }

    // Process sessions
    if (allSessions.length > 0) {
      const sessionTokens = allSessions.reduce((sum, s) => sum + s.tokens, 0);
      data.totalTokens += sessionTokens;

      const today = new Date().toISOString().split('T')[0];
      data.sessionsToday = allSessions.filter((s) => {
        const sessionDate = s.timestamp.toISOString().split('T')[0];
        return sessionDate === today;
      }).length;

      data.tokensByDay = aggregateByDay(allSessions);

      for (const session of allSessions) {
        if (session.model) {
          modelCounts.set(session.model, (modelCounts.get(session.model) || 0) + 1);
        }
      }

      data.recentSessions = allSessions
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, 10)
        .map((s) => ({
          project: s.project,
          timestamp: s.timestamp,
          tokens: s.tokens,
          model: s.model,
        }));
    }

    data.modelDistribution = Array.from(modelCounts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    data.lastUpdated = new Date();

    cache.local = data;
    cache.localTimestamp = Date.now();

    return data;
  } catch (error) {
    throw new Error(`Failed to load local data: ${error.message}`);
  }
}

/**
 * Fetches usage data from the Anthropic Admin API.
 * @param {string} apiKey - Anthropic Admin API key
 * @param {string} organizationId - Organization ID
 * @param {Object} options - Optional parameters
 * @param {Date} options.startDate - Start date for reports (default: 30 days ago)
 * @param {Date} options.endDate - End date for reports (default: today)
 * @returns {Promise<Object>} Aggregated usage data
 */
export async function loadApiData(apiKey, organizationId, options = {}) {
  // Check cache
  const cacheKey = `${organizationId}-${options.startDate}-${options.endDate}`;
  if (cache.api && cache.apiTimestamp && Date.now() - cache.apiTimestamp < CACHE_TTL_MS) {
    return cache.api;
  }

  if (!apiKey) {
    throw new Error('API key is required. Please provide a valid Anthropic Admin API key.');
  }

  if (!organizationId) {
    throw new Error('Organization ID is required.');
  }

  const baseUrl = `https://api.anthropic.com/v1/organizations/${organizationId}`;

  const startDate = options.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const endDate = options.endDate || new Date();

  const startDateStr = startDate.toISOString().split('T')[0];
  const endDateStr = endDate.toISOString().split('T')[0];

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'anthropic-version': '2023-06-01',
  };

  const data = createEmptyData();

  try {
    // Fetch all reports in parallel
    const [usageResponse, costResponse, codeResponse] = await Promise.all([
      fetch(`${baseUrl}/usage_report/messages?start_date=${startDateStr}&end_date=${endDateStr}`, {
        headers,
      }),
      fetch(`${baseUrl}/cost_report?start_date=${startDateStr}&end_date=${endDateStr}`, { headers }),
      fetch(`${baseUrl}/usage_report/claude_code?start_date=${startDateStr}&end_date=${endDateStr}`, {
        headers,
      }),
    ]);

    // Process usage report
    if (usageResponse.ok) {
      const usageData = await usageResponse.json();

      if (usageData.data && Array.isArray(usageData.data)) {
        const modelTokens = new Map();
        const dailyTokens = new Map();

        for (const entry of usageData.data) {
          const tokens = (entry.input_tokens || 0) + (entry.output_tokens || 0);
          data.totalTokens += tokens;

          // Aggregate by model
          if (entry.model) {
            modelTokens.set(entry.model, (modelTokens.get(entry.model) || 0) + tokens);
          }

          // Aggregate by day
          if (entry.date) {
            dailyTokens.set(entry.date, (dailyTokens.get(entry.date) || 0) + tokens);
          }
        }

        // Build model distribution
        data.modelDistribution = Array.from(modelTokens.entries())
          .map(([label, value]) => ({ label, value }))
          .sort((a, b) => b.value - a.value);

        // Build tokens by day
        data.tokensByDay = Array.from(dailyTokens.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, value]) => ({ date, value }));
      }
    } else {
      const errorText = await usageResponse.text();
      console.warn(`Failed to fetch usage report: ${usageResponse.status} - ${errorText}`);
    }

    // Process cost report
    if (costResponse.ok) {
      const costData = await costResponse.json();

      if (costData.data && Array.isArray(costData.data)) {
        for (const entry of costData.data) {
          data.totalCost += entry.cost_usd || entry.cost || 0;
        }
      } else if (typeof costData.total_cost_usd === 'number') {
        data.totalCost = costData.total_cost_usd;
      }
    } else {
      const errorText = await costResponse.text();
      console.warn(`Failed to fetch cost report: ${costResponse.status} - ${errorText}`);
    }

    // Process Claude Code productivity metrics
    if (codeResponse.ok) {
      const codeData = await codeResponse.json();

      if (codeData.data && Array.isArray(codeData.data)) {
        // Count sessions today
        const today = new Date().toISOString().split('T')[0];

        for (const entry of codeData.data) {
          if (entry.date === today) {
            data.sessionsToday += entry.sessions || entry.session_count || 1;
          }

          // Build recent sessions from productivity data
          if (entry.sessions_detail && Array.isArray(entry.sessions_detail)) {
            for (const session of entry.sessions_detail) {
              data.recentSessions.push({
                project: session.project || session.workspace || 'Unknown',
                timestamp: new Date(session.timestamp || entry.date),
                tokens: (session.input_tokens || 0) + (session.output_tokens || 0),
                model: session.model || 'claude-3-opus',
              });
            }
          }
        }

        // Sort recent sessions by timestamp and limit to 10
        data.recentSessions = data.recentSessions
          .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
          .slice(0, 10);
      }
    } else {
      const errorText = await codeResponse.text();
      console.warn(`Failed to fetch Claude Code report: ${codeResponse.status} - ${errorText}`);
    }

    data.lastUpdated = new Date();

    // Update cache
    cache.api = data;
    cache.apiTimestamp = Date.now();

    return data;
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Network error: Unable to reach the Anthropic API. Please check your internet connection.');
    }
    throw new Error(`Failed to load API data: ${error.message}`);
  }
}

/**
 * Clears the in-memory cache for fresh data retrieval.
 */
export function clearCache() {
  cache = {
    local: null,
    api: null,
    localTimestamp: null,
    apiTimestamp: null,
  };
}

/**
 * Checks if cached data is available and not expired.
 * @param {'local' | 'api'} source - The data source to check
 * @returns {boolean} True if valid cached data exists
 */
export function hasCachedData(source) {
  const timestamp = source === 'local' ? cache.localTimestamp : cache.apiTimestamp;
  const data = source === 'local' ? cache.local : cache.api;

  return data !== null && timestamp !== null && Date.now() - timestamp < CACHE_TTL_MS;
}

/**
 * Merges data from multiple sources, preferring API data for overlapping fields.
 * @param {Object} localData - Data from local files
 * @param {Object} apiData - Data from API
 * @returns {Object} Merged data structure
 */
export function mergeData(localData, apiData) {
  if (!localData && !apiData) {
    return createEmptyData();
  }

  if (!localData) return { ...apiData };
  if (!apiData) return { ...localData };

  // Prefer API data for totals, merge arrays
  return {
    totalTokens: apiData.totalTokens || localData.totalTokens,
    totalCost: apiData.totalCost || localData.totalCost,
    sessionsToday: Math.max(apiData.sessionsToday, localData.sessionsToday),
    tokensByDay: apiData.tokensByDay.length > 0 ? apiData.tokensByDay : localData.tokensByDay,
    modelDistribution:
      apiData.modelDistribution.length > 0 ? apiData.modelDistribution : localData.modelDistribution,
    recentSessions: [...apiData.recentSessions, ...localData.recentSessions]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 10),
    lastUpdated: new Date(),
  };
}

/**
 * Generates mock data for demo purposes.
 * @returns {Object} Mock usage data
 */
export function generateMockData() {
  const now = new Date();
  const days = 30;

  // Generate token usage by day (last 30 days)
  const tokensByDay = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    // Generate realistic-looking usage with some variance
    const baseTokens = 30000 + Math.random() * 50000;
    const dayOfWeek = date.getDay();
    // Lower usage on weekends
    const weekendFactor = dayOfWeek === 0 || dayOfWeek === 6 ? 0.4 : 1;
    const value = Math.round(baseTokens * weekendFactor * (0.7 + Math.random() * 0.6));

    tokensByDay.push({ date: dateStr, value });
  }

  // Calculate totals
  const totalTokens = tokensByDay.reduce((sum, d) => sum + d.value, 0);

  // Cost estimate: ~£0.0024 per 1K tokens (rough average across models, USD converted to GBP)
  const totalCost = Math.round((totalTokens / 1000) * 0.0024 * 100) / 100;

  // Sessions today
  const sessionsToday = 5 + Math.floor(Math.random() * 15);

  // Model distribution
  const modelDistribution = [
    { label: 'Claude Opus 4.5', value: Math.round(totalTokens * 0.45) },
    { label: 'Claude Sonnet', value: Math.round(totalTokens * 0.40) },
    { label: 'Claude Haiku', value: Math.round(totalTokens * 0.15) },
  ];

  // Recent sessions
  const projectNames = [
    'claude-dashboard',
    'api-refactor',
    'bug-fixes',
    'feature-auth',
    'docs-update',
    'perf-testing',
    'code-review',
    'data-migration',
  ];
  const models = ['claude-opus-4-5', 'claude-sonnet-4', 'claude-haiku-3'];

  const recentSessions = [];
  for (let i = 0; i < 10; i++) {
    const hoursAgo = Math.floor(Math.random() * 72); // Up to 3 days ago
    const timestamp = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
    recentSessions.push({
      project: projectNames[Math.floor(Math.random() * projectNames.length)],
      timestamp,
      tokens: 5000 + Math.floor(Math.random() * 85000),
      model: models[Math.floor(Math.random() * models.length)],
    });
  }

  // Sort by timestamp descending
  recentSessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  return {
    totalTokens,
    totalCost,
    sessionsToday,
    tokensByDay,
    modelDistribution,
    recentSessions,
    lastUpdated: now,
  };
}
