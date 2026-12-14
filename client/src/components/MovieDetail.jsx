import React, { useEffect, useRef } from 'react';
import ReviewCard from './ReviewCard.jsx';

export default function MovieDetail({
  movie,
  reviews,
  isLiked,
  currentUser,
  onToggleFavorite,
  onEdit,
  onClose,
  onDeleteReview
}) {
  const boxRef = useRef(null);

  useEffect(() => {
    if (movie && boxRef.current) {
      boxRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [movie?.id]);

  if (!movie) return null;

  const ratingTxt = movie.sredniaOcena != null
    ? `★ ${movie.sredniaOcena}/10 (${movie.liczbaOcen} ocen)`
    : 'Brak ocen';

  return (
    <div ref={boxRef} className="detail-box">
      <div className="detail-head">
        <div>
          <div className="eyebrow">
            {movie.gatunek} · {movie.rokProdukcji}
          </div>
          <h3 className="detail-title">
            {movie.tytulPl} ({movie.tytulEn})
          </h3>
          <p className="muted-copy">
            Reżyser: {movie.rezyser} · {ratingTxt}
          </p>
        </div>

        <div className="detail-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onToggleFavorite(movie.id)}
          >
            {isLiked ? '♥ W ulubionych' : '♡ Dodaj do ulubionych'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onEdit(movie)}
          >
            Edytuj
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
          >
            Zamknij
          </button>
        </div>
      </div>

      <p className="detail-desc">{movie.opis || 'Brak opisu filmu.'}</p>

      <div className="detail-reviews">
        <h4>Recenzje filmu</h4>
        <div className="review-list">
          {reviews.length === 0 ? (
            <p className="meta-note">Ten film nie ma jeszcze opinii.</p>
          ) : (
            reviews.map((rev) => (
              <ReviewCard
                key={rev.id}
                review={rev}
                allowDelete
                currentUser={currentUser}
                onDelete={onDeleteReview}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
