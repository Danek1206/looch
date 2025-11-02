let socket = null;
let currentChannel = 'general';
let currentUser = null;
let authToken = null;
let currentCallId = null;
let localStream = null;
let remoteStreams = new Map();
let peerConnections = new Map();

// DOM elements
const authModal = document.getElementById('authModal');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const loginButton = document.getElementById('loginButton');
const regUsername = document.getElementById('regUsername');
const regEmail = document.getElementById('regEmail');
const regPhone = document.getElementById('regPhone');
const regPassword = document.getElementById('regPassword');
const registerButton = document.getElementById('registerButton');
const tabButtons = document.querySelectorAll('.tab-btn');
const verificationModal = document.getElementById('verificationModal');
const emailCode = document.getElementById('emailCode');
const phoneCode = document.getElementById('phoneCode');
const verifyEmailBtn = document.getElementById('verifyEmailBtn');
const verifyPhoneBtn = document.getElementById('verifyPhoneBtn');
const resendEmailBtn = document.getElementById('resendEmailBtn');
const resendPhoneBtn = document.getElementById('resendPhoneBtn');
const skipVerificationBtn = document.getElementById('skipVerificationBtn');
const createChannelModal = document.getElementById('createChannelModal');
const channelNameInput = document.getElementById('channelNameInput');
const channelDescInput = document.getElementById('channelDescInput');
const createChannelSubmit = document.getElementById('createChannelSubmit');
const createChannelBtn = document.getElementById('createChannelBtn');
const channelList = document.getElementById('channelList');
const channelTitle = document.getElementById('channelTitle');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const typingIndicator = document.getElementById('typingIndicator');
const userAvatar = document.getElementById('userAvatar');
const usernameDisplay = document.getElementById('username');
const emailStatus = document.getElementById('emailStatus');
const phoneStatus = document.getElementById('phoneStatus');
const onlineUsersSpan = document.getElementById('onlineUsers');
const createCallBtn = document.getElementById('createCallBtn');
const callUI = document.getElementById('callUI');
const callTitle = document.getElementById('callTitle');
const callParticipants = document.getElementById('callParticipants');
const closeCallBtn = document.getElementById('closeCallBtn');
const muteBtn = document.getElementById('muteBtn');
const videoBtn = document.getElementById('videoBtn');
const leaveCallBtn = document.getElementById('leaveCallBtn');
const localVideo = document.getElementById('localVideo');
const remoteVideos = document.getElementById('remoteVideos');
const callInviteModal = document.getElementById('callInviteModal');
const callInviteText = document.getElementById('callInviteText');
const acceptCallBtn = document.getElementById('acceptCallBtn');
const rejectCallBtn = document.getElementById('rejectCallBtn');
const activeCallBtn = document.getElementById('activeCallBtn');
const loginError = document.getElementById('loginError');
const registerError = document.getElementById('registerError');
const registerInfo = document.getElementById('registerInfo');

let typingTimeout;
let currentUserId = null;
let verificationData = null;

// Check if already logged in
const savedToken = localStorage.getItem('authToken');
if (savedToken) {
    authToken = savedToken;
    connectSocket();
}

// Auth tabs
tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        tabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loginForm.classList.toggle('active', tab === 'login');
        registerForm.classList.toggle('active', tab === 'register');
    });
});

// Login
loginButton.addEventListener('click', async () => {
    const username = loginUsername.value.trim();
    const password = loginPassword.value.trim();

    if (!username || !password) {
        loginError.textContent = 'Please enter username and password';
        return;
    }

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        if (data.success) {
            authToken = data.token;
            currentUserId = data.user.id;
            currentUser = { 
                username: data.user.username, 
                id: data.user.id,
                emailVerified: data.user.emailVerified || 0,
                phoneVerified: data.user.phoneVerified || 0
            };
            updateUserStatus();
            localStorage.setItem('authToken', authToken);
            if (window.friendsModule) {
                window.friendsModule.setCurrentUser(currentUser);
            }
            connectSocket();
        } else {
            loginError.textContent = data.error || 'Login failed';
        }
    } catch (error) {
        loginError.textContent = 'Connection error';
    }
});

// Register
registerButton.addEventListener('click', async () => {
    const username = regUsername.value.trim();
    const email = regEmail.value.trim();
    const phone = regPhone.value.trim();
    const password = regPassword.value.trim();

    if (!username || !password) {
        registerError.textContent = 'Username and password are required';
        return;
    }

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, phone, password })
        });

        const data = await response.json();
        if (data.success) {
            authToken = data.token;
            currentUserId = data.userId;
            currentUser = { username: username, id: data.userId };
            localStorage.setItem('authToken', authToken);
            
            // Show verification if email/phone provided
            if (data.emailCode || data.phoneCode) {
                verificationData = {
                    userId: data.userId,
                    emailCode: data.emailCode,
                    phoneCode: data.phoneCode
                };
                authModal.classList.add('hidden');
                verificationModal.classList.remove('hidden');
                registerInfo.textContent = `Codes sent! Email: ${data.emailCode || 'N/A'}, Phone: ${data.phoneCode || 'N/A'}`;
            } else {
                connectSocket();
            }
        } else {
            registerError.textContent = data.error || 'Registration failed';
        }
    } catch (error) {
        registerError.textContent = 'Connection error';
    }
});

// Verification
verifyEmailBtn.addEventListener('click', async () => {
    const code = emailCode.value.trim();
    if (!code || code.length !== 6) {
        alert('Please enter a 6-digit code');
        return;
    }

    try {
        const response = await fetch('/api/verify-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId, code })
        });

        const data = await response.json();
        if (data.success) {
            emailStatus.classList.add('verified');
            emailStatus.title = 'Email verified';
            if (currentUser) currentUser.emailVerified = 1;
            const hasPhone = verificationData.phoneCode;
            const phoneVerified = phoneStatus.classList.contains('verified');
            if (!hasPhone || phoneVerified) {
                verificationModal.classList.add('hidden');
                if (!socket || !socket.connected) {
                    connectSocket();
                }
            }
        } else {
            alert('Invalid code');
        }
    } catch (error) {
        alert('Verification error');
    }
});

verifyPhoneBtn.addEventListener('click', async () => {
    const code = phoneCode.value.trim();
    if (!code || code.length !== 6) {
        alert('Please enter a 6-digit code');
        return;
    }

    try {
        const response = await fetch('/api/verify-phone', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId, code })
        });

        const data = await response.json();
        if (data.success) {
            phoneStatus.classList.add('verified');
            phoneStatus.title = 'Phone verified';
            if (currentUser) currentUser.phoneVerified = true;
            const hasEmail = verificationData.emailCode;
            const emailVerified = emailStatus.classList.contains('verified');
            if (!hasEmail || emailVerified) {
                verificationModal.classList.add('hidden');
                if (!socket || !socket.connected) {
                    connectSocket();
                }
            }
        } else {
            alert('Invalid code');
        }
    } catch (error) {
        alert('Verification error');
    }
});

resendEmailBtn.addEventListener('click', async () => {
    try {
        const response = await fetch('/api/resend-email-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId })
        });
        const data = await response.json();
        if (data.success) {
            alert(`Code resent! Code: ${data.code || 'Check your email'}`);
        }
    } catch (error) {
        alert('Error resending code');
    }
});

resendPhoneBtn.addEventListener('click', async () => {
    try {
        const response = await fetch('/api/resend-phone-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUserId })
        });
        const data = await response.json();
        if (data.success) {
            alert(`Code resent! Code: ${data.code || 'Check your phone'}`);
        }
    } catch (error) {
        alert('Error resending code');
    }
});

skipVerificationBtn.addEventListener('click', () => {
    verificationModal.classList.add('hidden');
    if (!socket || !socket.connected) {
        connectSocket();
    }
});

// Connect Socket.io
function connectSocket() {
    socket = io({
        auth: { token: authToken }
    });

    socket.on('connect', () => {
        authModal.classList.add('hidden');
        loadChannels();
    });

    socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        alert('Authentication failed. Please login again.');
        localStorage.removeItem('authToken');
        authModal.classList.remove('hidden');
    });

    // Socket event handlers
    socket.on('channels', (channels) => {
        renderChannels(channels);
    });

    socket.on('channel-created', (channel) => {
        loadChannels();
    });

    socket.on('messages', (messages) => {
        messagesContainer.innerHTML = '';
        messages.forEach(message => addMessage(message));
    });

    socket.on('message', (message) => {
        if (message.channel === currentChannel) {
            addMessage(message);
        }
    });

    socket.on('typing', (data) => {
        if (data.isTyping) {
            typingIndicator.textContent = `${data.username} is typing...`;
        } else {
            typingIndicator.textContent = '';
        }
    });

    socket.on('user-list', (users) => {
        onlineUsersSpan.textContent = users.length;
    });

    socket.on('call-invitation', (data) => {
        callInviteText.textContent = `${data.creator} started a ${data.type} call in #${data.channel}`;
        callInviteModal.classList.remove('hidden');
        
        acceptCallBtn.onclick = () => {
            callInviteModal.classList.add('hidden');
            joinCall(data.callId, data.type);
        };
        
        rejectCallBtn.onclick = () => {
            callInviteModal.classList.add('hidden');
        };
    });

    socket.on('call-created', (data) => {
        currentCallId = data.callId;
        startCall(data.type);
    });

    socket.on('call-participants', (participants) => {
        renderCallParticipants(participants);
    });

    socket.on('user-joined-call', (data) => {
        setupPeerConnection(data.userId, true);
    });

    socket.on('user-left-call', (data) => {
        if (remoteStreams.has(data.userId)) {
            remoteStreams.delete(data.userId);
            renderCallParticipants(Array.from(remoteStreams.keys()));
        }
    });

    socket.on('call-signal', async (data) => {
        if (peerConnections.has(data.from)) {
            await peerConnections.get(data.from).signal(data.signal);
        }
    });
}

// Channel management
createChannelBtn.addEventListener('click', () => {
    createChannelModal.classList.remove('hidden');
});

createChannelSubmit.addEventListener('click', async () => {
    const name = channelNameInput.value.trim();
    const description = channelDescInput.value.trim();

    if (!name) {
        alert('Channel name is required');
        return;
    }

    try {
        const response = await fetch('/api/channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, userId: currentUser?.id })
        });

        const data = await response.json();
        if (data.success) {
            createChannelModal.classList.add('hidden');
            channelNameInput.value = '';
            channelDescInput.value = '';
            loadChannels();
        } else {
            alert(data.error || 'Failed to create channel');
        }
    } catch (error) {
        alert('Connection error');
    }
});

async function loadChannels() {
    try {
        const response = await fetch('/api/channels');
        const data = await response.json();
        if (data.success) {
            renderChannels(data.channels);
        }
    } catch (error) {
        console.error('Error loading channels:', error);
    }
}

function renderChannels(channels) {
    channelList.innerHTML = '';
    channels.forEach(channel => {
        const item = document.createElement('div');
        item.className = 'channel-item';
        if (channel.name === currentChannel) {
            item.classList.add('active');
            if (window.friendsModule) {
                window.friendsModule.setCurrentChannelId(channel.id);
            }
            const channelSettingsBtn = document.getElementById('channelSettingsBtn');
            if (channelSettingsBtn) {
                channelSettingsBtn.style.display = 'block';
            }
        }
        item.setAttribute('data-channel', channel.name);
        item.setAttribute('data-channel-id', channel.id);
        const displayText = channel.avatar 
            ? `<img src="${channel.avatar}" style="width: 16px; height: 16px; border-radius: 2px; margin-right: 4px; vertical-align: middle;"># ${channel.name}`
            : `# ${channel.name}`;
        item.innerHTML = displayText;
        item.addEventListener('click', () => switchChannel(channel.name));
        channelList.appendChild(item);
    });
}

function switchChannel(channelName) {
    document.querySelectorAll('.channel-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-channel') === channelName) {
            item.classList.add('active');
            const channelId = item.getAttribute('data-channel-id');
            if (channelId && window.friendsModule) {
                window.friendsModule.setCurrentChannelId(channelId);
            }
            // Show channel settings button
            const channelSettingsBtn = document.getElementById('channelSettingsBtn');
            if (channelSettingsBtn) {
                channelSettingsBtn.style.display = 'block';
            }
        }
    });

    channelTitle.textContent = `# ${channelName}`;
    currentChannel = channelName;
    messagesContainer.innerHTML = '';
    socket.emit('join-channel', channelName);
}

// Messaging
sendButton.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

function sendMessage() {
    const text = messageInput.value.trim();
    if (text && socket) {
        socket.emit('message', { text });
        messageInput.value = '';
        socket.emit('typing', { isTyping: false });
        clearTimeout(typingTimeout);
        typingIndicator.textContent = '';
    }
}

messageInput.addEventListener('input', () => {
    if (socket && messageInput.value.trim()) {
        socket.emit('typing', { isTyping: true });
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
            socket.emit('typing', { isTyping: false });
        }, 1000);
    }
});

function addMessage(message) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    
    const timestamp = new Date(message.timestamp);
    const timeStr = timestamp.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
    });
    
    const avatarLetter = message.username[0].toUpperCase();
    
    messageDiv.innerHTML = `
        <div class="message-row">
            <div class="message-avatar">${avatarLetter}</div>
            <div class="message-content">
                <div class="message-header">
                    <span class="message-author">${escapeHtml(message.username)}</span>
                    <span class="message-timestamp">${timeStr}</span>
                </div>
                <div class="message-text">${escapeHtml(message.text)}</div>
            </div>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Calls
createCallBtn.addEventListener('click', () => {
    if (socket) {
        socket.emit('create-call', { type: 'video' });
    }
});

async function startCall(type) {
    callTitle.textContent = type === 'video' ? 'Video Call' : 'Voice Call';
    callUI.classList.remove('hidden');
    activeCallBtn.style.display = 'block';
    
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ 
            video: type === 'video',
            audio: true 
        });
        localVideo.srcObject = localStream;
        if (type !== 'video') {
            localVideo.style.display = 'none';
        }
        
        socket.emit('join-call', { callId: currentCallId });
    } catch (error) {
        console.error('Error accessing media:', error);
        alert('Could not access camera/microphone');
    }
}

async function joinCall(callId, type) {
    currentCallId = callId;
    startCall(type);
}

function renderCallParticipants(participants) {
    callParticipants.innerHTML = '';
    participants.forEach(participant => {
        const div = document.createElement('div');
        div.className = 'call-participant';
        div.innerHTML = `
            <video id="video-${participant.userId}" autoplay playsinline></video>
            <div class="call-participant-name">${participant.username}</div>
        `;
        callParticipants.appendChild(div);
    });
}

async function setupPeerConnection(userId, isInitiator) {
    const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    if (localStream) {
        localStream.getTracks().forEach(track => {
            pc.addTrack(track, localStream);
        });
    }

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('call-signal', {
                callId: currentCallId,
                signal: { candidate: event.candidate, type: 'ice' }
            });
        }
    };

    pc.ontrack = (event) => {
        const video = document.getElementById(`video-${userId}`) || 
                     document.createElement('video');
        video.id = `video-${userId}`;
        video.srcObject = event.streams[0];
        video.autoplay = true;
        video.playsInline = true;
        if (!document.getElementById(`video-${userId}`)) {
            callParticipants.appendChild(video);
        }
        remoteStreams.set(userId, event.streams[0]);
    };

    peerConnections.set(userId, pc);

    if (isInitiator) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('call-signal', {
            callId: currentCallId,
            signal: { type: 'offer', sdp: offer.sdp }
        });
    }
}

closeCallBtn.addEventListener('click', () => {
    endCall();
});

leaveCallBtn.addEventListener('click', () => {
    endCall();
});

function endCall() {
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    peerConnections.forEach(pc => pc.close());
    peerConnections.clear();
    remoteStreams.clear();
    
    if (socket && currentCallId) {
        socket.emit('leave-call', { callId: currentCallId });
    }
    
    callUI.classList.add('hidden');
    activeCallBtn.style.display = 'none';
    currentCallId = null;
    callParticipants.innerHTML = '';
    remoteVideos.innerHTML = '';
}

muteBtn.addEventListener('click', () => {
    if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            muteBtn.classList.toggle('active', !audioTrack.enabled);
        }
    }
});

videoBtn.addEventListener('click', () => {
    if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            videoBtn.classList.toggle('active', !videoTrack.enabled);
            localVideo.style.display = videoTrack.enabled ? 'block' : 'none';
        }
    }
});

function updateUserStatus() {
    if (currentUser) {
        userAvatar.textContent = currentUser.username[0].toUpperCase();
        usernameDisplay.textContent = currentUser.username;
        if (currentUser.emailVerified === 1 || currentUser.emailVerified === true) {
            emailStatus.classList.add('verified');
            emailStatus.title = 'Email verified';
        }
        if (currentUser.phoneVerified === 1 || currentUser.phoneVerified === true) {
            phoneStatus.classList.add('verified');
            phoneStatus.title = 'Phone verified';
        }
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
