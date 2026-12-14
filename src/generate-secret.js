const { randomBytes } = require('node:crypto');

// Uruchom przez: npm run generate-secret
// Wynik skopiuj do zmiennej środowiskowej JWT_SECRET_B64. Nie zapisuj go w kodzie ani w Git.
console.log(randomBytes(32).toString('base64'));
