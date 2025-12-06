// Storage keys
const STORAGE_KEYS = {
    VIDEOS: 'mediaPlayer_videos',
    MUSIC: 'mediaPlayer_music',
    FOLDER_HANDLE: 'mediaPlayer_folderHandle'
};

// Media storage
let videos = [];
let music = [];
let currentMedia = null;
let currentType = null;
let currentIndex = -1;
let folderHandle = null;
let isScanning = false;

// Supported formats
const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv', '.m4v'];
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.wma'];

// DOM Elements
const folderSetup = document.getElementById('folderSetup');
const mainContent = document.getElementById('mainContent');
const scanStatus = document.getElementById('scanStatus');
const scanProgress = document.getElementById('scanProgress');
const videosList = document.getElementById('videosList');
const musicList = document.getElementById('musicList');
const videoCount = document.getElementById('videoCount');
const musicCount = document.getElementById('musicCount');
const tabs = document.querySelectorAll('.tab');
const videoPlayer = document.getElementById('videoPlayer');
const audioPlayer = document.getElementById('audioPlayer');
const playerContainer = document.getElementById('playerContainer');
const nowPlaying = document.getElementById('nowPlaying');
const fileInput = document.getElementById('fileInput');

// Check if File System Access API is supported
const supportsFileSystemAccess = 'showDirectoryPicker' in window;

// Initialize app
async function init() {
    console.log('🎵 Initializing Local Media Player...');
    
    if (!supportsFileSystemAccess) {
        console.warn('⚠️ File System Access API not supported');
        folderSetup.innerHTML = `
            <div style="font-size: 64px; margin-bottom: 20px;">📁</div>
            <h2>Manual File Selection</h2>
            <p>Your browser doesn't support automatic folder scanning.<br>You can still select files manually.</p>
            <button class="btn" onclick="selectFiles()">📂 Select Files</button>
        `;
    }

    // Try to load saved data
    await loadFromStorage();

    // Setup event listeners
    setupEventListeners();

    console.log('✅ App initialized');
}

// Load saved data from localStorage
async function loadFromStorage() {
    try {
        // Load media lists
        const savedVideos = localStorage.getItem(STORAGE_KEYS.VIDEOS);
        const savedMusic = localStorage.getItem(STORAGE_KEYS.MUSIC);

        if (savedVideos) {
            const videoData = JSON.parse(savedVideos);
            console.log(`📦 Loaded ${videoData.length} saved videos`);
        }

        if (savedMusic) {
            const musicData = JSON.parse(savedMusic);
            console.log(`📦 Loaded ${musicData.length} saved music files`);
        }

        // Check if we had a folder before
        const hadFolder = localStorage.getItem('hadFolder');
        if (hadFolder === 'true' && supportsFileSystemAccess) {
            folderSetup.innerHTML = `
                <div style="font-size: 64px; margin-bottom: 20px;">📁</div>
                <h2>Welcome Back!</h2>
                <p>Please reselect your media folder to continue.</p>
                <button class="btn" onclick="selectFolder()">📂 Select Folder</button>
                <button class="btn btn-secondary" onclick="selectFiles()">Or Select Files</button>
            `;
        }
    } catch (error) {
        console.error('Error loading from storage:', error);
    }
}

// Select folder
async function selectFolder() {
    if (!supportsFileSystemAccess) {
        alert('Your browser doesn\'t support folder access. Using file selection instead.');
        selectFiles();
        return;
    }

    try {
        folderHandle = await window.showDirectoryPicker({
            mode: 'read',
            startIn: 'videos'
        });

        console.log('📁 Folder selected:', folderHandle.name);
        localStorage.setItem('hadFolder', 'true');

        // Hide setup, show main content
        folderSetup.classList.add('hidden');
        mainContent.classList.remove('hidden');

        // Start scanning
        await scanFolder();

    } catch (error) {
        if (error.name !== 'AbortError') {
            console.error('Error selecting folder:', error);
            alert('Failed to access folder. Please try again.');
        }
    }
}

// Select files (fallback)
function selectFiles() {
    fileInput.click();
}

fileInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    folderSetup.classList.add('hidden');
    mainContent.classList.remove('hidden');
    
    await processFiles(files);
    finishScanning();
});

// Scan folder for media files
async function scanFolder() {
    if (!folderHandle) return;

    isScanning = true;
    videos = [];
    music = [];
    
    scanStatus.classList.add('scanning');
    scanProgress.textContent = 'Starting scan...';

    try {
        await scanDirectory(folderHandle);
        finishScanning();
    } catch (error) {
        console.error('Error scanning folder:', error);
        scanStatus.classList.remove('scanning');
        scanProgress.textContent = '❌ Error scanning folder';
    }
}

// Recursively scan directory
async function scanDirectory(dirHandle, path = '') {
    try {
        for await (const entry of dirHandle.values()) {
            if (entry.kind === 'file') {
                const fileName = entry.name.toLowerCase();
                const isVideo = VIDEO_EXTENSIONS.some(ext => fileName.endsWith(ext));
                const isAudio = AUDIO_EXTENSIONS.some(ext => fileName.endsWith(ext));

                if (isVideo || isAudio) {
                    try {
                        const file = await entry.getFile();
                        const fileData = {
                            name: entry.name,
                            path: path + entry.name,
                            size: formatFileSize(file.size),
                            handle: entry,
                            url: null,
                            type: file.type
                        };

                        if (isVideo) {
                            videos.push(fileData);
                        } else {
                            music.push(fileData);
                        }

                        // Update progress
                        const total = videos.length + music.length;
                        scanProgress.textContent = `Found ${total} files (${videos.length} videos, ${music.length} songs)`;
                        
                        // Update UI incrementally
                        if (total % 10 === 0) {
                            renderMedia();
                        }
                    } catch (error) {
                        console.warn('Could not access file:', entry.name);
                    }
                }
            } else if (entry.kind === 'directory') {
                // Recursively scan subdirectories
                await scanDirectory(entry, path + entry.name + '/');
            }
        }
    } catch (error) {
        console.error('Error scanning directory:', error);
    }
}

// Process files (for manual selection)
async function processFiles(files) {
    for (const file of files) {
        const fileURL = URL.createObjectURL(file);
        const fileData = {
            name: file.name,
            path: file.name,
            size: formatFileSize(file.size),
            url: fileURL,
            type: file.type,
            file: file
        };

        if (file.type.startsWith('video/')) {
            videos.push(fileData);
        } else if (file.type.startsWith('audio/')) {
            music.push(fileData);
        }
    }
}

// Finish scanning
function finishScanning() {
    isScanning = false;
    scanStatus.classList.remove('scanning');
    
    if (videos.length === 0 && music.length === 0) {
        scanProgress.textContent = '⚠️ No media files found';
    } else {
        scanProgress.textContent = `✅ Scan complete! Found ${videos.length + music.length} files`;
        
        // Save to localStorage
        saveToStorage();
    }

    renderMedia();
    updateStats();

    // Hide scan status after a few seconds
    setTimeout(() => {
        scanStatus.style.display = 'none';
    }, 3000);
}

// Save to localStorage
function saveToStorage() {
    try {
        // Save simplified data (can't save file handles)
        const videoData = videos.map(v => ({
            name: v.name,
            path: v.path,
            size: v.size
        }));
        const musicData = music.map(m => ({
            name: m.name,
            path: m.path,
            size: m.size
        }));

        localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(videoData));
        localStorage.setItem(STORAGE_KEYS.MUSIC, JSON.stringify(musicData));
        
        console.log('💾 Saved to localStorage');
    } catch (error) {
        console.error('Error saving to storage:', error);
    }
}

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
        videosList.innerHTML = '<div class="empty-state">No videos found</div>';
    } else {
        videosList.innerHTML = videos.map((video, index) => `
            <div class="media-item" onclick="playMedia('video', ${index})">
                <div class="media-icon">🎬</div>
                <div class="media-info">
                    <div class="media-title">${escapeHtml(video.name)}</div>
                    <div class="media-details">${video.size} • ${escapeHtml(video.path)}</div>
                </div>
            </div>
        `).join('');
    }

    // Render music
    if (music.length === 0) {
        musicList.innerHTML = '<div class="empty-state">No music found</div>';
    } else {
        musicList.innerHTML = music.map((song, index) => `
            <div class="media-item" onclick="playMedia('music', ${index})">
                <div class="media-icon">🎵</div>
                <div class="media-info">
                    <div class="media-title">${escapeHtml(song.name)}</div>
                    <div class="media-details">${song.size} • ${escapeHtml(song.path)}</div>
                </div>
            </div>
        `).join('');
    }
}

// Update stats
function updateStats() {
    videoCount.textContent = videos.length;
    musicCount.textContent = music.length;
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Play media
async function playMedia(type, index) {
    currentType = type;
    currentIndex = index;

    // Stop current media
    videoPlayer.pause();
    audioPlayer.pause();
    videoPlayer.style.display = 'none';
    audioPlayer.style.display = 'none';

    try {
        if (type === 'video') {
            currentMedia = videos[index];
            
            // Get file URL
            let url = currentMedia.url;
            if (!url && currentMedia.handle) {
                const file = await currentMedia.handle.getFile();
                url = URL.createObjectURL(file);
                currentMedia.url = url;
            }

            videoPlayer.src = url;
            videoPlayer.style.display = 'block';
            videoPlayer.play();
        } else {
            currentMedia = music[index];
            
            // Get file URL
            let url = currentMedia.url;
            if (!url && currentMedia.handle) {
                const file = await currentMedia.handle.getFile();
                url = URL.createObjectURL(file);
                currentMedia.url = url;
            }

            audioPlayer.src = url;
            audioPlayer.style.display = 'block';
            audioPlayer.play();
        }

        nowPlaying.textContent = `Now Playing: ${currentMedia.name}`;
        playerContainer.classList.add('active');
    } catch (error) {
        console.error('Error playing media:', error);
        alert('Failed to play file. Please try again.');
    }
}

// Close player
function closePlayer() {
    videoPlayer.pause();
    audioPlayer.pause();
    playerContainer.classList.remove('active');
}

// Next track
async function nextTrack() {
    if (currentType === 'video' && currentIndex < videos.length - 1) {
        await playMedia('video', currentIndex + 1);
    } else if (currentType === 'music' && currentIndex < music.length - 1) {
        await playMedia('music', currentIndex + 1);
    }
}

// Previous track
async function previousTrack() {
    if (currentIndex > 0) {
        await playMedia(currentType, currentIndex - 1);
    }
}

// Rescan folder
async function rescanFolder() {
    scanStatus.style.display = 'flex';
    await scanFolder();
}

// Change folder
function changeFolder() {
    folderHandle = null;
    videos = [];
    music = [];
    mainContent.classList.add('hidden');
    folderSetup.classList.remove('hidden');
    localStorage.removeItem('hadFolder');
}

// Setup event listeners
function setupEventListeners() {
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

    // Auto-play next
    videoPlayer.addEventListener('ended', () => {
        if (currentIndex < videos.length - 1) {
            playMedia('video', currentIndex + 1);
        }
    });

    audioPlayer.addEventListener('ended', () => {
        if (currentIndex < music.length - 1) {
            playMedia('music', currentIndex + 1);
        }
    });
}

// Initialize on load
window.addEventListener('DOMContentLoaded', init);

console.log('🎵 Local Media Player loaded!');
