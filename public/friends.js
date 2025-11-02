// Friend system functionality
let friends = [];
let friendRequests = [];
let currentChannelId = null;

// DOM elements for friends
const addFriendBtn = document.getElementById('addFriendBtn');
const friendsList = document.getElementById('friendsList');
const addFriendModal = document.getElementById('addFriendModal');
const friendSearchInput = document.getElementById('friendSearchInput');
const searchResults = document.getElementById('searchResults');
const friendError = document.getElementById('friendError');
const friendRequestsModal = document.getElementById('friendRequestsModal');
const requestsList = document.getElementById('requestsList');
const channelSettingsBtn = document.getElementById('channelSettingsBtn');
const channelSettingsModal = document.getElementById('channelSettingsModal');
const channelSettingsName = document.getElementById('channelSettingsName');
const channelSettingsDesc = document.getElementById('channelSettingsDesc');
const channelAvatarInput = document.getElementById('channelAvatarInput');
const channelAvatarPreview = document.getElementById('channelAvatarPreview');
const uploadAvatarBtn = document.getElementById('uploadAvatarBtn');
const saveChannelSettings = document.getElementById('saveChannelSettings');
const cancelChannelSettings = document.getElementById('cancelChannelSettings');
const channelSettingsError = document.getElementById('channelSettingsError');

// Friend search debounce
let searchTimeout;

// Add friend button
addFriendBtn?.addEventListener('click', () => {
    addFriendModal?.classList.remove('hidden');
    loadFriendRequests();
});

// Search users
friendSearchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const query = e.target.value.trim();
    
    if (query.length < 2) {
        searchResults.innerHTML = '';
        return;
    }
    
    searchTimeout = setTimeout(async () => {
        try {
            const response = await fetch(`/api/users/search?q=${encodeURIComponent(query)}&excludeUserId=${currentUser?.id || ''}`);
            const data = await response.json();
            
            if (data.success && data.users) {
                renderSearchResults(data.users);
            }
        } catch (error) {
            console.error('Search error:', error);
        }
    }, 300);
});

function renderSearchResults(users) {
    searchResults.innerHTML = '';
    users.forEach(user => {
        const div = document.createElement('div');
        div.className = 'search-result-item';
        div.innerHTML = `
            <span>${escapeHtml(user.username)} ${user.email ? `(${escapeHtml(user.email)})` : ''}</span>
            <button class="send-request-btn" data-userid="${user.id}" data-username="${user.username}">Add Friend</button>
        `;
        searchResults.appendChild(div);
    });
    
    document.querySelectorAll('.send-request-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const userId = btn.getAttribute('data-userid');
            await sendFriendRequest(userId);
        });
    });
}

async function sendFriendRequest(toUserId) {
    try {
        const response = await fetch('/api/friends/request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                fromUserId: currentUser.id,
                toUserId: toUserId
            })
        });
        
        const data = await response.json();
        if (data.success) {
            alert('Friend request sent!');
            friendSearchInput.value = '';
            searchResults.innerHTML = '';
        } else {
            friendError.textContent = data.error || 'Failed to send request';
        }
    } catch (error) {
        friendError.textContent = 'Connection error';
    }
}

// Load friends
async function loadFriends() {
    if (!currentUser) return;
    
    try {
        const response = await fetch(`/api/friends/${currentUser.id}`);
        const data = await response.json();
        
        if (data.success) {
            friends = data.friends || [];
            renderFriends();
        }
    } catch (error) {
        console.error('Error loading friends:', error);
    }
}

function renderFriends() {
    if (!friendsList) return;
    
    friendsList.innerHTML = '';
    friends.forEach(friend => {
        const div = document.createElement('div');
        div.className = 'friend-item';
        div.innerHTML = `
            <span>${escapeHtml(friend.username)}</span>
            <button class="remove-friend-btn" data-friendid="${friend.userId}">Remove</button>
        `;
        friendsList.appendChild(div);
    });
    
    document.querySelectorAll('.remove-friend-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const friendId = btn.getAttribute('data-friendid');
            await removeFriend(friendId);
        });
    });
}

async function removeFriend(friendId) {
    if (!confirm('Remove this friend?')) return;
    
    try {
        const response = await fetch(`/api/friends/${currentUser.id}/${friendId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        if (data.success) {
            loadFriends();
        }
    } catch (error) {
        console.error('Error removing friend:', error);
    }
}

// Load friend requests
async function loadFriendRequests() {
    if (!currentUser) return;
    
    try {
        const response = await fetch(`/api/friends/requests/${currentUser.id}`);
        const data = await response.json();
        
        if (data.success) {
            friendRequests = data.requests || [];
            renderFriendRequests();
        }
    } catch (error) {
        console.error('Error loading requests:', error);
    }
}

function renderFriendRequests() {
    if (!requestsList) return;
    
    requestsList.innerHTML = '';
    if (friendRequests.length === 0) {
        requestsList.innerHTML = '<p>No pending requests</p>';
        return;
    }
    
    friendRequests.forEach(request => {
        const div = document.createElement('div');
        div.className = 'request-item';
        div.innerHTML = `
            <span>${escapeHtml(request.fromUsername)}</span>
            <div>
                <button class="accept-request-btn" data-requestid="${request.id}">Accept</button>
                <button class="reject-request-btn" data-requestid="${request.id}">Reject</button>
            </div>
        `;
        requestsList.appendChild(div);
    });
    
    document.querySelectorAll('.accept-request-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const requestId = btn.getAttribute('data-requestid');
            await acceptRequest(requestId);
        });
    });
    
    document.querySelectorAll('.reject-request-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const requestId = btn.getAttribute('data-requestid');
            await rejectRequest(requestId);
        });
    });
}

async function acceptRequest(requestId) {
    try {
        const response = await fetch('/api/friends/accept', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                requestId: requestId,
                userId: currentUser.id
            })
        });
        
        const data = await response.json();
        if (data.success) {
            loadFriends();
            loadFriendRequests();
        }
    } catch (error) {
        console.error('Error accepting request:', error);
    }
}

async function rejectRequest(requestId) {
    try {
        const response = await fetch('/api/friends/reject', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ requestId })
        });
        
        const data = await response.json();
        if (data.success) {
            loadFriendRequests();
        }
    } catch (error) {
        console.error('Error rejecting request:', error);
    }
}

// Channel settings
channelSettingsBtn?.addEventListener('click', () => {
    if (!currentChannelId) return;
    loadChannelSettings();
    channelSettingsModal?.classList.remove('hidden');
});

async function loadChannelSettings() {
    try {
        const response = await fetch(`/api/channels`);
        const data = await response.json();
        
        if (data.success) {
            const channel = data.channels.find(c => c.id === currentChannelId || c.name === currentChannel);
            if (channel) {
                currentChannelId = channel.id;
                channelSettingsName.value = channel.name;
                channelSettingsDesc.value = channel.description || '';
                if (channel.avatar) {
                    channelAvatarPreview.innerHTML = `<img src="${channel.avatar}" alt="Channel avatar" style="width: 100px; height: 100px; border-radius: 8px;">`;
                }
            }
        }
    } catch (error) {
        console.error('Error loading channel settings:', error);
    }
}

uploadAvatarBtn?.addEventListener('click', () => {
    channelAvatarInput?.click();
});

channelAvatarInput?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('avatar', file);
    
    try {
        const response = await fetch(`/api/channels/${currentChannelId}/avatar`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        if (data.success && data.avatarUrl) {
            channelAvatarPreview.innerHTML = `<img src="${data.avatarUrl}" alt="Channel avatar" style="width: 100px; height: 100px; border-radius: 8px;">`;
        }
    } catch (error) {
        channelSettingsError.textContent = 'Error uploading avatar';
    }
});

saveChannelSettings?.addEventListener('click', async () => {
    try {
        const response = await fetch(`/api/channels/${currentChannelId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: channelSettingsName.value.trim(),
                description: channelSettingsDesc.value.trim()
            })
        });
        
        const data = await response.json();
        if (data.success) {
            channelSettingsModal?.classList.add('hidden');
            loadChannels();
        } else {
            channelSettingsError.textContent = data.error || 'Failed to update channel';
        }
    } catch (error) {
        channelSettingsError.textContent = 'Connection error';
    }
});

cancelChannelSettings?.addEventListener('click', () => {
    channelSettingsModal?.classList.add('hidden');
});

// Socket events
if (typeof socket !== 'undefined' && socket) {
    socket.on('friend-request', () => {
        loadFriendRequests();
    });
    
    socket.on('friend-added', () => {
        loadFriends();
    });
    
    socket.on('channel-updated', () => {
        loadChannels();
    });
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Export functions for use in main script
if (typeof window !== 'undefined') {
    window.friendsModule = {
        loadFriends,
        loadFriendRequests,
        setCurrentUser: (user) => { currentUser = user; },
        setCurrentChannel: (channel) => { currentChannel = channel; },
        setCurrentChannelId: (id) => { currentChannelId = id; },
        setSocket: (s) => { socket = s; }
    };
}


