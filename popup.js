// Popup script for BrainByte
// Handles summarization, quiz generation, and chat using Chrome's built-in AI

let currentSession = null;
let selectedText = '';

// Theme toggle
document.getElementById('themeToggle').addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  document.querySelector('.theme-icon').textContent = newTheme === 'dark' ? '☀️' : '🌙';
});

// Tab switching
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`${btn.dataset.tab}-tab`).classList.add('active');
  });
});

// Show status message
function showStatus(message, type = 'info') {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = `status show ${type}`;
  setTimeout(() => {
    status.classList.remove('show');
  }, 3000);
}

// Get selected text from active tab
async function getSelectedText() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getSelectedText' });
    return response.selectedText;
  } catch (error) {
    console.error('Error getting selected text:', error);
    return null;
  }
}
//getSession helper
async function getSession() {
  // If session is already being created or exists, reuse it
  if (sessionPromise) return sessionPromise;

  sessionPromise = (async () => {
    const available = await LanguageModel.availability();
    if (available === "unavailable") {
      throw new Error("⚠️ LanguageModel API unavailable. Enable it in chrome://flags.");
    }

    const model = await LanguageModel.create({
  initialPrompts: [
    {
      role: "system",
      content: "You are an AI that can generate quizzes and chat with users. Keep answers clear, concise, and friendly."
    },
    {
      role: "user",
      content: "If the user selects text, generate a quiz. If they chat, respond normally."
    }
  ],
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
});


    console.log("✅ LanguageModel session ready!");
    return model;
  })();

  return sessionPromise;
}
// Summarize functionality
document.getElementById('selectTextBtn').addEventListener('click', async () => {
  const text = await getSelectedText();
  if (!text) {
    showStatus('Please select some text on the page first', 'error');
    return;
  }
  
  selectedText = text;
  showStatus('Summarizing...', 'info');
  
  try {
    // Use Chrome's Summarizer API
    
    
    const summarizer = await Summarizer.create({
      sharedContext: "Summarize user-selected text for clarity.",
      type: "key-points",
      format: "markdown",
      length: "medium",
    });
    const summary = await summarizer.summarize(text);
    
    document.getElementById('summaryResult').innerHTML = summary;
    showStatus('Summary generated!', 'success');
  } catch (error) {
    console.error('Summarization error:', error);
    showStatus('Error generating summary', 'error');
  }
});

// Open in study page
document.getElementById('openStudyPageBtn').addEventListener('click', async () => {
  const text = await getSelectedText();
  if (!text) {
    showStatus('Please select some text on the page first', 'error');
    return;
  }
  
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.runtime.sendMessage({
    action: 'openStudyPage',
    selectedText: text,
    action: 'summarize',
    pageUrl: tab.url,
    pageTitle: tab.title
  });
});

// Quiz functionality with topics
document.getElementById('selectTextQuizBtn').addEventListener('click', async () => {
  const text = await getSelectedText();
  if (!text) {
    showStatus('Please select some text on the page first', 'error');
    return;
  }
  
  selectedText = text;
  showStatus('Generating quiz...', 'info');
  
  try {
    // Check if Language Model is available
    const available = await LanguageModel.availability();
    if (available === 'unavailable') {
      showStatus('Language Model not available', 'error');
      return;
    }
    
    // Create session with schema for structured output
    const session = await getSession();
    
    // Updated schema to include topics
    const schema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          answer: { type: 'string' },
          topics: { type: 'array', items: { type: 'string' } }
        },
        required: ['question', 'options', 'answer', 'topics']
      }
    };
    
    const prompt = `Generate 5 multiple choice questions from this text. For each question:
1. Create a clear question
2. Provide exactly 4 options
3. Specify the correct answer (must match one option exactly)
4. List 2-3 relevant topic tags (short, lowercase, like "search", "algorithms", "logic")

Text: ${text}

Return ONLY a JSON array matching this schema: ${JSON.stringify(schema)}`;
    
    const result = await session.prompt(prompt,{
      responseConstraint: schema,
    });
    const questions = JSON.parse(result);
    
    displayQuiz(questions);
    showStatus('Quiz generated!', 'success');
  } catch (error) {
    console.error('Quiz generation error:', error);
    showStatus('Error generating quiz', 'error');
  }
});

// Display quiz in popup
function displayQuiz(questions) {
  const container = document.getElementById('quizResult');
  container.innerHTML = '';
  
  questions.forEach((q, index) => {
    const questionDiv = document.createElement('div');
    questionDiv.className = 'quiz-question';
    
    const questionTitle = document.createElement('h3');
    questionTitle.textContent = `${index + 1}. ${q.question}`;
    questionDiv.appendChild(questionTitle);
    
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'quiz-options';
    
    q.options.forEach(option => {
      const optionBtn = document.createElement('button');
      optionBtn.className = 'quiz-option';
      optionBtn.textContent = option;
      optionBtn.addEventListener('click', () => handleQuizAnswer(optionBtn, option, q.answer, optionsDiv));
      optionsDiv.appendChild(optionBtn);
    });
    
    questionDiv.appendChild(optionsDiv);
    container.appendChild(questionDiv);
  });
}

// Handle quiz answer
function handleQuizAnswer(btn, selected, correct, container) {
  const buttons = container.querySelectorAll('.quiz-option');
  buttons.forEach(b => b.disabled = true);
  
  if (selected === correct) {
    btn.classList.add('correct');
  } else {
    btn.classList.add('incorrect');
    buttons.forEach(b => {
      if (b.textContent === correct) {
        b.classList.add('correct');
      }
    });
  }
}

// Open quiz in study page
document.getElementById('openQuizStudyPageBtn').addEventListener('click', async () => {
  const text = await getSelectedText();
  if (!text) {
    showStatus('Please select some text on the page first', 'error');
    return;
  }
  
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.runtime.sendMessage({
    action: 'openStudyPage',
    selectedText: text,
    action: 'quiz',
    pageUrl: tab.url,
    pageTitle: tab.title
  });
});

// Chat functionality
document.getElementById('chatSendBtn').addEventListener('click', sendChatMessage);
document.getElementById('chatInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendChatMessage();
});

async function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  if (!message) return;
  
  addChatMessage(message, 'user');
  input.value = '';
  
  try {
    if (!currentSession) {
      const available = await LanguageModel.availability();
      if (available === 'unavailable') {
        addChatMessage('Language Model not available', 'assistant');
        return;
      }
      currentSession = await getSession();
    }
    
    const response = await currentSession.prompt(message);
    addChatMessage(response, 'assistant');
  } catch (error) {
    console.error('Chat error:', error);
    addChatMessage('Error processing message', 'assistant');
  }
}

function addChatMessage(text, sender) {
  const messagesDiv = document.getElementById('chatMessages');
  const messageDiv = document.createElement('div');
  messageDiv.className = `chat-message ${sender}`;
  messageDiv.textContent = text;
  messagesDiv.appendChild(messageDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}