// Repozytorium użytkowników i inicjalizacja konta administratora.
const { db } = require('./database');
const { hashPassword } = require('./passwords');

function findUser(login) {
  return db.prepare(`
    SELECT id, login, haslo, uprawnienia, zablokowany
    FROM uzytkownicy
    WHERE login = ?
  `).get(login);
}

function findUserById(id) {
  return db.prepare(`
    SELECT id, login, uprawnienia, zablokowany
    FROM uzytkownicy
    WHERE id = ?
  `).get(id);
}

function findAllUsers() {
  return db.prepare(`
    SELECT id, login, uprawnienia, zablokowany
    FROM uzytkownicy
    ORDER BY id
  `).all();
}

async function createUser(login, password, uprawnienia = 0) {
  const hash = await hashPassword(password);
  const result = db.prepare(`
    INSERT INTO uzytkownicy (login, haslo, uprawnienia)
    VALUES (?, ?, ?)
  `).run(login, hash, uprawnienia);
  return Number(result.lastInsertRowid);
}

function setUserBlocked(id, blocked) {
  const result = db.prepare(`
    UPDATE uzytkownicy
    SET zablokowany = ?
    WHERE id = ?
  `).run(blocked ? 1 : 0, id);
  return result.changes > 0;
}

async function createInitialAdmin() {
  const login = (process.env.PROJ_ADMIN_LOGIN || process.env.LAB_ADMIN_LOGIN)?.trim();
  const password = process.env.PROJ_ADMIN_PASSWORD || process.env.LAB_ADMIN_PASSWORD;
  if (!login && !password) return;
  if (!login || !password) {
    throw new Error('Podaj jednocześnie PROJ_ADMIN_LOGIN i PROJ_ADMIN_PASSWORD');
  }
  const { n } = db.prepare(
    'SELECT COUNT(*) AS n FROM uzytkownicy WHERE uprawnienia = 2'
  ).get();
  if (n > 0) return; // Baza ma już administratora; nic nie nadpisujemy.
  const hash = await hashPassword(password);
  db.prepare(`
    INSERT INTO uzytkownicy (login, haslo, uprawnienia)
    VALUES (?, ?, 2)
  `).run(login, hash);
  console.log('Utworzono pierwszego administratora:', login);
}

module.exports = {
  findUser,
  findUserById,
  findAllUsers,
  createUser,
  setUserBlocked,
  createInitialAdmin
};
