document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('signup-form');
    const loginForm = document.getElementById('login-form');
    const errorDiv = document.getElementById('auth-error');
    const logoutBtn = document.getElementById('logout-btn');
    const userDisplayEmail = document.getElementById('user-display-email');

    const getUsers = () => {
        try {
            return JSON.parse(localStorage.getItem('users')) || [];
        } catch (e) {
            return [];
        }
    };
    
    let currentUser = null;
    try {
        currentUser = JSON.parse(localStorage.getItem('currentUser'));
    } catch (e) {
        currentUser = null;
    }

    const showError = (msg) => {
        if (errorDiv) {
            errorDiv.innerText = msg;
            errorDiv.classList.remove('hidden');
        }
    };

    // Route guards
    const isAuthPage = window.location.pathname.includes('login.html') || window.location.pathname.includes('signup.html');
    if (currentUser) {
        if (isAuthPage) window.location.href = 'index.html';
        if (userDisplayEmail) userDisplayEmail.innerText = currentUser.email;
    } else if (!isAuthPage && (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/'))) {
        window.location.href = 'login.html';
    }

    // Account creation
    if (signupForm) {
        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email').value.trim();
            const password = document.getElementById('auth-password').value.trim();
            const users = getUsers();

            if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
                return showError('An account with this email address already exists.');
            }

            users.push({ email, password });
            localStorage.setItem('users', JSON.stringify(users));
            alert('Account created! Please log in.');
            window.location.href = 'login.html';
        });
    }

    // Log in submission
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email').value.trim();
            const password = document.getElementById('auth-password').value.trim();
            const valid = getUsers().find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);

            if (valid) {
                localStorage.setItem('currentUser', JSON.stringify(valid));
                window.location.href = 'index.html';
            } else {
                showError('Invalid email or password.');
            }
        });
    }

    // Log out action
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('currentUser');
            window.location.href = 'login.html';
        });
    }
});