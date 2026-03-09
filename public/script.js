// ===============================
// Variables globales
// ===============================
let USER_TOKEN = localStorage.getItem("safePass_token") || null;

// ===============================
// Initialisation
// ===============================
document.addEventListener("DOMContentLoaded", () => {
    setupTheme();
    setupAuthSwitch();
    setupAuthHandlers();
    setupPasswordGenerator();
    setupSaveHandler();
    setupLogout();
    setupStrengthIndicator();

    if (USER_TOKEN) {
        showApp();
        displayVault();
    } else {
        showAuth();
    }
});

// ===============================
// Affichage sections
// ===============================
function showAuth() {
    document.getElementById("auth-section").style.display = "block";
    document.getElementById("register-section").style.display = "none";
    document.getElementById("app-section").style.display = "none";
}

function showApp() {
    document.getElementById("auth-section").style.display = "none";
    document.getElementById("register-section").style.display = "none";
    document.getElementById("app-section").style.display = "block";
}

// ===============================
// Authentification
// ===============================
async function login(email, password) {
    const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
        USER_TOKEN = data.token;
        localStorage.setItem("safePass_token", data.token);
        alert("Connexion réussie !");
        showApp();
        displayVault();
    } else {
        alert(data.error || "Erreur lors de la connexion");
    }
}

async function register(email, password) {
    const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
        alert("Compte créé avec succès !");
        showAuth();
    } else {
        alert(data.error || "Erreur lors de l'inscription");
    }
}

// ===============================
// Switch Login / Register
// ===============================
function setupAuthSwitch() {
    document.getElementById("show-register").addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("auth-section").style.display = "none";
        document.getElementById("register-section").style.display = "block";
    });

    document.getElementById("show-login").addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("register-section").style.display = "none";
        document.getElementById("auth-section").style.display = "block";
    });
}

function setupAuthHandlers() {
    document.getElementById("btnLogin").addEventListener("click", () => {
        const email = document.getElementById("loginEmail").value;
        const password = document.getElementById("loginPass").value;
        if (!email || !password) return alert("Veuillez remplir email et mot de passe.");
        login(email, password);
    });

    document.getElementById("btnRegister").addEventListener("click", () => {
        const email = document.getElementById("registerEmail").value;
        const password = document.getElementById("registerPass").value;
        if (!email || !password) return alert("Veuillez remplir email et mot de passe.");
        register(email, password);
    });
}

// ===============================
// Déconnexion
// ===============================
function setupLogout() {
    document.getElementById("btnLogout").addEventListener("click", () => {
        localStorage.removeItem("safePass_token");
        USER_TOKEN = null;
        alert("Déconnecté !");
        showAuth();
    });
}

// ===============================
// Mode sombre
// ===============================
function setupTheme() {
    const btn = document.getElementById("toggleTheme");

    btn.addEventListener("click", () => {
        document.body.classList.toggle("dark");

        const isDark = document.body.classList.contains("dark");
        localStorage.setItem("theme", isDark ? "dark" : "light");

        btn.textContent = isDark ? "☀️ Mode clair" : "🌙 Mode sombre";
    });

    if (localStorage.getItem("theme") === "dark") {
        document.body.classList.add("dark");
        btn.textContent = "☀️ Mode clair";
    }
}

// ===============================
// Génération de mot de passe
// ===============================
function setupPasswordGenerator() {
    const btnGenerate = document.getElementById("btnGenerate");
    const passInput = document.getElementById("generatedPassword");

    btnGenerate.addEventListener("click", () => {
        const pwd = generateSecurePassword();
        passInput.value = pwd;
        updateStrengthIndicator(pwd);
    });
}

function generateSecurePassword(length = 16) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+";
    let result = "";

    const values = new Uint32Array(length);
    crypto.getRandomValues(values);

    for (let i = 0; i < length; i++) {
        result += charset[values[i] % charset.length];
    }

    return result;
}

// ===============================
// Indicateur de force du mot de passe
// ===============================
function setupStrengthIndicator() {
    const input = document.getElementById("generatedPassword");
    input.addEventListener("input", (e) => updateStrengthIndicator(e.target.value));
}

function updateStrengthIndicator(password) {
    const bar = document.getElementById("strength-bar");

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    const colors = ["#ff4d4d", "#ff884d", "#ffcc00", "#99cc33", "#2eb82e"];
    bar.style.background = colors[score - 1] || "#ccc";
    bar.style.width = (score * 20) + "%";
}

// ===============================
// Sauvegarde dans le coffre
// ===============================
function setupSaveHandler() {
    document.getElementById("btnSave").addEventListener("click", async () => {
        if (!USER_TOKEN) {
            return alert("Vous devez être connecté pour enregistrer un mot de passe.");
        }

        const data = {
            site_name: document.getElementById("siteName").value,
            username: document.getElementById("username").value,
            password_value: document.getElementById("generatedPassword").value
        };

        if (!data.site_name || !data.password_value) {
            return alert("Veuillez remplir le site et le mot de passe.");
        }

        const response = await fetch("/api/passwords", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${USER_TOKEN}`
            },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            alert("Mot de passe enregistré !");
            displayVault();
        } else {
            alert("Erreur lors de l'enregistrement.");
        }
    });
}

// ===============================
// Affichage du coffre
// ===============================
async function displayVault() {
    const list = document.getElementById("credentialsList");

    list.innerHTML = "<p>Chargement...</p>";

    try {
        const response = await fetch("/api/passwords", {
            headers: { "Authorization": `Bearer ${USER_TOKEN}` }
        });

        const passwords = await response.json();
        list.innerHTML = "";

        if (!passwords.length) {
            list.innerHTML = "<p>Votre coffre est vide.</p>";
            return;
        }

        passwords.forEach(p => {
            const item = document.createElement("div");
            item.className = "storage-card";
            item.style.marginBottom = "10px";
            item.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <strong>${p.site_name}</strong><br>
                        <small>${p.username}</small>
                    </div>
                    <div>
                        <button onclick="copyToClipboard('${p.password_value}')" title="Copier">📋</button>
                        <button onclick="deleteEntry(${p.id_password})" style="background:#ff4444; color:white;" title="Supprimer">🗑️</button>
                    </div>
                </div>
                <input type="password" value="${p.password_value}" readonly 
                       style="margin-top:10px; background:#eee; width:100%;"
                       onclick="this.type='text'" onblur="this.type='password'">
            `;
            list.appendChild(item);
        });
    } catch (err) {
        list.innerHTML = "<p style='color:red;'>Erreur lors du chargement du coffre.</p>";
    }
}

// ===============================
// Utilitaires
// ===============================
async function deleteEntry(id) {
    if (!confirm("Supprimer cette entrée ?")) return;

    const response = await fetch(`/api/passwords/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${USER_TOKEN}` }
    });

    if (response.ok) {
        displayVault();
    } else {
        alert("Erreur lors de la suppression.");
    }
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text)
        .then(() => alert("Mot de passe copié !"))
        .catch(err => alert("Erreur lors de la copie : " + err));
}
