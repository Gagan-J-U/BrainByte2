// Background service worker for BrainByte extension
// Handles context menu creation and study page navigation

// Create context menu items on installation
chrome.runtime.onInstalled.addListener(() => {
  // Create parent menu item
  chrome.contextMenus.create({
    id: 'brainbyte_parent',
    title: 'BrainByte',
    contexts: ['selection']
  });

  // Create sub-menu for summarize
  chrome.contextMenus.create({
    id: 'brainbyte_study_summarize',
    parentId: 'brainbyte_parent',
    title: 'Summarize in Study Page',
    contexts: ['selection']
  });

  // Create sub-menu for quiz
  chrome.contextMenus.create({
    id: 'brainbyte_study_quiz',
    parentId: 'brainbyte_parent',
    title: 'Quiz in Study Page',
    contexts: ['selection']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'brainbyte_study_summarize' || 
      info.menuItemId === 'brainbyte_study_quiz') {
    
    const action = info.menuItemId === 'brainbyte_study_summarize' ? 'summarize' : 'quiz';
    const selectedText = info.selectionText;
    
    // Generate unique section ID
    const sectionId = `section-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
    
    // Get page info
    const pageUrl = tab.url;
    const pageTitle = tab.title;
    
    // Store the section data temporarily
    const tempData = {
      sectionId,
      originalText: selectedText,
      url: pageUrl,
      title: pageTitle,
      action,
      createdAt: Date.now()
    };
    
    await chrome.storage.local.set({ [`temp_${sectionId}`]: tempData });
    
    // Open study page
    const studyUrl = chrome.runtime.getURL(
      `study.html?action=${action}&sectionId=${sectionId}`
    );
    
    chrome.tabs.create({ url: studyUrl });
  }
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'openPopup') {
    chrome.action.openPopup();
  } else if (request.action === 'openStudyPage') {
    const { selectedText, action, pageUrl, pageTitle } = request;
    const sectionId = `section-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
    
    chrome.storage.local.set({
      [`temp_${sectionId}`]: {
        sectionId,
        originalText: selectedText,
        url: pageUrl,
        title: pageTitle,
        action,
        createdAt: Date.now()
      }
    }).then(() => {
      const studyUrl = chrome.runtime.getURL(
        `study.html?action=${action}&sectionId=${sectionId}`
      );
      chrome.tabs.create({ url: studyUrl });
    });
  }
  return true;
});