import React, { useEffect, useState } from 'react';
import { callApi } from '../api';
import MovieCard from '../components/MovieCard.jsx';
import MovieDetail from '../components/MovieDetail.jsx';

export default function CatalogView({
  genres,
  searchQuery,
  onSearchQueryChange,
  selectedMovieId,
  onSelectMovie,
  onCloseMovie,
  onOpenNewMovie,
  onEditMovie,
  favoriteIds,
  onToggleFavorite,
  currentUser,
  onDeleteReview,
  showBanner,
  refreshKey
}) {
  const [genreId, setGenreId] = useState('');
  const [sort, setSort] = useState('id');
  const [movies, setMovies] = useState([]);
  const [detailMovie, setDetailMovie] = useState(null);
  const [detailReviews, setDetailReviews] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const params = new URLSearchParams();
        const trimmed = searchQuery.trim();
        if (trimmed) params.set('szukaj', trimmed);
        if (genreId) params.set('gatunekId', genreId);
        if (sort) params.set('sort', sort);
        const data = await callApi(`/api/filmy?${params.toString()}`);
        if (active) setMovies(data);
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    loadCatalog();
    return () => { active = false; };
  }, [searchQuery, genreId, sort, refreshKey, showBanner]);

  useEffect(() => {
    if (!selectedMovieId) {
      setDetailMovie(null);
      setDetailReviews([]);
      return;
    }
    let active = true;
    async function loadDetail() {
      try {
        const [movie, revs] = await Promise.all([
          callApi(`/api/filmy/${selectedMovieId}`),
          callApi(`/api/opinie?filmId=${selectedMovieId}`)
        ]);
        if (!active) return;
        setDetailMovie(movie);
        setDetailReviews(revs);
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    loadDetail();
    return () => { active = false; };
  }, [selectedMovieId, refreshKey, showBanner]);

  return (
    <section className="view">
      <div className="section section-top">
        <div className="section-head">
          <div>
            <div className="eyebrow">KATALOG</div>
            <h2 className="section-title">Wszystkie filmy</h2>
          </div>
          <button type="button" className="btn" onClick={onOpenNewMovie}>
            + Dodaj film (JWT)
          </button>
        </div>

        <div className="filters-bar">
          <input
            className="field-input"
            type="text"
            placeholder="Szukaj po tytule, reżyserze, gatunku..."
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
          />
          <select
            className="field-input"
            aria-label="Filtr gatunku"
            value={genreId}
            onChange={(e) => setGenreId(e.target.value)}
          >
            <option value="">Wszystkie gatunki</option>
            {genres.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.nazwa}
              </option>
            ))}
          </select>
          <select
            className="field-input"
            aria-label="Sortowanie"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="id">Domyślne (ID)</option>
            <option value="ocena">Najwyżej oceniane</option>
            <option value="rok_desc">Najnowsze</option>
            <option value="rok_asc">Najstarsze</option>
            <option value="tytul">Alfabetycznie (A–Z)</option>
          </select>
        </div>

        <div className="movie-grid">
          {movies.length === 0 ? (
            <p className="muted-copy">
              Brak filmów spełniających kryteria wyszukiwania.
            </p>
          ) : (
            movies.map((movie, idx) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                index={idx}
                showNumber={false}
                isLiked={favoriteIds.has(movie.id)}
                onToggleFavorite={onToggleFavorite}
                onSelect={onSelectMovie}
              />
            ))
          )}
        </div>
      </div>

      <MovieDetail
        movie={detailMovie}
        reviews={detailReviews}
        isLiked={detailMovie ? favoriteIds.has(detailMovie.id) : false}
        currentUser={currentUser}
        onToggleFavorite={onToggleFavorite}
        onEdit={onEditMovie}
        onClose={onCloseMovie}
        onDeleteReview={onDeleteReview}
      />
    </section>
  );
}
