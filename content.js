// Content script for BrainByte
// Handles text selection, floating button, and blackout overlay

let floatingButton = null;
let blackoutOverlay = null;

// Create floating AI button
function createFloatingButton() {
  if (floatingButton) return floatingButton;
  
  floatingButton = document.createElement('div');
  floatingButton.id = 'brainbyte-floating-btn';
  floatingButton.innerHTML = '🧠';
  floatingButton.style.cssText = `
    position: absolute;
    width: 40px;
    height: 40px;
    background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 999999;
    font-size: 20px;
    transition: transform 0.2s;
    display: none;
  `;
  
  floatingButton.addEventListener('mouseenter', () => {
    floatingButton.style.transform = 'scale(1.1)';
  });
  
  floatingButton.addEventListener('mouseleave', () => {
    floatingButton.style.transform = 'scale(1)';
  });
  
  floatingButton.addEventListener('click', () => {
    const selectedText = window.getSelection().toString().trim();
    if (selectedText) {
      chrome.runtime.sendMessage({
        action: 'openStudyPage',
        selectedText,
        action: 'quiz',
        pageUrl: window.location.href,
        pageTitle: document.title
      });
    }
    hideFloatingButton();
  });
  
  document.body.appendChild(floatingButton);
  return floatingButton;
}

// Show floating button near selection
function showFloatingButton(x, y) {
  const button = createFloatingButton();
  button.style.left = `${x}px`;
  button.style.top = `${y - 50}px`;
  button.style.display = 'flex';
}

// Hide floating button
function hideFloatingButton() {
  if (floatingButton) {
    floatingButton.style.display = 'none';
  }
}

// Handle text selection
document.addEventListener('mouseup', (e) => {
  setTimeout(() => {
    const selectedText = window.getSelection().toString().trim();
    if (selectedText && selectedText.length > 10) {
      const range = window.getSelection().getRangeAt(0);
      const rect = range.getBoundingClientRect();
      showFloatingButton(
        rect.left + rect.width / 2 - 20 + window.scrollX,
        rect.top + window.scrollY
      );
    } else {
      hideFloatingButton();
    }
  }, 10);
});

// Create blackout overlay
function createBlackoutOverlay() {
  if (blackoutOverlay) return blackoutOverlay;
  
  blackoutOverlay = document.createElement('div');
  blackoutOverlay.id = 'brainbyte-blackout';
  blackoutOverlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.7);
    z-index: 999998;
    display: none;
  `;
  
  document.body.appendChild(blackoutOverlay);
  return blackoutOverlay;
}

// Show blackout overlay
function showBlackout() {
  const overlay = createBlackoutOverlay();
  overlay.style.display = 'block';
}

// Hide blackout overlay
function hideBlackout() {
  if (blackoutOverlay) {
    blackoutOverlay.style.display = 'none';
  }
}

// Listen for messages from popup and study page
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getSelectedText') {
    const selectedText = window.getSelection().toString().trim();
    sendResponse({ selectedText });
  } else if (request.action === 'startBlackout') {
    showBlackout();
    sendResponse({ success: true });
  } else if (request.action === 'stopBlackout') {
    hideBlackout();
    sendResponse({ success: true });
  }
  return true;
});