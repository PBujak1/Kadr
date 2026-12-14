import React, { useCallback, useEffect, useState } from 'react';
import { callApi } from '../api';

export default function PanelView({
  accessToken,
  currentUser,
  genres,
  directors,
  editingMovie,
  onStartEditMovie,
  onCancelEditMovie,
  onMovieSaved,
  showBanner,
  refreshKey
}) {
  const [movies, setMovies] = useState([]);
  const [users, setUsers] = useState([]);

  const [tytulPl, setTytulPl] = useState('');
  const [tytulEn, setTytulEn] = useState('');
  const [rokProdukcji, setRokProdukcji] = useState('2025');
  const [gatunekId, setGatunekId] = useState('');
  const [rezyserId, setRezyserId] = useState('');
  const [opis, setOpis] = useState('');
  const [movieStatus, setMovieStatus] = useState({ text: '', mode: '' });
  const [adminStatus, setAdminStatus] = useState({ text: '', mode: '' });

  const isAdmin = Boolean(currentUser && accessToken && currentUser.uprawnienia >= 2);

  useEffect(() => {
    if (editingMovie) {
      setTytulPl(editingMovie.tytulPl || '');
      setTytulEn(editingMovie.tytulEn || '');
      setRokProdukcji(String(editingMovie.rokProdukcji || 2025));
      setGatunekId(String(editingMovie.gatunekId || (genres[0]?.id ?? '')));
      setRezyserId(String(editingMovie.rezyserId || (directors[0]?.id ?? '')));
      setOpis(editingMovie.opis || '');
      setMovieStatus({ text: `Wybrano film #${editingMovie.id} do edycji.`, mode: '' });
    } else {
      setTytulPl('');
      setTytulEn('');
      setRokProdukcji('2025');
      setGatunekId(genres[0] ? String(genres[0].id) : '');
      setRezyserId(directors[0] ? String(directors[0].id) : '');
      setOpis('');
    }
  }, [editingMovie, genres, directors]);

  const loadAdminUsers = useCallback(async () => {
    if (!isAdmin) {
      setUsers([]);
      return;
    }
    try {
      const data = await callApi('/api/uzytkownicy', { token: accessToken });
      setUsers(data);
    } catch (err) {
      setAdminStatus({ text: err.message, mode: 'err' });
    }
  }, [isAdmin, accessToken]);

  useEffect(() => {
    let active = true;
    async function loadMovies() {
      try {
        const data = await callApi('/api/filmy');
        if (active) setMovies(data);
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    loadMovies();
    loadAdminUsers();
    return () => { active = false; };
  }, [refreshKey, loadAdminUsers, showBanner]);

  async function handleMovieSubmit(e) {
    e.preventDefault();
    const payload = {
      rezyserId: Number(rezyserId),
      tytulPl,
      tytulEn,
      rokProdukcji: Number(rokProdukcji),
      gatunekId: Number(gatunekId),
      opis
    };
    const isEdit = editingMovie !== null;
    const url = isEdit ? `/api/filmy/${editingMovie.id}` : '/api/filmy';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const saved = await callApi(url, {
        method,
        token: accessToken,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setMovieStatus({
        text: `${method}: zapisano film nr ${saved.id} (${saved.tytulPl})`,
        mode: 'ok'
      });
      onCancelEditMovie();
      onMovieSaved();
    } catch (err) {
      setMovieStatus({ text: err.message, mode: 'err' });
    }
  }

  function handleCancelEdit() {
    onCancelEditMovie();
    setMovieStatus({ text: 'Anulowano edycję.', mode: '' });
  }

  async function handleToggleUserBlock(userId, blocked) {
    try {
      await callApi(`/api/uzytkownicy/${userId}/blokada`, {
        method: 'PUT',
        token: accessToken,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zablokowany: blocked })
      });
      setAdminStatus({
        text: blocked ? 'Zablokowano użytkownika.' : 'Odblokowano użytkownika.',
        mode: 'ok'
      });
      await loadAdminUsers();
    } catch (err) {
      setAdminStatus({ text: err.message, mode: 'err' });
    }
  }

  return (
    <section className="view">
      <div className="section section-top">
        <div className="eyebrow">ZARZĄDZANIE KATALOGIEM</div>
        <h2 className="section-title">Dodawanie i edycja filmów</h2>

        <div className="two-col">
          <form className="form-box" onSubmit={handleMovieSubmit}>
            <h3>
              {editingMovie
                ? `Edycja filmu #${editingMovie.id}`
                : 'Dodaj nowy film'}
            </h3>

            <div>
              <label htmlFor="movieTitlePl">Tytuł polski</label>
              <input
                id="movieTitlePl"
                name="tytulPl"
                type="text"
                required
                placeholder="np. Ostatni Kadr"
                value={tytulPl}
                onChange={(e) => setTytulPl(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="movieTitleEn">Tytuł angielski</label>
              <input
                id="movieTitleEn"
                name="tytulEn"
                type="text"
                required
                placeholder="np. The Last Frame"
                value={tytulEn}
                onChange={(e) => setTytulEn(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div>
                <label htmlFor="movieYear">Rok produkcji</label>
                <input
                  id="movieYear"
                  name="rokProdukcji"
                  type="number"
                  min="1888"
                  max="2027"
                  required
                  value={rokProdukcji}
                  onChange={(e) => setRokProdukcji(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="movieGenre">Gatunek</label>
                <select
                  id="movieGenre"
                  name="gatunekId"
                  required
                  value={gatunekId}
                  onChange={(e) => setGatunekId(e.target.value)}
                >
                  {genres.map((g) => (
                    <option key={g.id} value={String(g.id)}>
                      {g.nazwa}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="movieDirector">Reżyser</label>
              <select
                id="movieDirector"
                name="rezyserId"
                required
                value={rezyserId}
                onChange={(e) => setRezyserId(e.target.value)}
              >
                {directors.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.pelneImie}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="movieOpis">Opis (opcjonalnie)</label>
              <textarea
                id="movieOpis"
                name="opis"
                rows="3"
                placeholder="Krótki opis fabuły..."
                value={opis}
                onChange={(e) => setOpis(e.target.value)}
              />
            </div>

            <div className="btn-row">
              <button type="submit" className="btn">
                {editingMovie ? 'Zapisz zmiany' : 'Zapisz film'}
              </button>
              {editingMovie && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleCancelEdit}
                >
                  Anuluj edycję
                </button>
              )}
            </div>

            <p className={`status-line${movieStatus.mode ? ` ${movieStatus.mode}` : ''}`}>
              {movieStatus.text}
            </p>
          </form>

          <div className="side-stack">
            <div className="form-box">
              <h3>Lista filmów do edycji</h3>
              <div className="compact-list">
                {movies.map((m) => (
                  <div key={m.id} className="compact-item">
                    <span>
                      #{m.id} {m.tytulPl} ({m.rokProdukcji}, {m.gatunek})
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onStartEditMovie(m)}
                    >
                      Edytuj
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {isAdmin && (
              <div className="form-box">
                <h3>Moderacja użytkowników (Administrator)</h3>
                <div className="compact-list">
                  {users.map((u) => (
                    <div key={u.id} className="compact-item">
                      <span>
                        #{u.id} {u.login} (rola {u.uprawnienia}) —{' '}
                        {u.zablokowany ? 'ZABLOKOWANY' : 'aktywny'}
                      </span>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          className={
                            u.zablokowany
                              ? 'btn btn-outline btn-sm'
                              : 'btn btn-danger btn-sm'
                          }
                          onClick={() => handleToggleUserBlock(u.id, !u.zablokowany)}
                        >
                          {u.zablokowany ? 'Odblokuj' : 'Zablokuj'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className={`status-line${adminStatus.mode ? ` ${adminStatus.mode}` : ''}`}>
                  {adminStatus.text}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
