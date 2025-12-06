// Media storage
let videos = [];
let music = [];
let currentMedia = null;

// DOM Elements
const fileInput = document.getElementById('fileInput');
const videosList = document.getElementById('videosList');
const musicList = document.getElementById('musicList');
const tabs = document.querySelectorAll('.tab');
const videoPlayer = document.getElementById('videoPlayer');
const audioPlayer = document.getElementById('audioPlayer');
const playerContainer = document.getElementById('playerContainer');
const nowPlaying = document.getElementById('nowPlaying');

// PWA Install
let deferredPrompt;
const installPrompt = document.getElementById('installPrompt');
const installButton = document.getElementById('installButton');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installPrompt.style.display = 'block';
});

installButton.addEventListener('click', async () => {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`User response: ${outcome}`);
        deferredPrompt = null;
        installPrompt.style.display = 'none';
    }
});

// Tab switching
tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        const tabName = tab.dataset.tab;
        document.querySelectorAll('.media-list').forEach(list => {
            list.classList.remove('active');
        });
        
        if (tabName === 'videos') {
            videosList.classList.add('active');
        } else {
            musicList.classList.add('active');
        }
    });
});

// File input handler
fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    
    files.forEach(file => {
        const fileURL = URL.createObjectURL(file);
        const fileData = {
            name: file.name,
            size: formatFileSize(file.size),
            url: fileURL,
            type: file.type
        };
        
        if (file.type.startsWith('video/')) {
            videos.push(fileData);
        } else if (file.type.startsWith('audio/')) {
            music.push(fileData);
        }
    });
    
    renderMedia();
});

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Render media lists
function renderMedia() {
    // Render videos
    if (videos.length === 0) {
        videosList.innerHTML = '<div class="empty-state">No videos loaded yet. Click above to add files.</div>';
    } else {
        videosList.innerHTML = videos.map((video, index) => `
            <div class="media-item" onclick="playMedia('video', ${index})">
                <div class="media-icon">🎬</div>
                <div class="media-info">
                    <div class="media-title">${video.name}</div>
                    <div class="media-size">${video.size}</div>
                </div>
            </div>
        `).join('');
    }
    
    // Render music
    if (music.length === 0) {
        musicList.innerHTML = '<div class="empty-state">No music loaded yet. Click above to add files.</div>';
    } else {
        musicList.innerHTML = music.map((song, index) => `
            <div class="media-item" onclick="playMedia('music', ${index})">
                <div class="media-icon">🎵</div>
                <div class="media-info">
                    <div class="media-title">${song.name}</div>
                    <div class="media-size">${song.size}</div>
                </div>
            </div>
        `).join('');
    }
}

// Play media
function playMedia(type, index) {
    // Stop current media
    videoPlayer.pause();
    audioPlayer.pause();
    videoPlayer.style.display = 'none';
    audioPlayer.style.display = 'none';
    
    if (type === 'video') {
        currentMedia = videos[index];
        videoPlayer.src = currentMedia.url;
        videoPlayer.style.display = 'block';
        videoPlayer.play();
    } else {
        currentMedia = music[index];
        audioPlayer.src = currentMedia.url;
        audioPlayer.style.display = 'block';
        audioPlayer.play();
    }
    
    nowPlaying.textContent = `Now Playing: ${currentMedia.name}`;
    playerContainer.classList.add('active');
}

// Close player
function closePlayer() {
    videoPlayer.pause();
    audioPlayer.pause();
    playerContainer.classList.remove('active');
}

// Handle media ended event for continuous playback
videoPlayer.addEventListener('ended', () => {
    const currentIndex = videos.indexOf(currentMedia);
    if (currentIndex < videos.length - 1) {
        playMedia('video', currentIndex + 1);
    }
});

audioPlayer.addEventListener('ended', () => {
    const currentIndex = music.indexOf(currentMedia);
    if (currentIndex < music.length - 1) {
        playMedia('music', currentIndex + 1);
    }
});

// Persist media in localStorage
function saveToStorage() {
    // Note: We can't store blob URLs, so this is just for demonstration
    // In a real app, you'd need to use IndexedDB to store actual file data
    localStorage.setItem('videosCount', videos.length);
    localStorage.setItem('musicCount', music.length);
}

// Load from storage
function loadFromStorage() {
    const videosCount = localStorage.getItem('videosCount') || 0;
    const musicCount = localStorage.getItem('musicCount') || 0;
    console.log(`Previously had ${videosCount} videos and ${musicCount} songs`);
}

// Initialize
loadFromStorage();
