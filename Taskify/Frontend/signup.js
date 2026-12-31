/* =========================================
   Taskify - SIGNUP SCRIPT
========================================= */

const API_BASE_URL = "http://localhost:5000/api";

const signupForm = document.getElementById("signupForm");
const fullname = document.getElementById("fullname");
const email = document.getElementById("signupEmail");
const password = document.getElementById("signupPassword");
const confirmPassword = document.getElementById("confirmPassword");
const terms = document.getElementById("terms");

/* =========================================
   PASSWORD SHOW / HIDE
========================================= */
function setupPasswordToggle(buttonId, inputId) {
    const button = document.getElementById(buttonId);
    const input = document.getElementById(inputId);
    if (!button || !input) return;

    button.addEventListener("click", function () {
        const icon = button.querySelector("i");
        if (input.type === "password") {
            input.type = "text";
            icon.classList.remove("fa-eye-slash");
            icon.classList.add("fa-eye");
        } else {
            input.type = "password";
            icon.classList.remove("fa-eye");
            icon.classList.add("fa-eye-slash");
        }
    });
}

setupPasswordToggle("showPassword", "signupPassword");
setupPasswordToggle("showConfirmPassword", "confirmPassword");

/* =========================================
   PASSWORD STRENGTH
========================================= */
const strengthBars = document.querySelectorAll(".strength-bars span");
const strengthText = document.getElementById("strengthText");

if (password) {
    password.addEventListener("input", function () {
        const value = password.value;
        let strength = 0;

        if (value.length >= 8) strength++;
        if (/[a-z]/.test(value)) strength++;
        if (/[A-Z]/.test(value)) strength++;
        if (/[0-9]/.test(value) || /[^A-Za-z0-9]/.test(value)) strength++;

        strengthBars.forEach(bar => bar.style.background = "#e2e2e9");

        if (value.length === 0) {
            strengthText.textContent = "Password strength";
            return;
        }

        if (strength <= 1) {
            strengthBars[0].style.background = "#e85b5b";
            strengthText.textContent = "Weak password";
        } else if (strength <= 3) {
            for (let i = 0; i < 3; i++) {
                strengthBars[i].style.background = "#e6a23c";
            }
            strengthText.textContent = "Medium password";
        } else {
            strengthBars.forEach(bar => bar.style.background = "#4f2ee8");
            strengthText.textContent = "Strong password";
        }
    });
}

/* =========================================
   CONFIRM PASSWORD CHECK
========================================= */
if (confirmPassword && password) {
    confirmPassword.addEventListener("input", function () {
        if (confirmPassword.value === "") {
            confirmPassword.style.borderColor = "#dedfe6";
            return;
        }
        if (confirmPassword.value === password.value) {
            confirmPassword.style.borderColor = "#4caf50";
        } else {
            confirmPassword.style.borderColor = "#e85b5b";
        }
    });
}

/* =========================================
   FORM SUBMISSION (CONNECTED TO BACKEND)
========================================= */
if (signupForm) {
    signupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const nameValue = fullname.value.trim();
        const emailValue = email.value.trim();
        const passwordValue = password.value;
        const confirmPasswordValue = confirmPassword.value;

        if (!nameValue) {
            alert("Please enter your full name.");
            fullname.focus();
            return;
        }

        if (!emailValue) {
            alert("Please enter your email.");
            email.focus();
            return;
        }

        if (passwordValue.length < 6) {
            alert("Password must contain at least 6 characters.");
            password.focus();
            return;
        }

        if (passwordValue !== confirmPasswordValue) {
            alert("Passwords do not match.");
            confirmPassword.focus();
            return;
        }

        if (!terms.checked) {
            alert("Please accept the Terms & Conditions.");
            return;
        }

        const submitButton = signupForm.querySelector("button[type='submit']");
        const originalText = submitButton.innerHTML;
        submitButton.disabled = true;
        submitButton.innerHTML = "Creating Account...";

        try {
            const response = await fetch(`${API_BASE_URL}/auth/signup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: nameValue,
                    email: emailValue,
                    password: passwordValue
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to create account.");
            }

            // Save JWT token and user info
            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            alert("Account created successfully! 🎉");
            window.location.href = "dashboard.html";
        } catch (error) {
            alert(error.message);
        } finally {
            submitButton.disabled = false;
            submitButton.innerHTML = originalText;
        }
    });
}