// Popup script for extension UI

document.addEventListener('DOMContentLoaded', () => {
  const statusEl = document.getElementById('status');
  const toggleBtn = document.getElementById('toggleBtn');

  function updateStatus() {
    chrome.runtime.sendMessage({ action: 'getStatus' }, (response) => {
      if (chrome.runtime.lastError) {
        statusEl.textContent = 'Error: ' + chrome.runtime.lastError.message;
        statusEl.className = 'status disconnected';
        return;
      }

      const { isPaused, connected } = response || {};
      
      if (isPaused) {
        statusEl.textContent = '⏸ Paused';
        statusEl.className = 'status paused';
        toggleBtn.textContent = 'Resume Logging';
      } else if (connected) {
        statusEl.textContent = '✓ Connected';
        statusEl.className = 'status connected';
        toggleBtn.textContent = 'Pause Logging';
      } else {
        statusEl.textContent = '✗ Disconnected';
        statusEl.className = 'status disconnected';
        toggleBtn.textContent = 'Pause Logging';
      }
    });
  }

  toggleBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'togglePause' }, (response) => {
      updateStatus();
    });
  });

  // Update status on load and every 2 seconds
  updateStatus();
  setInterval(updateStatus, 2000);
});


