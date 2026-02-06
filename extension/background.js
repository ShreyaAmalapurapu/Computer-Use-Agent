// Productivity Agent - Background Service Worker
// Tracks tab lifecycle and window focus events

const WS_URL = 'ws://localhost:8787';
const SYNC_INTERVAL_MS = 60000; // 60 seconds
const DENYLIST_DOMAINS = [
  'accounts.google.com',
  'login.microsoftonline.com',
  'auth0.com',
  'okta.com',
  'bank',
  'chase.com',
  'bankofamerica.com',
  'wellsfargo.com',
  'payment',
  'paypal.com',
  'stripe.com'
];

let ws = null;
let reconnectAttempts = 0;
let eventBuffer = [];
let isPaused = false;
let syncInterval = null;

// Initialize WebSocket connection
function connectWebSocket() {
  if (ws && ws.readyState === WebSocket.OPEN) return;

  try {
    ws = new WebSocket(WS_URL);
    
    ws.onopen = () => {
      console.log('[Productivity Agent] WebSocket connected');
      reconnectAttempts = 0;
      // Send buffered events
      flushEventBuffer();
    };
    
    ws.onerror = (error) => {
      console.error('[Productivity Agent] WebSocket error:', error);
    };
    
    ws.onclose = () => {
      console.log('[Productivity Agent] WebSocket closed, reconnecting...');
      ws = null;
      setTimeout(connectWebSocket, Math.min(1000 * Math.pow(2, reconnectAttempts), 30000));
      reconnectAttempts++;
    };
  } catch (error) {
    console.error('[Productivity Agent] Failed to connect:', error);
  }
}

// Send event to backend
function sendEvent(type, payload) {
  if (isPaused) return;

  const event = {
    ts: Date.now(),
    type,
    payload
  };

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  } else {
    // Buffer events if disconnected
    eventBuffer.push(event);
    if (eventBuffer.length > 1000) {
      eventBuffer.shift(); // Keep buffer size manageable
    }
  }
}

// Flush buffered events
function flushEventBuffer() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  
  while (eventBuffer.length > 0) {
    const event = eventBuffer.shift();
    ws.send(JSON.stringify(event));
  }
}

// Redact sensitive URLs
function redactUrl(url) {
  try {
    const urlObj = new URL(url);
    const domain = urlObj.hostname.toLowerCase();
    
    for (const denylistDomain of DENYLIST_DOMAINS) {
      if (domain.includes(denylistDomain)) {
        return {
          domain: urlObj.hostname,
          redacted: true
        };
      }
    }
    
    return {
      domain: urlObj.hostname,
      fullUrl: url,
      redacted: false
    };
  } catch (e) {
    return {
      domain: 'unknown',
      fullUrl: url,
      redacted: false
    };
  }
}

// Sync current tabs state (reconcile missed events)
async function syncCurrentTabs() {
  if (isPaused) return;

  try {
    const tabs = await chrome.tabs.query({});
    const windows = await chrome.windows.getAll();
    
    for (const tab of tabs) {
      const urlInfo = redactUrl(tab.url || '');
      sendEvent('TAB_SYNC', {
        tabId: tab.id,
        windowId: tab.windowId,
        url: urlInfo.redacted ? undefined : tab.url,
        domain: urlInfo.domain,
        title: tab.title,
        active: tab.active,
        openerTabId: tab.openerTabId
      });
    }
  } catch (error) {
    console.error('[Productivity Agent] Sync error:', error);
  }
}

// Tab lifecycle events
chrome.tabs.onCreated.addListener((tab) => {
  const urlInfo = redactUrl(tab.url || '');
  sendEvent('TAB_CREATED', {
    tabId: tab.id,
    windowId: tab.windowId,
    url: urlInfo.redacted ? undefined : tab.url,
    domain: urlInfo.domain,
    title: tab.title || '',
    openerTabId: tab.openerTabId
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.title) {
    const urlInfo = redactUrl(tab.url || '');
    sendEvent('TAB_UPDATED', {
      tabId,
      windowId: tab.windowId,
      url: urlInfo.redacted ? undefined : tab.url,
      domain: urlInfo.domain,
      title: tab.title || '',
      urlChanged: !!changeInfo.url,
      titleChanged: !!changeInfo.title
    });
  }
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  sendEvent('TAB_FOCUSED', {
    tabId: activeInfo.tabId,
    windowId: activeInfo.windowId,
    ts: Date.now()
  });
});

chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  sendEvent('TAB_CLOSED', {
    tabId,
    windowId: removeInfo.windowId,
    ts: Date.now()
  });
});

// Window focus events
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId !== chrome.windows.WINDOW_ID_NONE) {
    sendEvent('WINDOW_FOCUSED', {
      windowId,
      ts: Date.now()
    });
  }
});

// Initialize
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Productivity Agent] Extension installed');
  connectWebSocket();
  syncCurrentTabs();
  
  // Start periodic sync
  syncInterval = setInterval(syncCurrentTabs, SYNC_INTERVAL_MS);
});

chrome.runtime.onStartup.addListener(() => {
  console.log('[Productivity Agent] Extension started');
  connectWebSocket();
  syncCurrentTabs();
  
  if (!syncInterval) {
    syncInterval = setInterval(syncCurrentTabs, SYNC_INTERVAL_MS);
  }
});

// Handle pause/resume from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'togglePause') {
    isPaused = !isPaused;
    chrome.storage.local.set({ isPaused });
    sendResponse({ isPaused });
  } else if (message.action === 'getStatus') {
    chrome.storage.local.get(['isPaused'], (result) => {
      isPaused = result.isPaused || false;
      sendResponse({ isPaused, connected: ws && ws.readyState === WebSocket.OPEN });
    });
    return true; // Async response
  }
});

// Load pause state on startup
chrome.storage.local.get(['isPaused'], (result) => {
  isPaused = result.isPaused || false;
});

// Connect on service worker startup
connectWebSocket();


