// Repozytorium opinii/recenzji oraz zapisanych ulubionych filmów, bez kodu HTTP.
const { db } = require('./database');

const SELECT_REVIEWS = `
  SELECT o.id,
         o.film_id AS filmId,
         f.tytul_pl AS tytulFilmu,
         o.uzytkownik_id AS uzytkownikId,
         u.login AS autor,
         o.ocena,
         o.tresc,
         o.data_dodania AS dataDodania
  FROM opinie o
  JOIN filmy f ON f.id = o.film_id
  JOIN uzytkownicy u ON u.id = o.uzytkownik_id
`;

function findAllReviews({ filmId = null } = {}) {
  if (Number.isInteger(filmId) && filmId > 0) {
    return db.prepare(
      `${SELECT_REVIEWS} WHERE o.film_id = ? ORDER BY o.id DESC`
    ).all(filmId);
  }
  return db.prepare(`${SELECT_REVIEWS} ORDER BY o.id DESC`).all();
}

function findReviewById(id) {
  return db.prepare(`${SELECT_REVIEWS} WHERE o.id = ?`).get(id);
}

function findTopReviewers() {
  return db.prepare(`
    SELECT u.id,
           u.login AS autor,
           COUNT(o.id) AS liczbaOpinii,
           ROUND(AVG(o.ocena), 1) AS sredniaOcena
    FROM uzytkownicy u
    JOIN opinie o ON o.uzytkownik_id = u.id
    GROUP BY u.id
    ORDER BY liczbaOpinii DESC, sredniaOcena DESC, u.id ASC
  `).all();
}

function createReview({ filmId, uzytkownikId, ocena, tresc }) {
  const result = db.prepare(`
    INSERT INTO opinie (film_id, uzytkownik_id, ocena, tresc)
    VALUES (?, ?, ?, ?)
  `).run(filmId, uzytkownikId, ocena, tresc);
  return Number(result.lastInsertRowid);
}

function deleteReview(id) {
  const result = db.prepare('DELETE FROM opinie WHERE id = ?').run(id);
  return result.changes > 0;
}

function findFavoritesByUser(userId) {
  return db.prepare(`
    SELECT f.id,
           f.tytul_pl AS tytulPl,
           f.tytul_en AS tytulEn,
           f.rok_produkcji AS rokProdukcji,
           g.nazwa AS gatunek,
           r.imie || ' ' || r.nazwisko AS rezyser,
           ul.data_dodania AS dataDodania
    FROM ulubione ul
    JOIN filmy f ON f.id = ul.film_id
    JOIN gatunki g ON g.id = f.gatunek_id
    JOIN rezyserzy r ON r.id = f.rezyser_id
    WHERE ul.uzytkownik_id = ?
    ORDER BY ul.data_dodania DESC, f.id ASC
  `).all(userId);
}

function addFavorite(userId, filmId) {
  const result = db.prepare(`
    INSERT OR IGNORE INTO ulubione (uzytkownik_id, film_id)
    VALUES (?, ?)
  `).run(userId, filmId);
  return result.changes > 0;
}

function removeFavorite(userId, filmId) {
  const result = db.prepare(`
    DELETE FROM ulubione
    WHERE uzytkownik_id = ? AND film_id = ?
  `).run(userId, filmId);
  return result.changes > 0;
}

module.exports = {
  findAllReviews,
  findReviewById,
  findTopReviewers,
  createReview,
  deleteReview,
  findFavoritesByUser,
  addFavorite,
  removeFavorite
};
