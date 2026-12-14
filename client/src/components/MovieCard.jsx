import React from 'react';
import { posterBg } from '../api';

export default function MovieCard({
  movie,
  index,
  showNumber = false,
  isLiked = false,
  onToggleFavorite,
  onSelect
}) {
  return (
    <article className="movie-card" onClick={() => onSelect(movie.id)}>
      <div className="poster" style={{ background: posterBg(movie.id) }}>
        <button
          type="button"
          className={isLiked ? 'fav-btn liked' : 'fav-btn'}
          title={isLiked ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(movie.id);
          }}
        >
          {isLiked ? '♥' : '♡'}
        </button>

        <span className="poster-genre">{movie.gatunek}</span>

        {showNumber && (
          <span className="poster-num">{String(index + 1).padStart(2, '0')}</span>
        )}
      </div>

      <div className="movie-body">
        <div className="movie-title">{movie.tytulPl}</div>
        <div className="movie-meta">
          <span>
            {movie.rokProdukcji} · {movie.gatunek}
          </span>
          <span className="star">
            {movie.sredniaOcena != null ? `★ ${movie.sredniaOcena}` : '★ —'}
          </span>
        </div>
      </div>
    </article>
  );
}
