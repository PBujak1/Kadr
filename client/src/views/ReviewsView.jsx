import React, { useEffect, useState } from 'react';
import { callApi } from '../api';
import ReviewCard from '../components/ReviewCard.jsx';

export default function ReviewsView({
  accessToken,
  currentUser,
  onDeleteReview,
  onReviewAdded,
  showBanner,
  refreshKey
}) {
  const [reviews, setReviews] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [movies, setMovies] = useState([]);

  const [filmId, setFilmId] = useState('');
  const [ocena, setOcena] = useState('8');
  const [tresc, setTresc] = useState('');
  const [status, setStatus] = useState({ text: '', mode: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [revs, topReviewers, moviesList] = await Promise.all([
          callApi('/api/opinie'),
          callApi('/api/opinie/recenzenci'),
          callApi('/api/filmy')
        ]);
        if (!active) return;
        setReviews(revs);
        setReviewers(topReviewers);
        setMovies(moviesList);
        if (moviesList.length > 0) {
          setFilmId((prev) => prev || String(moviesList[0].id));
        }
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    load();
    return () => { active = false; };
  }, [refreshKey, showBanner]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const created = await callApi('/api/opinie', {
        method: 'POST',
        token: accessToken,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filmId: Number(filmId),
          ocena: Number(ocena),
          tresc
        })
      });
      setTresc('');
      setStatus({ text: `Dodano opinię #${created.id}.`, mode: 'ok' });
      onReviewAdded();
    } catch (err) {
      setStatus({ text: err.message, mode: 'err' });
    }
  }

  return (
    <section className="view">
      <div className="section section-top">
        <div className="eyebrow">GŁOS WIDZÓW</div>
        <h2 className="section-title">Opinie i recenzenci</h2>

        <div className="two-col">
          <div>
            <h3 className="sub-heading">Najnowsze recenzje</h3>
            <div className="review-list">
              {reviews.map((rev) => (
                <ReviewCard
                  key={rev.id}
                  review={rev}
                  allowDelete
                  currentUser={currentUser}
                  onDelete={onDeleteReview}
                />
              ))}
            </div>
          </div>

          <div className="side-stack">
            <form className="form-box" onSubmit={handleSubmit}>
              <h3>Dodaj opinię</h3>
              <div>
                <label htmlFor="revFilmSelect">Film</label>
                <select
                  id="revFilmSelect"
                  name="filmId"
                  required
                  value={filmId}
                  onChange={(e) => setFilmId(e.target.value)}
                >
                  {movies.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.tytulPl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="revRatingInput">Ocena (1–10)</label>
                <input
                  id="revRatingInput"
                  name="ocena"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={ocena}
                  onChange={(e) => setOcena(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="revTextInput">Treść opinii</label>
                <textarea
                  id="revTextInput"
                  name="tresc"
                  rows="3"
                  placeholder="Napisz krótko, co sądzisz o filmie..."
                  required
                  value={tresc}
                  onChange={(e) => setTresc(e.target.value)}
                />
              </div>
              <button type="submit" className="btn">Opublikuj opinię</button>
              <p className={`status-line${status.mode ? ` ${status.mode}` : ''}`}>
                {status.text}
              </p>
            </form>

            <div className="form-box">
              <h3>Najlepsi recenzenci</h3>
              <div className="reviewers-list">
                {reviewers.map((u, idx) => (
                  <div key={u.autor} className="compact-item">
                    <span>
                      {idx + 1}. {u.autor} ({u.liczbaOpinii} opinii)
                    </span>
                    <span className="star">śr. ★ {u.sredniaOcena}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
