// Repozytorium odczytu i zapisu filmów, reżyserów i gatunków, bez kodu HTTP.
const { db } = require('./database');

const SELECT_MOVIES = `
  SELECT f.id,
         f.rezyser_id AS rezyserId,
         f.tytul_pl AS tytulPl,
         f.tytul_en AS tytulEn,
         f.rok_produkcji AS rokProdukcji,
         f.gatunek_id AS gatunekId,
         f.opis,
         r.imie || ' ' || r.nazwisko AS rezyser,
         g.nazwa AS gatunek,
         ROUND(AVG(o.ocena), 1) AS sredniaOcena,
         COUNT(o.id) AS liczbaOcen
  FROM filmy f
  JOIN rezyserzy r ON r.id = f.rezyser_id
  JOIN gatunki g ON g.id = f.gatunek_id
  LEFT JOIN opinie o ON o.film_id = f.id
`;

const SORT_OPTIONS = {
  id: 'f.id ASC',
  ocena: 'COALESCE(AVG(o.ocena), 0) DESC, COUNT(o.id) DESC, f.id ASC',
  rok_desc: 'f.rok_produkcji DESC, f.id ASC',
  rok_asc: 'f.rok_produkcji ASC, f.id ASC',
  tytul: 'f.tytul_pl COLLATE NOCASE ASC, f.id ASC'
};

function findAll({ szukaj, gatunekId, sort } = {}) {
  const conditions = [];
  const params = [];

  if (typeof szukaj === 'string' && szukaj.trim()) {
    const pattern = `%${szukaj.trim()}%`;
    conditions.push(`(
      f.tytul_pl LIKE ? COLLATE NOCASE
      OR f.tytul_en LIKE ? COLLATE NOCASE
      OR g.nazwa LIKE ? COLLATE NOCASE
      OR (r.imie || ' ' || r.nazwisko) LIKE ? COLLATE NOCASE
    )`);
    params.push(pattern, pattern, pattern, pattern);
  }

  if (Number.isInteger(gatunekId) && gatunekId > 0) {
    conditions.push('f.gatunek_id = ?');
    params.push(gatunekId);
  }

  const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = SORT_OPTIONS[sort] || SORT_OPTIONS.id;

  return db.prepare(
    `${SELECT_MOVIES}${whereClause} GROUP BY f.id ORDER BY ${orderBy}`
  ).all(...params);
}

function findById(id) {
  return db.prepare(
    `${SELECT_MOVIES} WHERE f.id = ? GROUP BY f.id`
  ).get(id);
}

function findRanking({ limit = 100, gatunekId = null } = {}) {
  const params = [];
  let whereClause = '';
  if (Number.isInteger(gatunekId) && gatunekId > 0) {
    whereClause = ' WHERE f.gatunek_id = ?';
    params.push(gatunekId);
  }
  params.push(limit);

  return db.prepare(`
    ${SELECT_MOVIES}
    ${whereClause}
    GROUP BY f.id
    ORDER BY COALESCE(AVG(o.ocena), 0) DESC, COUNT(o.id) DESC, f.id ASC
    LIMIT ?
  `).all(...params);
}

function createMovie(movie) {
  const result = db.prepare(`
    INSERT INTO filmy (rezyser_id, tytul_pl, tytul_en, rok_produkcji, gatunek_id, opis)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    movie.rezyserId,
    movie.tytulPl,
    movie.tytulEn,
    movie.rokProdukcji,
    movie.gatunekId,
    movie.opis ?? ''
  );
  return Number(result.lastInsertRowid);
}

function updateMovie(id, movie) {
  const result = db.prepare(`
    UPDATE filmy
    SET rezyser_id = ?, tytul_pl = ?, tytul_en = ?,
        rok_produkcji = ?, gatunek_id = ?, opis = ?
    WHERE id = ?
  `).run(
    movie.rezyserId,
    movie.tytulPl,
    movie.tytulEn,
    movie.rokProdukcji,
    movie.gatunekId,
    movie.opis ?? '',
    id
  );
  return result.changes > 0;
}

function findAllGenres() {
  return db.prepare('SELECT id, nazwa FROM gatunki ORDER BY id').all();
}

function findAllDirectors() {
  return db.prepare(
    "SELECT id, imie, nazwisko, imie || ' ' || nazwisko AS pelneImie FROM rezyserzy ORDER BY id"
  ).all();
}

module.exports = {
  findAll,
  findById,
  findRanking,
  createMovie,
  updateMovie,
  findAllGenres,
  findAllDirectors
};
