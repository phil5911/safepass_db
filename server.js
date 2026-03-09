require('dotenv').config({override: true});

const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const { error } = require('console');
const { encrypt, decrypt } = require('./utils/crypto');

const app = express();

// Middleware pour parser le JSON
app.use(express.json());

// Sert les fichiers statiques du dossier "public"
app.use(express.static(path.join(__dirname, 'public')));

// Configuration de la connexion à la base de données PostgreSQL
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Route d'inscription

/**
 * Inscription d'un nouvel utilisateur
 * Reçoit un nom d'utilisateur et un mot de passe, les hache et les stocke dans la base de données
 * Retourne un message de succès ou d'erreur.
  */

app.post('/api/auth/register', async (req, res) => {
    const { email, password } = req.body;

    try {
        // Vérifie si l'utilisateur existe déjà

        // 1. On hache le mot de passe avant de le stocker pour des raisons de sécurité
        const passwordHash = await bcrypt.hash(password, 10);

        // 2. Insertion de l'utilisateur dans la base de données
        await pool.query
            ('INSERT INTO users (email, password_hash) VALUES ($1, $2)', [email, passwordHash]);
        res.status(201).json({ message: 'Utilisateur créé avec succès' });
    } catch (error) {
        console.error('Erreur lors de l\'inscription:', error);
        res.status(500).json({ error: 'Erreur interne du serveur' });
    }
});


/**
 * Connexion login d'un utilisateur 
 * Si les identifiants sont corrects, génére un token JWT pour l'authentification future
 */

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    // 🔍 Ajoute ceci pour voir ce que ton backend reçoit
    console.log("Email reçu :", email);
    console.log("Password reçu :", password);
    console.log("Password reçu (longueur) :", password.length);
    console.log("Password brut :", JSON.stringify(password));


    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Identifiants invalides' });
        }

        const user = result.rows[0];

        const isPasswordValid = await bcrypt.compare(password, user.password_hash);

        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Identifiants invalides' });
        }

        const token = jwt.sign(
            { userId: user.user_id },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({ message: "Connexion réussie", token });

    } catch (error) {
        console.error('Erreur lors de la connexion:', error);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// Middleware d'authentification pour protéger les routes suivantes
/**
 * Fonction middleware pour vérifier le token JWT dans les requêtes protégées
 * @param {*} req 
 * @param {*} res 
 * @param {*} next 
 * @returns 
 */
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Accès refusé : token manquant' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token invalide' });
        }
        req.user = user;
        next();
    });
};

// ----Routes protégées pour la gestion des mots de passe (CRUD)----
function decryptRows(rows) {
    return rows.map(row => ({
        ...row,
        password_value: decrypt(row.password_value)
    }));
}

app.get('/api/passwords', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM passwords WHERE user_id = $1',
            [req.user.userId]
        );

        // Déchiffre les mots de passe
        const decrypted = decryptRows(result.rows);

        // Renvoie les données déchiffrées
        res.json(decrypted);

    } catch (error) {
        console.error('Erreur lors de la récupération des mots de passe:', error);
        res.status(500).json({ error: 'Erreur interne du serveur' });
    }
});
            
// D'autres routes pour créer, mettre à jour et supprimer les mots de passe seraient similaires, en utilisant le même middleware d'authentification pour protéger l'accès.
// Ajouter un MDP sécurisé pour les mots de passe stockés dans la base de données en utilisant les fonctions encrypt et decrypt du module crypto.js
app.post('/api/passwords', authenticateToken, async (req, res) => {
    const { site_name, username, password_value } = req.body;
    const encryptedPassword = encrypt(password_value);
    await pool.query(
        'INSERT INTO passwords (site_name, username, password_value, user_id) VALUES ($1, $2, $3, $4)',
        [site_name, username, encryptedPassword, req.user.userId]
    );
    res.json({ message: 'Mot de passe ajouté avec succès' });
});

// Suppression d'un mot de passe
app.delete('/api/passwords/:id', authenticateToken, async (req, res) => {
    const passwordId = req.params.id;
    await pool.query('DELETE FROM passwords WHERE id_password = $1 AND user_id = $2', [req.params.id, req.user.userId]);
    res.json({
        message: 'Mot de passe supprimé avec succès'
    });
});

// Supprimer un utilisateur et tous ses mots de passe associés
app.delete('/api/auth/delete', authenticateToken, async (req, res) => {
    await pool.query('DELETE FROM users WHERE id = $1', [req.user.userId]);
    res.json({
        message: 'Utilisateur supprimé avec succès'
    });
});

// Démarre le serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur le port ${PORT}`);
});












