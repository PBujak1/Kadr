// Uruchamiaj WYŁĄCZNIE, gdy chcesz dodać rekordy przykładowe do bazy Kadr.
const { db, DB_FILE, initializeDatabase } = require('./database');
const { hashPassword } = require('./passwords');

async function seed() {
  initializeDatabase();

  db.exec(`
    INSERT OR IGNORE INTO rezyserzy (imie, nazwisko) VALUES ('Marek', 'Kowalski');
    INSERT OR IGNORE INTO rezyserzy (imie, nazwisko) VALUES ('Anna', 'Nowak');
    INSERT OR IGNORE INTO rezyserzy (imie, nazwisko) VALUES ('Paweł', 'Zieliński');
    INSERT OR IGNORE INTO rezyserzy (imie, nazwisko) VALUES ('Katarzyna', 'Wiśniewska');
    INSERT OR IGNORE INTO rezyserzy (imie, nazwisko) VALUES ('Jan', 'Majewski');

    INSERT OR IGNORE INTO gatunki (nazwa) VALUES ('Dramat');
    INSERT OR IGNORE INTO gatunki (nazwa) VALUES ('Thriller');
    INSERT OR IGNORE INTO gatunki (nazwa) VALUES ('Kryminał');
    INSERT OR IGNORE INTO gatunki (nazwa) VALUES ('Obyczajowy');
    INSERT OR IGNORE INTO gatunki (nazwa) VALUES ('Sci-Fi');

    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    SELECT r.id, 'Ostatni Kadr', 'The Last Frame', 2024, g.id,
           'Kameralny dramat o operatorze filmowym szukającym jednego idealnego ujęcia.'
    FROM rezyserzy r, gatunki g
    WHERE r.imie = 'Marek' AND r.nazwisko = 'Kowalski'
      AND g.nazwa = 'Dramat'
      AND NOT EXISTS (
        SELECT 1 FROM filmy WHERE tytul_pl = 'Ostatni Kadr' AND rok_produkcji = 2024
      );

    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    SELECT r.id, 'Po Zmroku', 'After Dark', 2023, g.id,
           'Nocny thriller psychologiczny rozgrywający się w opustoszałym mieście.'
    FROM rezyserzy r, gatunki g
    WHERE r.imie = 'Anna' AND r.nazwisko = 'Nowak'
      AND g.nazwa = 'Thriller'
      AND NOT EXISTS (
        SELECT 1 FROM filmy WHERE tytul_pl = 'Po Zmroku' AND rok_produkcji = 2023
      );

    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    SELECT r.id, 'Ciche Miasto', 'Silent City', 2024, g.id,
           'Śledztwo detektywa w sprawie tajemniczego zaginięcia na wybrzeżu.'
    FROM rezyserzy r, gatunki g
    WHERE r.imie = 'Paweł' AND r.nazwisko = 'Zieliński'
      AND g.nazwa = 'Kryminał'
      AND NOT EXISTS (
        SELECT 1 FROM filmy WHERE tytul_pl = 'Ciche Miasto' AND rok_produkcji = 2024
      );

    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    SELECT r.id, 'Blisko', 'Close', 2022, g.id,
           'Poruszająca opowieść o relacjach rodzinnych i trudnych powrotach.'
    FROM rezyserzy r, gatunki g
    WHERE r.imie = 'Katarzyna' AND r.nazwisko = 'Wiśniewska'
      AND g.nazwa = 'Obyczajowy'
      AND NOT EXISTS (
        SELECT 1 FROM filmy WHERE tytul_pl = 'Blisko' AND rok_produkcji = 2022
      );

    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    SELECT r.id, 'Pomiędzy', 'In Between', 2023, g.id,
           'Historia dwójki nieznajomych spotykających się podczas nocnej podróży.'
    FROM rezyserzy r, gatunki g
    WHERE r.imie = 'Jan' AND r.nazwisko = 'Majewski'
      AND g.nazwa = 'Dramat'
      AND NOT EXISTS (
        SELECT 1 FROM filmy WHERE tytul_pl = 'Pomiędzy' AND rok_produkcji = 2023
      );
  `);

  const demoUsers = [
    { login: 'marta', password: 'user1234', uprawnienia: 0 },
    { login: 'tomasz', password: 'user1234', uprawnienia: 0 },
    { login: 'redaktor', password: 'redaktor123', uprawnienia: 1 },
    { login: 'admin', password: process.env.PROJ_ADMIN_PASSWORD || 'admin123', uprawnienia: 2 }
  ];

  for (const u of demoUsers) {
    const existing = db.prepare('SELECT id FROM uzytkownicy WHERE login = ?').get(u.login);
    if (!existing) {
      const hash = await hashPassword(u.password);
      db.prepare(
        'INSERT INTO uzytkownicy (login, haslo, uprawnienia) VALUES (?, ?, ?)'
      ).run(u.login, hash, u.uprawnienia);
    }
  }

  db.exec(`
    INSERT INTO opinie (film_id, uzytkownik_id, ocena, tresc)
    SELECT f.id, u.id, 9,
           'Piękny, spokojny film, który zostaje w głowie na długo. Zdjęcia są naprawdę wyjątkowe.'
    FROM filmy f, uzytkownicy u
    WHERE f.tytul_pl = 'Ostatni Kadr' AND u.login = 'marta'
      AND NOT EXISTS (
        SELECT 1 FROM opinie WHERE film_id = f.id AND uzytkownik_id = u.id
      );

    INSERT INTO opinie (film_id, uzytkownik_id, ocena, tresc)
    SELECT f.id, u.id, 8,
           'Świetnie budowane napięcie i bardzo dobry finał. Warto obejrzeć bez czytania opisu.'
    FROM filmy f, uzytkownicy u
    WHERE f.tytul_pl = 'Po Zmroku' AND u.login = 'tomasz'
      AND NOT EXISTS (
        SELECT 1 FROM opinie WHERE film_id = f.id AND uzytkownik_id = u.id
      );

    INSERT INTO opinie (film_id, uzytkownik_id, ocena, tresc)
    SELECT f.id, u.id, 8,
           'Klimatyczny kryminał z mocną rolą główną i świetną muzyką.'
    FROM filmy f, uzytkownicy u
    WHERE f.tytul_pl = 'Ciche Miasto' AND u.login = 'marta'
      AND NOT EXISTS (
        SELECT 1 FROM opinie WHERE film_id = f.id AND uzytkownik_id = u.id
      );

    INSERT OR IGNORE INTO ulubione (uzytkownik_id, film_id)
    SELECT u.id, f.id
    FROM uzytkownicy u, filmy f
    WHERE u.login = 'marta' AND f.tytul_pl = 'Ostatni Kadr';
  `);

  console.log('Dane przykładowe Kadr gotowe:', DB_FILE);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
