// Dashboard JavaScript

const API_BASE = 'http://localhost:3000';

let currentInsights = null;

// Load insights on page load
document.addEventListener('DOMContentLoaded', () => {
  loadInsights();
  
  document.getElementById('refreshBtn').addEventListener('click', loadInsights);
  document.getElementById('generateAdviceBtn').addEventListener('click', generateAdvice);
});

async function loadInsights() {
  try {
    const response = await fetch(`${API_BASE}/api/insights`);
    const data = await response.json();
    currentInsights = data;
    
    renderForgottenTabs(data.forgottenTabs);
    renderTopDomains(data.topDomainsByTime);
  } catch (error) {
    console.error('Error loading insights:', error);
    document.getElementById('forgottenTabs').innerHTML = 
      '<div class="empty">Error loading insights. Is the server running?</div>';
  }
}

function renderForgottenTabs(tabs) {
  const container = document.getElementById('forgottenTabs');
  
  if (tabs.length === 0) {
    container.innerHTML = '<div class="empty">No forgotten tabs found. Great job! 🎉</div>';
    return;
  }
  
  container.innerHTML = tabs.map(tab => `
    <div class="tab-item">
      <div class="tab-info">
        <div class="tab-title">${escapeHtml(tab.title)}</div>
        <div class="tab-domain">${escapeHtml(tab.domain)}</div>
        <div class="tab-evidence">${escapeHtml(tab.evidence)}</div>
      </div>
      <div class="tab-actions">
        <button class="btn-primary btn-small btn-snooze" onclick="snoozeTab(${tab.tabId})">
          Snooze 24h
        </button>
        <button class="btn-primary btn-small btn-close" onclick="closeTab(${tab.tabId})">
          Close
        </button>
      </div>
    </div>
  `).join('');
}

function renderTopDomains(domains) {
  const container = document.getElementById('topDomains');
  
  if (domains.length === 0) {
    container.innerHTML = '<div class="empty">No domain data yet</div>';
    return;
  }
  
  container.innerHTML = domains.map(domain => `
    <div class="domain-item">
      <div class="domain-name">${escapeHtml(domain.domain)}</div>
      <div class="domain-stats">
        ${formatTime(domain.totalSeconds)} total<br>
        ${domain.tabCount} tab${domain.tabCount !== 1 ? 's' : ''}
      </div>
    </div>
  `).join('');
}

async function generateAdvice() {
  const btn = document.getElementById('generateAdviceBtn');
  const container = document.getElementById('advice');
  
  btn.disabled = true;
  btn.textContent = 'Generating...';
  container.innerHTML = '<div class="loading">Generating advice...</div>';
  
  try {
    const response = await fetch(`${API_BASE}/api/advice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    const advice = await response.json();
    renderAdvice(advice);
  } catch (error) {
    console.error('Error generating advice:', error);
    container.innerHTML = '<div class="empty">Error generating advice. Check console for details.</div>';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Generate Advice';
  }
}

function renderAdvice(advice) {
  const container = document.getElementById('advice');
  
  let html = `
    <div class="advice-section">
      <h3>Next Steps <span class="source-badge">${advice.source}</span></h3>
      <ul class="advice-list">
        ${advice.nextSteps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}
      </ul>
    </div>
  `;
  
  if (advice.tabsToClose && advice.tabsToClose.length > 0) {
    html += `
      <div class="advice-section">
        <h3>Tabs to Close</h3>
        ${advice.tabsToClose.map(tab => `
          <div class="tab-close-item">
            <div class="tab-close-title">${escapeHtml(tab.title)}</div>
            <div class="tab-close-reason">${escapeHtml(tab.reason)}</div>
          </div>
        `).join('')}
      </div>
    `;
  }
  
  if (advice.clarifyingQuestion) {
    html += `
      <div class="advice-section">
        <h3>Question</h3>
        <div class="question">${escapeHtml(advice.clarifyingQuestion)}</div>
      </div>
    `;
  }
  
  container.innerHTML = html;
}

async function snoozeTab(tabId) {
  try {
    const response = await fetch(`${API_BASE}/api/tabs/${tabId}/snooze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hours: 24 })
    });
    
    if (response.ok) {
      alert('Tab snoozed for 24 hours');
      loadInsights();
    } else {
      alert('Error snoozing tab');
    }
  } catch (error) {
    console.error('Error snoozing tab:', error);
    alert('Error snoozing tab');
  }
}

async function closeTab(tabId) {
  if (!confirm('Mark this tab as closed?')) return;
  
  try {
    const response = await fetch(`${API_BASE}/api/tabs/${tabId}/close`, {
      method: 'POST'
    });
    
    if (response.ok) {
      alert('Tab marked as closed');
      loadInsights();
    } else {
      alert('Error closing tab');
    }
  } catch (error) {
    console.error('Error closing tab:', error);
    alert('Error closing tab');
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatTime(seconds) {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  } else if (seconds < 3600) {
    return `${Math.round(seconds / 60)}m`;
  } else {
    return `${Math.round(seconds / 3600)}h`;
  }
}


