// Study page script for BrainByte
// Implements Best-First Search algorithm for topic recommendations
// Uses Chrome's built-in Summarizer and LanguageModel APIs

// === CONSTANTS ===
const QUIZ_SCHEMA = {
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

// Topic graph for AI search algorithm
// Represents prerequisite relationships between topics
const TOPIC_GRAPH = {
  'introduction-to-ai': ['search', 'logic'],
  'search': ['game-playing', 'planning'],
  'logic': ['expert-systems'],
  'planning': ['expert-systems'],
  'game-playing': [],
  'expert-systems': [],
  'heuristics': ['search', 'planning'],
  'algorithms': ['search', 'planning'],
  'propositional-logic': ['logic'],
  'knowledge-representation': ['logic', 'expert-systems']
};

// Topic difficulty ratings (1-5 scale)
const TOPIC_DIFFICULTY = {
  'introduction-to-ai': 1,
  'search': 3,
  'game-playing': 4,
  'logic': 3,
  'planning': 4,
  'expert-systems': 3,
  'heuristics': 3,
  'algorithms': 3,
  'propositional-logic': 2,
  'knowledge-representation': 4
};

// === STORAGE HELPERS ===
async function saveStudySection(section) {
  await chrome.storage.local.set({ [`section_${section.id}`]: section });
}

async function getStudySection(sectionId) {
  const result = await chrome.storage.local.get(`section_${sectionId}`);
  return result[`section_${sectionId}`] || null;
}

async function saveQuizAttempt(attempt) {
  const key = 'quizAttempts';
  const result = await chrome.storage.local.get(key);
  const attempts = result[key] || [];
  attempts.push(attempt);
  await chrome.storage.local.set({ [key]: attempts });
  
  // Update topic mastery
  await updateTopicMastery(attempt);
}

async function updateTopicMastery(attempt) {
  const result = await chrome.storage.local.get('topicMastery');
  const mastery = result.topicMastery || {};
  
  for (const [topic, stats] of Object.entries(attempt.perTopic)) {
    if (!mastery[topic]) {
      mastery[topic] = { correct: 0, total: 0, mastery: 0 };
    }
    mastery[topic].correct += stats.correct;
    mastery[topic].total += stats.total;
    mastery[topic].mastery = mastery[topic].total > 0 
      ? mastery[topic].correct / mastery[topic].total 
      : 0;
  }
  
  await chrome.storage.local.set({ topicMastery: mastery });
}

async function getAllTopicMastery() {
  const result = await chrome.storage.local.get('topicMastery');
  return result.topicMastery || {};
}

// === PRIORITY QUEUE IMPLEMENTATION ===
// Simple min-heap implementation for Best-First Search
class MinPriorityQueue {
  constructor() {
    this.heap = [];
  }
  
  enqueue(element, priority) {
    this.heap.push({ element, priority });
    this._bubbleUp(this.heap.length - 1);
  }
  
  dequeue() {
    if (this.isEmpty()) return null;
    
    const min = this.heap[0];
    const last = this.heap.pop();
    
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._bubbleDown(0);
    }
    
    return min;
  }
  
  isEmpty() {
    return this.heap.length === 0;
  }
  
  _bubbleUp(index) {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[index].priority >= this.heap[parentIndex].priority) break;
      
      [this.heap[index], this.heap[parentIndex]] = 
        [this.heap[parentIndex], this.heap[index]];
      index = parentIndex;
    }
  }
  
  _bubbleDown(index) {
    while (true) {
      let minIndex = index;
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      
      if (leftChild < this.heap.length && 
          this.heap[leftChild].priority < this.heap[minIndex].priority) {
        minIndex = leftChild;
      }
      
      if (rightChild < this.heap.length && 
          this.heap[rightChild].priority < this.heap[minIndex].priority) {
        minIndex = rightChild;
      }
      
      if (minIndex === index) break;
      
      [this.heap[index], this.heap[minIndex]] = 
        [this.heap[minIndex], this.heap[index]];
      index = minIndex;
    }
  }
}