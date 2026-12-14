const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');

const ISSUER = 'proj4-kadr';
const AUDIENCE = 'kadr-api';
const LIFETIME_SECONDS = 15 * 60;

function loadKey() {
  const encoded = process.env.JWT_SECRET_B64;
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) {
    throw new Error('Ustaw JWT_SECRET_B64 jako Base64 32 losowych bajtów');
  }
  const secret = Buffer.from(encoded, 'base64');
  if (secret.length !== 32 || secret.toString('base64') !== encoded) {
    throw new Error('JWT_SECRET_B64 ma niepoprawny format');
  }
  return secret;
}

// Sekret wczytujemy raz podczas startu serwera; brak sekretu zatrzymuje start.
const SECRET = loadKey();

function issueAccessToken(user) {
  return jwt.sign({ uprawnienia: user.uprawnienia }, SECRET, {
    algorithm: 'HS256',
    issuer: ISSUER,
    audience: AUDIENCE,
    subject: String(user.id),
    jwtid: randomUUID(),
    expiresIn: LIFETIME_SECONDS
  });
}

function verifyAccessToken(token) {
  // jwt.verify sprawdza podpis, exp, iss, aud i dopuszczony algorytm (tylko HS256).
  const payload = jwt.verify(token, SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
    clockTolerance: 5
  });
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Number.isInteger(payload.exp) ||
    typeof payload.sub !== 'string' ||
    !/^[1-9][0-9]*$/.test(payload.sub)
  ) {
    throw new Error('Brak wymaganych pól w JWT');
  }
  const id = Number(payload.sub);
  if (!Number.isSafeInteger(id)) {
    throw new Error('Niepoprawne sub');
  }
  return { id, payload };
}

module.exports = { issueAccessToken, verifyAccessToken, LIFETIME_SECONDS };
