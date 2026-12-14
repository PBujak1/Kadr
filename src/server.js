const path = require('node:path');
const express = require('express');
const { initializeDatabase, DB_FILE } = require('./database');
const {
  createInitialAdmin,
  findUser,
  findUserById,
  findAllUsers,
  createUser,
  setUserBlocked
} = require('./users');
const { verifyPassword } = require('./passwords');
const {
  issueAccessToken,
  verifyAccessToken,
  LIFETIME_SECONDS
} = require('./jwt-service');
const movies = require('./movies');
const reviews = require('./reviews');

const REQUIRED_MOVIE_FIELDS = [
  'rezyserId',
  'tytulPl',
  'tytulEn',
  'rokProdukcji',
  'gatunekId'
];
const OPTIONAL_MOVIE_FIELDS = ['opis'];
const REVIEW_FIELDS = ['filmId', 'ocena', 'tresc'];
const PORT = Number(process.env.PORT || 3000);

function positiveId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value)) {
    return null;
  }
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

function validMovieInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Treść musi być obiektem JSON' };
  }
  const keys = Object.keys(body);
  const allowed = new Set([...REQUIRED_MOVIE_FIELDS, ...OPTIONAL_MOVIE_FIELDS]);
  if (
    !REQUIRED_MOVIE_FIELDS.every((name) => Object.hasOwn(body, name)) ||
    !keys.every((name) => allowed.has(name))
  ) {
    return {
      error: 'Wymagane pola: ' + REQUIRED_MOVIE_FIELDS.join(', ') + ' (opcjonalnie: opis)'
    };
  }
  for (const name of ['rezyserId', 'gatunekId', 'rokProdukcji']) {
    if (!Number.isInteger(body[name])) {
      return { error: `Pole ${name} musi być liczbą całkowitą` };
    }
  }
  if (body.rezyserId <= 0 || body.gatunekId <= 0) {
    return { error: 'Identyfikatory reżysera i gatunku muszą być dodatnie' };
  }
  const maxYear = new Date().getFullYear() + 1;
  if (body.rokProdukcji < 1888 || body.rokProdukcji > maxYear) {
    return { error: 'Niepoprawny rok produkcji' };
  }
  for (const key of ['tytulPl', 'tytulEn']) {
    if (
      typeof body[key] !== 'string' ||
      body[key].trim().length < 1 ||
      body[key].trim().length > 200
    ) {
      return { error: `Pole ${key} musi mieć 1-200 znaków` };
    }
  }
  let opis = '';
  if (Object.hasOwn(body, 'opis')) {
    if (typeof body.opis !== 'string' || body.opis.trim().length > 1000) {
      return { error: 'Pole opis musi być tekstem do 1000 znaków' };
    }
    opis = body.opis.trim();
  }
  return {
    value: {
      rezyserId: body.rezyserId,
      tytulPl: body.tytulPl.trim(),
      tytulEn: body.tytulEn.trim(),
      rokProdukcji: body.rokProdukcji,
      gatunekId: body.gatunekId,
      opis
    }
  };
}

function validReviewInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Treść musi być obiektem JSON' };
  }
  const keys = Object.keys(body);
  if (
    keys.length !== REVIEW_FIELDS.length ||
    !REVIEW_FIELDS.every((name) => Object.hasOwn(body, name))
  ) {
    return { error: 'Wymagane pola: ' + REVIEW_FIELDS.join(', ') };
  }
  if (!Number.isInteger(body.filmId) || body.filmId <= 0) {
    return { error: 'Pole filmId musi być dodatnią liczbą całkowitą' };
  }
  if (!Number.isInteger(body.ocena) || body.ocena < 1 || body.ocena > 10) {
    return { error: 'Pole ocena musi być liczbą całkowitą od 1 do 10' };
  }
  if (
    typeof body.tresc !== 'string' ||
    body.tresc.trim().length < 1 ||
    body.tresc.trim().length > 1000
  ) {
    return { error: 'Pole tresc musi mieć 1-1000 znaków' };
  }
  return {
    value: {
      filmId: body.filmId,
      ocena: body.ocena,
      tresc: body.tresc.trim()
    }
  };
}

// Middleware JWT: weryfikuje podpis, iss, aud, exp i odczytuje AKTUALNĄ rolę z SQLite.
function requireJwt(req, res, next) {
  const value = req.get('Authorization') || '';
  if (!/^Bearer [^\s]+$/.test(value)) {
    return res.status(401).json({ blad: 'Brak tokenu Bearer' });
  }
  let id;
  try {
    ({ id } = verifyAccessToken(value.slice(7)));
  } catch (_err) {
    return res.status(401).json({ blad: 'Token jest niepoprawny lub wygasł' });
  }
  const user = findUserById(id);
  if (!user) {
    return res.status(401).json({ blad: 'Nieaktywny użytkownik' });
  }
  if (user.zablokowany) {
    return res.status(403).json({ blad: 'Konto zostało zablokowane' });
  }
  req.authUser = {
    id: user.id,
    login: user.login,
    uprawnienia: user.uprawnienia
  };
  next();
}

function requireEditor(req, res, next) {
  if (req.authUser.uprawnienia < 1) {
    return res.status(403).json({ blad: 'Wymagany poziom redaktora' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (req.authUser.uprawnienia < 2) {
    return res.status(403).json({ blad: 'Wymagane uprawnienia administratora' });
  }
  next();
}

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({ blad: 'Użyj Content-Type: application/json' });
  }
  next();
}

async function main() {
  initializeDatabase();
  await createInitialAdmin();

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '32kb', strict: true }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api', (_req, res) => res.json({
    aplikacja: 'Kadr — Node.js + Express.js (JWT)',
    sciezka: '/api/filmy'
  }));

  // --- Uwierzytelnianie JWT ---
  app.post('/api/auth/register', requireJson, async (req, res, next) => {
    try {
      const login = req.body?.login;
      const password = req.body?.haslo;
      if (typeof login !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ blad: 'Podaj login i hasło' });
      }
      const trimmedLogin = login.trim();
      if (trimmedLogin.length < 3 || trimmedLogin.length > 50) {
        return res.status(400).json({ blad: 'Login musi mieć 3-50 znaków' });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({ blad: 'Hasło musi mieć 6-128 znaków' });
      }
      if (findUser(trimmedLogin)) {
        return res.status(409).json({ blad: 'Użytkownik o podanym loginie już istnieje' });
      }
      const id = await createUser(trimmedLogin, password, 0);
      return res.status(201).json({
        komunikat: 'Zarejestrowano',
        id,
        login: trimmedLogin,
        uprawnienia: 0
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', requireJson, async (req, res, next) => {
    try {
      const login = req.body?.login;
      const password = req.body?.haslo;
      if (
        typeof login !== 'string' ||
        login.trim().length < 1 ||
        login.trim().length > 64 ||
        typeof password !== 'string' ||
        password.length > 1024
      ) {
        return res.status(400).json({ blad: 'Podaj poprawny login i hasło' });
      }
      const user = findUser(login.trim());
      if (!user || !(await verifyPassword(password, user.haslo))) {
        return res.status(401).json({ blad: 'Niepoprawny login lub hasło' });
      }
      if (user.zablokowany) {
        return res.status(403).json({ blad: 'Konto zostało zablokowane' });
      }
      res.set('Cache-Control', 'no-store');
      return res.json({
        accessToken: issueAccessToken(user),
        tokenType: 'Bearer',
        expiresIn: LIFETIME_SECONDS,
        user: {
          id: user.id,
          login: user.login,
          uprawnienia: user.uprawnienia
        }
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', requireJwt, (req, res) => {
    res.set('Cache-Control', 'no-store');
    return res.json(req.authUser);
  });

  // --- Filmy (główny zasób REST API: publiczny GET, chronione POST/PUT) ---
  app.get('/api/filmy', (req, res) => {
    const szukaj = typeof req.query.szukaj === 'string' ? req.query.szukaj : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : undefined;
    let gatunekId = null;
    if (req.query.gatunekId !== undefined) {
      gatunekId = positiveId(String(req.query.gatunekId));
      if (gatunekId === null) {
        return res.status(400).json({ blad: 'Niepoprawne gatunekId' });
      }
    }
    return res.json(movies.findAll({ szukaj, gatunekId, sort }));
  });

  app.get('/api/filmy/:id', (req, res) => {
    const id = positiveId(req.params.id);
    if (id === null) return res.status(400).json({ blad: 'Niepoprawne ID' });
    const movie = movies.findById(id);
    return movie
      ? res.json(movie)
      : res.status(404).json({ blad: 'Nie znaleziono filmu' });
  });

  app.post('/api/filmy', requireJwt, requireEditor, requireJson, (req, res) => {
    const input = validMovieInput(req.body);
    if (input.error) return res.status(400).json({ blad: input.error });
    const id = movies.createMovie(input.value);
    return res
      .status(201)
      .location(`/api/filmy/${id}`)
      .json(movies.findById(id));
  });

  app.put('/api/filmy/:id', requireJwt, requireEditor, requireJson, (req, res) => {
    const id = positiveId(req.params.id);
    if (id === null) return res.status(400).json({ blad: 'Niepoprawne ID' });
    const input = validMovieInput(req.body);
    if (input.error) return res.status(400).json({ blad: input.error });
    if (!movies.updateMovie(id, input.value)) {
      return res.status(404).json({ blad: 'Nie znaleziono filmu' });
    }
    return res.json(movies.findById(id));
  });

  app.post('/api/filmy/:id', requireJwt, requireEditor, (_req, res) =>
    res.status(400).json({ blad: 'POST wykonujemy bez ID' })
  );

  app.put('/api/filmy', requireJwt, requireEditor, (_req, res) =>
    res.status(400).json({ blad: 'PUT wymaga ID' })
  );

  // --- Słowniki i ranking ---
  app.get('/api/gatunki', (_req, res) => res.json(movies.findAllGenres()));
  app.get('/api/rezyserzy', (_req, res) => res.json(movies.findAllDirectors()));

  app.get('/api/ranking', (req, res) => {
    let limit = 100;
    if (req.query.limit !== undefined) {
      const parsed = positiveId(String(req.query.limit));
      if (parsed === null || parsed > 100) {
        return res.status(400).json({ blad: 'Parametr limit musi być z zakresu 1-100' });
      }
      limit = parsed;
    }
    let gatunekId = null;
    if (req.query.gatunekId !== undefined) {
      gatunekId = positiveId(String(req.query.gatunekId));
      if (gatunekId === null) {
        return res.status(400).json({ blad: 'Niepoprawne gatunekId' });
      }
    }
    return res.json(movies.findRanking({ limit, gatunekId }));
  });

  // --- Opinie / Recenzje ---
  app.get('/api/opinie', (req, res) => {
    let filmId = null;
    if (req.query.filmId !== undefined) {
      filmId = positiveId(String(req.query.filmId));
      if (filmId === null) {
        return res.status(400).json({ blad: 'Niepoprawne filmId' });
      }
    }
    return res.json(reviews.findAllReviews({ filmId }));
  });

  app.get('/api/opinie/recenzenci', (_req, res) => {
    return res.json(reviews.findTopReviewers());
  });

  app.post('/api/opinie', requireJwt, requireJson, (req, res) => {
    const input = validReviewInput(req.body);
    if (input.error) return res.status(400).json({ blad: input.error });
    const id = reviews.createReview({
      filmId: input.value.filmId,
      uzytkownikId: req.authUser.id,
      ocena: input.value.ocena,
      tresc: input.value.tresc
    });
    return res
      .status(201)
      .location(`/api/opinie/${id}`)
      .json(reviews.findReviewById(id));
  });

  app.delete('/api/opinie/:id', requireJwt, requireAdmin, (req, res) => {
    const id = positiveId(req.params.id);
    if (id === null) return res.status(400).json({ blad: 'Niepoprawne ID' });
    if (!reviews.deleteReview(id)) {
      return res.status(404).json({ blad: 'Nie znaleziono opinii' });
    }
    return res.json({ komunikat: 'Usunięto opinię' });
  });

  // --- Ulubione (zalogowany użytkownik) ---
  app.get('/api/ulubione', requireJwt, (req, res) => {
    return res.json(reviews.findFavoritesByUser(req.authUser.id));
  });

  app.post('/api/ulubione/:filmId', requireJwt, (req, res) => {
    const filmId = positiveId(req.params.filmId);
    if (filmId === null) return res.status(400).json({ blad: 'Niepoprawne ID filmu' });
    if (!movies.findById(filmId)) {
      return res.status(404).json({ blad: 'Nie znaleziono filmu' });
    }
    reviews.addFavorite(req.authUser.id, filmId);
    return res.status(201).json({ komunikat: 'Dodano film do ulubionych', filmId });
  });

  app.delete('/api/ulubione/:filmId', requireJwt, (req, res) => {
    const filmId = positiveId(req.params.filmId);
    if (filmId === null) return res.status(400).json({ blad: 'Niepoprawne ID filmu' });
    reviews.removeFavorite(req.authUser.id, filmId);
    return res.json({ komunikat: 'Usunięto film z ulubionych', filmId });
  });

  // --- Moderacja użytkowników (administrator) ---
  app.get('/api/uzytkownicy', requireJwt, requireAdmin, (_req, res) => {
    return res.json(findAllUsers());
  });

  app.put('/api/uzytkownicy/:id/blokada', requireJwt, requireAdmin, requireJson, (req, res) => {
    const id = positiveId(req.params.id);
    if (id === null) return res.status(400).json({ blad: 'Niepoprawne ID' });
    if (id === req.authUser.id) {
      return res.status(400).json({ blad: 'Nie można zablokować własnego konta' });
    }
    if (typeof req.body?.zablokowany !== 'boolean') {
      return res.status(400).json({ blad: 'Pole zablokowany musi być wartością logiczną (true/false)' });
    }
    if (!setUserBlocked(id, req.body.zablokowany)) {
      return res.status(404).json({ blad: 'Nie znaleziono użytkownika' });
    }
    return res.json(findUserById(id));
  });

  // --- Obsługa błędów ---
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ blad: 'Żądanie za duże' });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ blad: 'Niepoprawny JSON' });
    }
    if (err.errcode === 19 || /FOREIGN KEY constraint failed/i.test(err.message)) {
      return res.status(400).json({ blad: 'Sprawdź rezyserId, gatunekId lub filmId' });
    }
    console.error('Błąd serwera:', err);
    return res.status(500).json({ blad: 'Błąd serwera' });
  });

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Frontend: http://localhost:${PORT}/`);
    console.log(`Express API: http://localhost:${PORT}/api/filmy`);
    console.log('SQLite:', DB_FILE);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
