const crypto = require("crypto");

// Clé AES-256 : 32 bytes (64 hex chars)
const ENCRYPTION_KEY = Buffer.from(process.env.ENCRYPTION_KEY.trim(),"hex");

// AES-256-GCM utilise un IV de 12 bytes
const ALGORITHM = "aes-256-gcm";

function encrypt(text) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);

    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");

    const tag = cipher.getAuthTag().toString("hex");

    return `${iv.toString("hex")}:${tag}:${encrypted}`;
}

function decrypt(text) {
    const [ivHex, tagHex, encrypted] = text.split(":");

    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");

    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
}

module.exports = { encrypt, decrypt };
