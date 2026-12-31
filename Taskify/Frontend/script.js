/* =========================================
   Taskify - LOGIN SCRIPT
========================================= */

const API_BASE_URL = "http://localhost:5000/api";

const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const loginForm = document.getElementById("loginForm");

/* =========================================
   PASSWORD SHOW / HIDE
========================================= */
if (togglePassword && passwordInput) {
    togglePassword.addEventListener("click", function () {
        const icon = togglePassword.querySelector("i");
        if (passwordInput.type === "password") {
            passwordInput.type = "text";
            icon.classList.remove("fa-eye-slash");
            icon.classList.add("fa-eye");
        } else {
            passwordInput.type = "password";
            icon.classList.remove("fa-eye");
            icon.classList.add("fa-eye-slash");
        }
    });
}

/* =========================================
   LOGIN FORM (CONNECTED TO BACKEND)
========================================= */
if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value.trim();

        if (!email) {
            alert("Please enter your email address.");
            return;
        }

        if (!password) {
            alert("Please enter your password.");
            return;
        }

        const loginButton = loginForm.querySelector(".login-button");
        const originalText = loginButton.innerHTML;
        loginButton.disabled = true;
        loginButton.innerHTML = "Logging in...";

        try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Invalid credentials.");
            }

            // Save JWT token and user info
            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            window.location.href = "dashboard.html";
        } catch (error) {
            alert(error.message);
        } finally {
            loginButton.disabled = false;
            loginButton.innerHTML = originalText;
        }
    });
}

const focusBtn = document.getElementById('focusBtn');
const focusPopup = document.getElementById('focusPopup');
const closeFocus = document.getElementById('closeFocus');

// Open popup
focusBtn.addEventListener('click', (e) => {
    e.preventDefault();
    focusPopup.style.display = 'flex';
});

// Close popup
closeFocus.addEventListener('click', () => {
    focusPopup.style.display = 'none';
});