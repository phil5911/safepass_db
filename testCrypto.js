require("dotenv").config();

const { encrypt, decrypt } = require("./utils/crypto");

const data = "mypassword123";

const encrypted = encrypt(data);
console.log("Encrypted:", encrypted);

const decrypted = decrypt(encrypted);
console.log("Decrypted:", decrypted);