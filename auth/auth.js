/* =====================================================
   TISH STORE — AUTH MODULE (Google OAuth)
   Client-side Google Identity Services integration
   ===================================================== */

const Auth = (() => {
    const STORAGE_KEY = 'tish_auth';
    const GOOGLE_CLIENT_ID = '67970829246-eoo42ui2n7ku2hb2evpmd5ejiqoe563t.apps.googleusercontent.com';
    
    let _user = null;
    let _initialized = false;

    function _loadSession() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                _user = JSON.parse(raw);
                return true;
            }
        } catch (e) {}
        return false;
    }

    function _saveSession(userData) {
        _user = userData;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
        if (typeof Storage !== 'undefined' && Storage.set) {
            Storage.set(STORAGE_KEY, userData);
        }
    }

    function _clearSession() {
        _user = null;
        localStorage.removeItem(STORAGE_KEY);
    }

    function isLoggedIn() {
        return !!_user;
    }

    function getUser() {
        return _user;
    }

    function _handleCredentialResponse(response) {
        try {
            // Decode the JWT token from Google
            const payload = _parseJwt(response.credential);
            if (!payload || !payload.email) {
                if (typeof App !== 'undefined') App.showToast('Ошибка авторизации', 'error');
                return;
            }

            const authData = {
                email: payload.email,
                name: payload.name || '',
                avatar: payload.picture || null,
                googleId: payload.sub,
                loginTime: Date.now()
            };

            _saveSession(authData);

            // Sync profile with Google data if profile is empty
            _syncProfileWithGoogle(authData);

            // Hide auth overlay
            _hideOverlay();

            if (typeof App !== 'undefined') App.showToast(`Добро пожаловать, ${authData.name}!`, 'success');
            if (typeof Notifications !== 'undefined') {
                Notifications.push('👋', 'Вход выполнен', `Вы вошли как ${authData.email}`, 'success');
            }
        } catch (e) {
            console.error('Auth error:', e);
            if (typeof App !== 'undefined') App.showToast('Ошибка авторизации', 'error');
        }
    }

    function _syncProfileWithGoogle(authData) {
        try {
            const raw = localStorage.getItem('tish_profile');
            let profile = raw ? JSON.parse(raw) : null;
            
            // Check if this profile belongs to a different user or is leftover demo data
            const isNewUser = !profile 
                || !profile.googleId 
                || profile.googleId !== authData.googleId;
            
            if (isNewUser) {
                // Clear ALL old user data for a fresh start
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('tish_') && key !== 'tish_auth') {
                        keysToRemove.push(key);
                    }
                    if (key && key.startsWith('chat_')) {
                        keysToRemove.push(key);
                    }
                }
                keysToRemove.forEach(k => localStorage.removeItem(k));
                
                // Re-init profile module with clean state + Google data
                if (typeof Profile !== 'undefined' && Profile.init) {
                    Profile.init();
                    const p = Profile.getUserData ? Profile.getUserData() : null;
                    if (p) {
                        p.name = authData.name || '';
                        p.email = authData.email;
                        p.googleId = authData.googleId;
                        if (authData.avatar) p.avatar = authData.avatar;
                        p.joinDate = new Date().toISOString();
                        if (Profile.save) Profile.save();
                    }
                }
            }
        } catch (e) { console.error('Profile sync error:', e); }
    }

    function _parseJwt(token) {
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(
                atob(base64).split('').map(c =>
                    '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
                ).join('')
            );
            return JSON.parse(jsonPayload);
        } catch (e) {
            return null;
        }
    }

    function _showOverlay() {
        const overlay = document.getElementById('authOverlay');
        if (overlay) {
            overlay.classList.remove('is-hidden');
            // Generate stars
            const starsContainer = overlay.querySelector('.auth-stars');
            if (starsContainer && starsContainer.children.length === 0) {
                for (let i = 0; i < 40; i++) {
                    const star = document.createElement('div');
                    star.className = 'auth-star';
                    star.style.left = Math.random() * 100 + '%';
                    star.style.top = Math.random() * 100 + '%';
                    const size = (1 + Math.random() * 2.5) + 'px';
                    star.style.width = size;
                    star.style.height = size;
                    star.style.setProperty('--dur', (2 + Math.random() * 4) + 's');
                    star.style.setProperty('--star-opacity', (0.2 + Math.random() * 0.5).toString());
                    star.style.animationDelay = Math.random() * 5 + 's';
                    starsContainer.appendChild(star);
                }
            }
        }
    }

    function _hideOverlay() {
        const overlay = document.getElementById('authOverlay');
        if (overlay) {
            overlay.classList.add('is-hidden');
            setTimeout(() => {
                overlay.style.display = 'none';
            }, 500);
        }
    }

    function logout() {
        _clearSession();
        // Clear profile data
        localStorage.removeItem('tish_profile');
        // Reload to show auth screen
        window.location.reload();
    }

    function init() {
        if (_initialized) return;
        _initialized = true;

        if (_loadSession()) {
            // Already logged in
            _hideOverlay();
            return;
        }

        // Not logged in — show auth overlay
        _showOverlay();

        // Initialize Google Sign-In
        if (typeof google !== 'undefined' && google.accounts) {
            _initGoogleSignIn();
        } else {
            // Wait for Google GSI script to load
            window._authInitGoogle = () => {
                _initGoogleSignIn();
            };
        }
    }

    function _initGoogleSignIn() {
        if (typeof google === 'undefined' || !google.accounts) return;

        google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: _handleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: false
        });

        // Render the button inside our custom container
        const btnContainer = document.getElementById('googleSignInBtn');
        if (btnContainer) {
            google.accounts.id.renderButton(btnContainer, {
                type: 'standard',
                theme: 'outline',
                size: 'large',
                width: 340,
                text: 'signin_with',
                shape: 'pill',
                logo_alignment: 'left'
            });
        }
    }

    // Public API
    return {
        init,
        isLoggedIn,
        getUser,
        logout
    };
})();
