import { getDatabase } from './database';

export interface TabEvent {
  ts: number;
  type: string;
  payload: any;
}

export interface TabState {
  tabId: number;
  windowId: number;
  url?: string;
  domain: string;
  title: string;
  active?: boolean;
}

// Process incoming event and update database
export function processEvent(event: TabEvent) {
  const db = getDatabase();
  const { ts, type, payload } = event;

  // Store raw event
  db.prepare(`
    INSERT INTO events (ts, type, payload_json)
    VALUES (?, ?, ?)
  `).run(ts, type, JSON.stringify(payload));

  // Update tab state based on event type
  switch (type) {
    case 'TAB_CREATED':
    case 'TAB_SYNC':
      handleTabCreatedOrSync(payload);
      break;
    case 'TAB_UPDATED':
      handleTabUpdated(payload);
      break;
    case 'TAB_FOCUSED':
      handleTabFocused(payload);
      break;
    case 'TAB_CLOSED':
      handleTabClosed(payload);
      break;
    case 'WINDOW_FOCUSED':
      // Window focus is tracked but doesn't directly update tab metrics
      break;
  }
}

function handleTabCreatedOrSync(payload: TabState) {
  const db = getDatabase();
  const now = Date.now();
  
  const existing = db.prepare(`
    SELECT * FROM tabs WHERE tab_id = ?
  `).get(payload.tabId) as any;

  if (existing) {
    // Update last_seen
    db.prepare(`
      UPDATE tabs 
      SET last_seen_ts = ?, 
          title = COALESCE(?, title),
          url = COALESCE(?, url),
          domain = COALESCE(?, domain),
          window_id = ?,
          is_open = 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE tab_id = ?
    `).run(
      now,
      payload.title,
      payload.url,
      payload.domain,
      payload.windowId,
      payload.tabId
    );
  } else {
    // Insert new tab
    db.prepare(`
      INSERT INTO tabs (
        tab_id, first_seen_ts, last_seen_ts, last_active_ts,
        title, url, domain, window_id, is_open
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      payload.tabId,
      now,
      now,
      payload.active ? now : null,
      payload.title || '',
      payload.url,
      payload.domain,
      payload.windowId
    );
  }
}

function handleTabUpdated(payload: TabState & { urlChanged?: boolean; titleChanged?: boolean }) {
  const db = getDatabase();
  const now = Date.now();
  
  db.prepare(`
    UPDATE tabs 
    SET last_seen_ts = ?,
        title = COALESCE(?, title),
        url = CASE WHEN ? = 1 THEN ? ELSE url END,
        domain = CASE WHEN ? = 1 THEN ? ELSE domain END,
        updated_at = CURRENT_TIMESTAMP
    WHERE tab_id = ?
  `).run(
    now,
    payload.title,
    payload.urlChanged ? 1 : 0,
    payload.url,
    payload.urlChanged ? 1 : 0,
    payload.domain,
    payload.tabId
  );
}

function handleTabFocused(payload: { tabId: number; windowId: number; ts: number }) {
  const db = getDatabase();
  const now = payload.ts || Date.now();
  
  // Get previous focus end time for this tab
  const tab = db.prepare(`
    SELECT last_active_ts, total_focus_ms, focus_count FROM tabs WHERE tab_id = ?
  `).get(payload.tabId) as any;

  if (tab) {
    // If there was a previous focus, calculate duration
    let additionalFocusMs = 0;
    if (tab.last_active_ts) {
      // Estimate: if last active was more than 5 minutes ago, don't count it
      // Otherwise, count the gap as focus time (simplified heuristic)
      const gap = now - tab.last_active_ts;
      if (gap < 5 * 60 * 1000) {
        additionalFocusMs = gap;
      }
    }

    // Update tab metrics
    db.prepare(`
      UPDATE tabs 
      SET last_active_ts = ?,
          total_focus_ms = total_focus_ms + ?,
          focus_count = focus_count + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE tab_id = ?
    `).run(now, additionalFocusMs, payload.tabId);

    // End previous session if exists
    db.prepare(`
      UPDATE sessions 
      SET end_ts = ?, duration_ms = ? - start_ts
      WHERE tab_id = ? AND end_ts IS NULL
    `).run(now - 1, now - 1, payload.tabId);

    // Start new session
    db.prepare(`
      INSERT INTO sessions (tab_id, start_ts)
      VALUES (?, ?)
    `).run(payload.tabId, now);
  } else {
    // Tab not in DB yet, create it
    handleTabCreatedOrSync({
      tabId: payload.tabId,
      windowId: payload.windowId,
      domain: 'unknown',
      title: '',
      active: true
    });
    handleTabFocused(payload); // Retry
  }
}

function handleTabClosed(payload: { tabId: number; windowId: number; ts: number }) {
  const db = getDatabase();
  const now = payload.ts || Date.now();
  
  // Mark tab as closed
  db.prepare(`
    UPDATE tabs 
    SET is_open = 0,
        last_seen_ts = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE tab_id = ?
  `).run(now, payload.tabId);

  // End any active sessions
  db.prepare(`
    UPDATE sessions 
    SET end_ts = ?, duration_ms = ? - start_ts
    WHERE tab_id = ? AND end_ts IS NULL
  `).run(now, now, payload.tabId);
}

// Compute tab metrics for insights
export interface TabMetrics {
  tabId: number;
  title: string;
  domain: string;
  url?: string;
  openAgeHours: number;
  lastActiveHours: number;
  totalFocusSeconds: number;
  focusCount: number;
  isOpen: boolean;
  snoozedUntil?: number;
}

export function computeTabMetrics(): TabMetrics[] {
  const db = getDatabase();
  const now = Date.now();
  
  const tabs = db.prepare(`
    SELECT 
      tab_id,
      title,
      domain,
      url,
      first_seen_ts,
      last_active_ts,
      total_focus_ms,
      focus_count,
      is_open,
      snoozed_until
    FROM tabs
    ORDER BY last_active_ts DESC NULLS LAST
  `).all() as any[];

  return tabs.map(tab => ({
    tabId: tab.tab_id,
    title: tab.title || 'Untitled',
    domain: tab.domain || 'unknown',
    url: tab.url,
    openAgeHours: (now - tab.first_seen_ts) / (1000 * 60 * 60),
    lastActiveHours: tab.last_active_ts 
      ? (now - tab.last_active_ts) / (1000 * 60 * 60)
      : Infinity,
    totalFocusSeconds: tab.total_focus_ms / 1000,
    focusCount: tab.focus_count || 0,
    isOpen: tab.is_open === 1,
    snoozedUntil: tab.snoozed_until || undefined
  }));
}


