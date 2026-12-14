const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const explicit = process.env.KADR_DB?.trim();
const DB_FILE = explicit
  ? path.resolve(explicit)
  : path.join(__dirname, '..', 'data', 'kadr', 'kadr.db');

// Błędna ścieżka do współdzielonej bazy nie może utworzyć pustej kopii.
if (explicit && !fs.existsSync(DB_FILE)) {
  throw new Error(`Nie istnieje wskazana wspólna baza: ${DB_FILE}`);
}

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

const db = new DatabaseSync(DB_FILE, { timeout: 5000 });
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000');

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS uzytkownicy (
      id INTEGER PRIMARY KEY,
      login TEXT NOT NULL UNIQUE COLLATE NOCASE,
      haslo TEXT NOT NULL,
      uprawnienia INTEGER NOT NULL DEFAULT 0
        CHECK (uprawnienia IN (0, 1, 2)),
      zablokowany INTEGER NOT NULL DEFAULT 0
        CHECK (zablokowany IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS rezyserzy (
      id INTEGER PRIMARY KEY,
      imie TEXT NOT NULL,
      nazwisko TEXT NOT NULL,
      UNIQUE (imie, nazwisko)
    );

    CREATE TABLE IF NOT EXISTS gatunki (
      id INTEGER PRIMARY KEY,
      nazwa TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS filmy (
      id INTEGER PRIMARY KEY,
      rezyser_id INTEGER NOT NULL,
      tytul_pl TEXT NOT NULL,
      tytul_en TEXT NOT NULL,
      rok_produkcji INTEGER NOT NULL CHECK (rok_produkcji >= 1888),
      gatunek_id INTEGER NOT NULL,
      opis TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (rezyser_id) REFERENCES rezyserzy(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (gatunek_id) REFERENCES gatunki(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS opinie (
      id INTEGER PRIMARY KEY,
      film_id INTEGER NOT NULL,
      uzytkownik_id INTEGER NOT NULL,
      ocena INTEGER NOT NULL CHECK (ocena >= 1 AND ocena <= 10),
      tresc TEXT NOT NULL,
      data_dodania TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (film_id) REFERENCES filmy(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
      FOREIGN KEY (uzytkownik_id) REFERENCES uzytkownicy(id)
        ON UPDATE CASCADE ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ulubione (
      uzytkownik_id INTEGER NOT NULL,
      film_id INTEGER NOT NULL,
      data_dodania TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (uzytkownik_id, film_id),
      FOREIGN KEY (uzytkownik_id) REFERENCES uzytkownicy(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
      FOREIGN KEY (film_id) REFERENCES filmy(id)
        ON UPDATE CASCADE ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_filmy_rezyser ON filmy(rezyser_id);
    CREATE INDEX IF NOT EXISTS idx_filmy_gatunek ON filmy(gatunek_id);
    CREATE INDEX IF NOT EXISTS idx_opinie_film ON opinie(film_id);
    CREATE INDEX IF NOT EXISTS idx_opinie_uzytkownik ON opinie(uzytkownik_id);
  `);
}

module.exports = { db, DB_FILE, initializeDatabase };
