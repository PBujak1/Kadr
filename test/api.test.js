const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kadr-jwt-test-'));
const TMP_DB = path.join(TMP_DIR, 'kadr-test.db');
const TEST_JWT_SECRET_B64 = randomBytes(32).toString('base64');

let serverProc;
let serverStderr = '';
let serverStdout = '';

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (serverProc && serverProc.exitCode !== null) {
      throw new Error(
        `Serwer zakończył działanie (kod ${serverProc.exitCode}): ${serverStderr || serverStdout}`
      );
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // serwer jeszcze startuje
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(
    `Serwer nie uruchomił się w oczekiwanym czasie. stdout=${serverStdout} stderr=${serverStderr}`
  );
}

test.before(async () => {
  fs.writeFileSync(TMP_DB, '');
  const env = {
    ...process.env,
    KADR_DB: TMP_DB,
    PORT: String(PORT),
    JWT_SECRET_B64: TEST_JWT_SECRET_B64,
    PROJ_ADMIN_LOGIN: 'admin',
    PROJ_ADMIN_PASSWORD: 'admin_super_secret_123'
  };

  await new Promise((resolve, reject) => {
    const seed = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'seed.js')], {
      env,
      stdio: 'pipe'
    });
    let errOut = '';
    seed.stderr.on('data', (d) => { errOut += d.toString(); });
    seed.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`seed.js exited with ${code}: ${errOut}`));
    });
  });

  serverProc = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    env,
    stdio: 'pipe'
  });
  serverProc.stdout.on('data', (d) => { serverStdout += d.toString(); });
  serverProc.stderr.on('data', (d) => { serverStderr += d.toString(); });

  await waitForServer(`${BASE_URL}/api`);
});

test.after(async () => {
  if (serverProc && serverProc.exitCode === null) {
    const exited = new Promise((resolve) => serverProc.once('exit', resolve));
    serverProc.kill();
    await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
  }
  try {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  } catch {
    // Windows może krótko przytrzymywać uchwyt pliku tymczasowego
  }
});

test('Frontend z public/ działa na /, a pliki backendu nie są udostępniane', async () => {
  const htmlRes = await fetch(`${BASE_URL}/`);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes('id="root"'));
  assert.ok(html.includes('app.js'));

  const jsRes = await fetch(`${BASE_URL}/app.js`);
  assert.equal(jsRes.status, 200);

  const secretRes = await fetch(`${BASE_URL}/src/server.js`);
  assert.equal(secretRes.status, 404);
});

test('GET /api/filmy oraz GET /api/filmy/1 są publiczne (200), a nieistniejące ID daje 404', async () => {
  const listRes = await fetch(`${BASE_URL}/api/filmy`);
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.ok(Array.isArray(list) && list.length >= 5);

  const oneRes = await fetch(`${BASE_URL}/api/filmy/1`);
  assert.equal(oneRes.status, 200);
  const movie = await oneRes.json();
  assert.equal(movie.id, 1);
  assert.equal(movie.tytulPl, 'Ostatni Kadr');
  assert.ok(movie.rezyser);
  assert.ok(movie.gatunek);

  const missingRes = await fetch(`${BASE_URL}/api/filmy/999999`);
  assert.equal(missingRes.status, 404);
});

test('POST /api/filmy bez JWT i GET /api/auth/me z uszkodzonym JWT zwracają 401', async () => {
  const noJwtRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rezyserId: 1,
      tytulPl: 'Bez tokenu',
      tytulEn: 'No Token',
      rokProdukcji: 2025,
      gatunekId: 1
    })
  });
  assert.equal(noJwtRes.status, 401);

  const damagedRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.nieprawidlowy.podpis' }
  });
  assert.equal(damagedRes.status, 401);

  const badLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: 'admin', haslo: 'zle_haslo' })
  });
  assert.equal(badLogin.status, 401);
});

test('Zwykły użytkownik (rola 0) otrzymuje JWT, ale dostaje 403 przy POST /api/filmy i 201 przy POST /api/opinie', async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: 'marta', haslo: 'user1234' })
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.headers.get('cache-control'), 'no-store');
  const auth = await loginRes.json();
  assert.equal(auth.tokenType, 'Bearer');
  assert.equal(auth.expiresIn, 900);
  assert.equal(auth.accessToken.split('.').length, 3);

  const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${auth.accessToken}` }
  });
  assert.equal(meRes.status, 200);
  const me = await meRes.json();
  assert.equal(me.login, 'marta');
  assert.equal(me.uprawnienia, 0);

  const forbiddenRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth.accessToken}`
    },
    body: JSON.stringify({
      rezyserId: 1,
      tytulPl: 'Brak roli',
      tytulEn: 'No Role',
      rokProdukcji: 2025,
      gatunekId: 1
    })
  });
  assert.equal(forbiddenRes.status, 403);

  const revRes = await fetch(`${BASE_URL}/api/opinie`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${auth.accessToken}`
    },
    body: JSON.stringify({
      filmId: 4,
      ocena: 9,
      tresc: 'Świetny dramat obyczajowy.'
    })
  });
  assert.equal(revRes.status, 201);
});

test('Administrator z JWT może dodać (201) i edytować film (200), a odebranie roli w SQLite od razu daje 403', async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: 'admin', haslo: 'admin_super_secret_123' })
  });
  assert.equal(loginRes.status, 200);
  const { accessToken } = await loginRes.json();

  const badInputRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      rezyserId: 1,
      tytulPl: '',
      tytulEn: 'Bad',
      rokProdukcji: 1800,
      gatunekId: 1
    })
  });
  assert.equal(badInputRes.status, 400);

  const wrongTypeRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      Authorization: `Bearer ${accessToken}`
    },
    body: 'not json'
  });
  assert.equal(wrongTypeRes.status, 415);

  const createRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      rezyserId: 1,
      tytulPl: 'Nowy Kadr JWT',
      tytulEn: 'New Frame JWT',
      rokProdukcji: 2025,
      gatunekId: 1,
      opis: 'Dodany z JWT'
    })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(createRes.headers.get('location'), `/api/filmy/${created.id}`);

  const updateRes = await fetch(`${BASE_URL}/api/filmy/${created.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      rezyserId: 2,
      tytulPl: 'Nowy Kadr JWT v2',
      tytulEn: 'New Frame JWT v2',
      rokProdukcji: 2026,
      gatunekId: 2,
      opis: 'Zaktualizowany z JWT'
    })
  });
  assert.equal(updateRes.status, 200);
  const updated = await updateRes.json();
  assert.equal(updated.tytulPl, 'Nowy Kadr JWT v2');
  assert.equal(updated.gatunek, 'Thriller');

  // Symulacja odebrania uprawnień w SQLite: dawny ważny JWT ma natychmiast dostać 403!
  const db = new DatabaseSync(TMP_DB);
  db.prepare('UPDATE uzytkownicy SET uprawnienia = 0 WHERE login = ?').run('admin');
  db.close();

  const revokedRes = await fetch(`${BASE_URL}/api/filmy`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      rezyserId: 1,
      tytulPl: 'Po odebraniu roli',
      tytulEn: 'After Revoke',
      rokProdukcji: 2025,
      gatunekId: 1
    })
  });
  assert.equal(revokedRes.status, 403);
});
