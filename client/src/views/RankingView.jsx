import React, { useEffect, useState } from 'react';
import { callApi } from '../api';
import RankingRow from '../components/RankingRow.jsx';

export default function RankingView({
  genres,
  onOpenMovie,
  showBanner,
  refreshKey
}) {
  const [limit, setLimit] = useState(10);
  const [genreId, setGenreId] = useState('');
  const [items, setItems] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const params = new URLSearchParams({ limit: String(limit) });
        if (genreId) params.set('gatunekId', genreId);
        const data = await callApi(`/api/ranking?${params.toString()}`);
        if (active) setItems(data);
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    load();
    return () => { active = false; };
  }, [limit, genreId, refreshKey, showBanner]);

  return (
    <section className="view">
      <div className="section section-top">
        <div className="section-head">
          <div>
            <div className="eyebrow">NAJLEPIEJ OCENIANE</div>
            <h2 className="section-title">Ranking widzów</h2>
          </div>
          <div className="tabs-inline">
            <button
              type="button"
              className={`tab-pill${limit === 10 ? ' active' : ''}`}
              onClick={() => setLimit(10)}
            >
              Top 10
            </button>
            <button
              type="button"
              className={`tab-pill${limit === 100 ? ' active' : ''}`}
              onClick={() => setLimit(100)}
            >
              Top 100
            </button>
            <select
              className="field-input compact"
              aria-label="Kategoria rankingu"
              value={genreId}
              onChange={(e) => setGenreId(e.target.value)}
            >
              <option value="">Wszystkie kategorie</option>
              {genres.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.nazwa}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ranking-list">
          {items.length === 0 ? (
            <p className="muted-copy">Brak filmów w wybranej kategorii.</p>
          ) : (
            items.map((movie, idx) => (
              <RankingRow
                key={movie.id}
                movie={movie}
                index={idx}
                onSelect={onOpenMovie}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
