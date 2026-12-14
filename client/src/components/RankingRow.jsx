import React from 'react';
import { posterBg } from '../api';

export default function RankingRow({ movie, index, onSelect }) {
  return (
    <div className="ranking-row" onClick={() => onSelect(movie.id)}>
      <div className="ranking-left">
        <span className="ranking-pos">{index + 1}</span>
        <div
          className="ranking-thumb"
          style={{ background: posterBg(movie.id) }}
        />
        <div>
          <div className="movie-title">{movie.tytulPl}</div>
          <div className="review-meta">
            {movie.rokProdukcji} · {movie.gatunek} · reż. {movie.rezyser}
          </div>
        </div>
      </div>

      <div className="star">
        {movie.sredniaOcena != null ? `★ ${movie.sredniaOcena} / 10` : 'Brak ocen'}
      </div>
    </div>
  );
}
