import React from 'react';
import { initials } from '../api';

export default function ReviewCard({
  review,
  allowDelete = false,
  currentUser = null,
  onDelete
}) {
  const canDelete = allowDelete && currentUser && currentUser.uprawnienia >= 2;

  return (
    <article className="review-card">
      <div className="review-header">
        <div className="review-author-wrap">
          <span className="avatar">{initials(review.autor)}</span>
          <div>
            <strong>{review.autor}</strong>
            <div className="review-meta">{review.dataDodania || ''}</div>
          </div>
        </div>
        <span className="star">★ {review.ocena}/10</span>
      </div>

      <p className="review-quote">{`„${review.tresc}”`}</p>

      <div className="review-footer">
        <span className="review-meta">Opinia o: {review.tytulFilmu}</span>
        {canDelete && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onDelete(review.id)}
          >
            Usuń (Admin)
          </button>
        )}
      </div>
    </article>
  );
}
