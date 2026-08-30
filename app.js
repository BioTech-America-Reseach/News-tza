// app.js - Frontend Application Logic

// Configuration
const CONFIG = {
    // Tumia GitHub Pages API endpoint
    apiUrl: window.location.hostname === 'localhost' 
        ? 'http://localhost:8080/api' 
        : 'https://api.tanzania-news.example.com/api',
    
    wsUrl: window.location.hostname === 'localhost'
        ? 'ws://localhost:8081/live-audio'
        : 'wss://api.tanzania-news.example.com/live-audio',
    
    refreshInterval: 60000 // 1 minute
};

// App State
const AppState = {
    currentCategory: 'all',
    stories: [],
    audioContext: null,
    isPlaying: false,
    wsConnection: null,
    activeUsers: 0,
    startTime: Date.now()
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    console.log('Tanzania News Engine Initialized');
    
    // Load initial data
    fetchContent('all');
    
    // Setup WebSocket
    initWebSocket();
    
    // Start periodic updates
    setInterval(() => {
        fetchContent(AppState.currentCategory);
    }, CONFIG.refreshInterval);
    
    // Update uptime
    setInterval(updateUptime, 1000);
});

// Fetch content from API
async function fetchContent(category = 'all', limit = 20) {
    try {
        const endpoint = category === 'all' 
            ? `${CONFIG.apiUrl}/content/recent` 
            : `${CONFIG.apiUrl}/content/category/${category}`;
        
        const response = await fetch(`${endpoint}?limit=${limit}`);
        if (!response.ok) throw new Error('Failed to fetch content');
        
        const data = await response.json();
        AppState.stories = data.items || [];
        document.getElementById('storyCount').textContent = AppState.stories.length;
        renderContent(AppState.stories);
        
    } catch (error) {
        console.error('Error fetching content:', error);
        // Load demo data as fallback
        loadDemoData();
    }
}

// WebSocket Connection
function initWebSocket() {
    try {
        AppState.wsConnection = new WebSocket(CONFIG.wsUrl);
        
        AppState.wsConnection.onopen = () => {
            console.log('Connected to broadcast WebSocket');
            document.getElementById('connectionStatus').textContent = '🟢 Connected';
        };
        
        AppState.wsConnection.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                handleWebSocketMessage(data);
            } catch (e) {
                // Handle binary audio data
                handleAudioData(event.data);
            }
        };
        
        AppState.wsConnection.onclose = () => {
            console.log('WebSocket disconnected, reconnecting...');
            document.getElementById('connectionStatus').textContent = '🔴 Disconnected';
            setTimeout(initWebSocket, 3000);
        };
        
    } catch (error) {
        console.error('WebSocket error:', error);
        setTimeout(initWebSocket, 5000);
    }
}

// Render content cards
function renderContent(stories) {
    const feed = document.getElementById('contentFeed');
    
    if (!stories || stories.length === 0) {
        feed.innerHTML = `
            <div class="text-center text-gray-500 py-12">
                <i class="fas fa-inbox text-4xl mb-4 block"></i>
                <p>No stories available</p>
            </div>
        `;
        return;
    }
    
    feed.innerHTML = stories.map(story => `
        <div class="category-card bg-white rounded-lg shadow p-6 cursor-pointer hover:shadow-md transition" 
             onclick="openModal('${story.id}')">
            <div class="flex items-start justify-between">
                <div class="flex-1">
                    <div class="flex items-center space-x-2 mb-2">
                        <span class="text-xs font-semibold bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                            ${story.category || 'General'}
                        </span>
                        <span class="text-xs text-gray-400">${formatDate(story.published_date)}</span>
                    </div>
                    <h3 class="text-lg font-bold mb-1">${story.title || 'Untitled'}</h3>
                    <p class="text-gray-600 text-sm">${story.summary || story.content?.substring(0, 150) + '...'}</p>
                    <div class="mt-2 flex items-center text-xs text-gray-400">
                        <i class="fas fa-link mr-1"></i>
                        <span>${story.source_count || 1} sources</span>
                    </div>
                </div>
                <div class="ml-4">
                    <i class="fas fa-chevron-right text-gray-300"></i>
                </div>
            </div>
        </div>
    `).join('');
}

// Modal functions
function openModal(storyId) {
    const story = AppState.stories.find(s => s.id === storyId);
    if (!story) return;
    
    const modal = document.getElementById('detailModal');
    document.getElementById('modalTitle').textContent = story.title || 'Story Details';
    
    const content = document.getElementById('modalContent');
    content.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-center space-x-2 text-sm text-gray-500">
                <span class="bg-blue-100 text-blue-700 px-3 py-1 rounded-full">${story.category || 'General'}</span>
                <span>${formatDate(story.published_date)}</span>
            </div>
            
            <div class="prose max-w-none">
                <p class="text-gray-700">${story.content || story.summary || 'No details available'}</p>
            </div>
            
            ${story.source_urls ? `
                <div>
                    <h4 class="font-bold text-sm text-gray-700 mb-2">Sources</h4>
                    <ul class="space-y-1">
                        ${story.source_urls.map(url => `
                            <li><a href="${url}" target="_blank" class="text-blue-600 hover:underline text-sm">${url}</a></li>
                        `).join('')}
                    </ul>
                </div>
            ` : ''}
        </div>
    `;
    
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    document.getElementById('detailModal').classList.add('hidden');
    document.body.style.overflow = '';
}

// Helper functions
function formatDate(dateString) {
    if (!dateString) return 'Recently';
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 60000);
    
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return date.toLocaleDateString('sw-TZ');
}

function updateUptime() {
    const elapsed = Math.floor((Date.now() - AppState.startTime) / 1000);
    const hours = String(Math.floor(elapsed / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
    const seconds = String(elapsed % 60).padStart(2, '0');
    document.getElementById('uptime').textContent = `${hours}:${minutes}:${seconds}`;
}

// Switch category
function switchCategory(category) {
    AppState.currentCategory = category;
    document.querySelectorAll('.category-tab').forEach(tab => {
        tab.classList.remove('bg-blue-600', 'text-white');
        tab.classList.add('bg-gray-200', 'hover:bg-gray-300');
    });
    
    const activeTab = document.querySelector(`[onclick="switchCategory('${category}')"]`);
    if (activeTab) {
        activeTab.classList.remove('bg-gray-200', 'hover:bg-gray-300');
        activeTab.classList.add('bg-blue-600', 'text-white');
    }
    
    fetchContent(category);
}

// Demo data
function loadDemoData() {
    const demoStories = [
        {
            id: '1',
            title: 'Mkutano wa Waziri Mkuu na Wafanyabiashara',
            category: 'Government',
            published_date: new Date().toISOString(),
            summary: 'Waziri Mkuu Kassim Majaliwa amefanya mkutano na wafanyabiashara...',
            content: 'Mkutano huo ulifanyika katika ofisi za Waziri Mkuu...',
            source_count: 3,
            source_urls: ['https://example.com/1']
        },
        // Add more demo stories...
    ];
    
    AppState.stories = demoStories;
    document.getElementById('storyCount').textContent = demoStories.length;
    renderContent(demoStories);
}

// Audio toggle
function toggleAudio() {
    if (!AppState.audioContext) {
        AppState.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    AppState.isPlaying = !AppState.isPlaying;
    document.getElementById('playIcon').className = AppState.isPlaying ? 'fas fa-pause' : 'fas fa-play';
    document.getElementById('playText').textContent = AppState.isPlaying ? 'Pause' : 'Play Live';
    
    if (AppState.isPlaying) {
        AppState.audioContext.resume();
    } else {
        AppState.audioContext.suspend();
    }
}

// Make functions globally accessible
window.switchCategory = switchCategory;
window.openModal = openModal;
window.closeModal = closeModal;
window.toggleAudio = toggleAudio;