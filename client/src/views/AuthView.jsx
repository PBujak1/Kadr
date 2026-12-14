import React, { useState } from 'react';
import { callApi } from '../api';
import MovieCard from '../components/MovieCard.jsx';

export default function AuthView({
  accessToken,
  currentUser,
  favorites,
  favoriteIds,
  onLoginSuccess,
  onCheckMe,
  onLogout,
  onToggleFavorite,
  onOpenMovie,
  showBanner
}) {
  const [login, setLogin] = useState('');
  const [haslo, setHaslo] = useState('');
  const [regLogin, setRegLogin] = useState('');
  const [regHaslo, setRegHaslo] = useState('');

  const [authError, setAuthError] = useState('');
  const [registerStatus, setRegisterStatus] = useState({ text: '', mode: '' });

  const isLoggedIn = Boolean(currentUser && accessToken);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setAuthError('');
    try {
      const auth = await callApi('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, haslo })
      });
      setHaslo('');
      await onLoginSuccess(auth);
    } catch (err) {
      setAuthError(err.message);
      showBanner(err.message, 'error');
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    try {
      const created = await callApi('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: regLogin, haslo: regHaslo })
      });
      setRegLogin('');
      setRegHaslo('');
      setRegisterStatus({
        text: `Utworzono konto ${created.login}. Możesz się teraz zalogować.`,
        mode: 'ok'
      });
    } catch (err) {
      setRegisterStatus({ text: err.message, mode: 'err' });
    }
  }

  let statusText = 'Niezalogowany (brak tokenu Bearer)';
  let statusMode = '';
  if (authError) {
    statusText = authError;
    statusMode = 'err';
  } else if (isLoggedIn) {
    statusText = `Zalogowano: ${currentUser.login} · uprawnienia: ${currentUser.uprawnienia} · token JWT (15 min)`;
    statusMode = 'ok';
  }

  return (
    <section className="view">
      <div className="section section-top">
        <h2 className="section-title">Konto i uwierzytelnianie</h2>

        <div className="auth-status-card">
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onCheckMe}
            >
              Sprawdź token
            </button>
            {isLoggedIn && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={onLogout}
              >
                Wyloguj lokalnie
              </button>
            )}
          </div>
        </div>

        <div className="two-col">
          <form className="form-box" onSubmit={handleLoginSubmit}>
            <h3>Logowanie</h3>
            <div>
              <label htmlFor="loginInput">Login</label>
              <input
                id="loginInput"
                name="login"
                type="text"
                required
                placeholder="np. user123"
                autoComplete="username"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="passwordInput">Hasło</label>
              <input
                id="passwordInput"
                name="haslo"
                type="password"
                required
                autoComplete="current-password"
                value={haslo}
                onChange={(e) => setHaslo(e.target.value)}
              />
            </div>
            <button type="submit" className="btn">Zaloguj</button>
          </form>

          <form className="form-box" onSubmit={handleRegisterSubmit}>
            <h3>Rejestracja</h3>
            <div>
              <label htmlFor="regLoginInput">Nowy login (3–50 znaków)</label>
              <input
                id="regLoginInput"
                name="login"
                type="text"
                required
                minLength={3}
                maxLength={50}
                autoComplete="username"
                value={regLogin}
                onChange={(e) => setRegLogin(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="regPasswordInput">Hasło (min. 6 znaków)</label>
              <input
                id="regPasswordInput"
                name="haslo"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={regHaslo}
                onChange={(e) => setRegHaslo(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-outline">
              Załóż konto (rola 0)
            </button>
            <p className={`status-line${registerStatus.mode ? ` ${registerStatus.mode}` : ''}`}>
              {registerStatus.text}
            </p>
          </form>
        </div>

        {isLoggedIn && (
          <div className="section">
            <div className="eyebrow">TWÓJ PROFIL</div>
            <h3 className="section-title">Zapisane ulubione filmy</h3>
            <div className="movie-grid">
              {favorites.length === 0 ? (
                <p className="muted-copy">
                  Nie masz jeszcze zapisanych ulubionych filmów.
                </p>
              ) : (
                favorites.map((movie, idx) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    index={idx}
                    showNumber={false}
                    isLiked={favoriteIds.has(movie.id)}
                    onToggleFavorite={onToggleFavorite}
                    onSelect={onOpenMovie}
                  />
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
