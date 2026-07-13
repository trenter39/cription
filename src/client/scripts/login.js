document.addEventListener('DOMContentLoaded', () => {
    // UI Animation
    const authContainer = document.getElementById('auth-container');

    setTimeout(() => {
        requestAnimationFrame(() => {
            if (authContainer) authContainer.classList.add('visible');
        });
    }, 300);

    // REGISTER LOGIC
    const formRegister = document.getElementById('form-register');

    formRegister.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Capture inputs
        const username = document.getElementById('input-register-username').value.trim();
        const email = document.getElementById('input-register-email').value.trim();
        const verifyEmail = document.getElementById('input-register-verify-email').value.trim();
        const password = document.getElementById('input-register-password').value.trim();
        const verifyPassword = document
            .getElementById('input-register-verify-password')
            .value.trim();

        // Client-side validation
        if (!username || !email || !verifyEmail || !password || !verifyPassword) {
            return showStatus(
                'Please fill in all registration fields.',
                'error',
                'feedback-register'
            );
        }
        if (email !== verifyEmail) {
            return showStatus("Emails don't match!", 'error', 'feedback-register');
        }
        if (password !== verifyPassword) {
            return showStatus("Passwords don't match!", 'error', 'feedback-register');
        }

        // API request
        try {
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password }),
            });

            const data = await res.json();

            // Handle Response
            if (!res.ok) {
                // Extract error message from server response
                const msg = data.error || 'Registration failed!';
                return showStatus(msg, 'error', 'feedback-register');
            }

            // Success
            showStatus('Registration successful!', 'success', 'feedback-register');
            formRegister.reset();
        } catch (err) {
            console.error('Registration error:', err);
            showStatus('Server error! Try again later.', 'error', 'feedback-register');
        }
    });

    const formLogin = document.getElementById('form-login');

    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Capture inputs
        const email = document.getElementById('input-login-email').value.trim();
        const password = document.getElementById('input-login-password').value.trim();

        if (!email || !password) {
            return showStatus('Please enter both email and password.', 'error', 'feedback-login');
        }

        // API request
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json();

            // Handle error
            if (!res.ok) {
                const msg = data.error || 'Login failed!';
                return showStatus(msg, 'error', 'feedback-login');
            }

            // Handle success - redirect
            window.location.href = '/account';
        } catch (err) {
            console.error('Login error:', err);
            showStatus('Server error! Try again later.', 'error', 'feedback-login');
        }
    });

    function showStatus(message, variant, fallbackId) {
        if (window.AppModal) {
            window.AppModal.show({
                title: variant === 'success' ? 'Success' : 'Error',
                message,
                variant,
            });
            return;
        }

        const fallbackElement = document.getElementById(fallbackId);

        if (!fallbackElement) {
            return;
        }

        fallbackElement.textContent = message;
        fallbackElement.classList.remove('hidden');
        fallbackElement.style.color = variant === 'success' ? 'darkgreen' : 'darkred';
    }
});
