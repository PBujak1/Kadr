import React, { useEffect, useState } from 'react';
import { callApi } from '../api';
import MovieCard from '../components/MovieCard.jsx';
import ReviewCard from '../components/ReviewCard.jsx';
import RankingRow from '../components/RankingRow.jsx';

export default function HomeView({
  favoriteIds,
  onToggleFavorite,
  onOpenMovie,
  onNavigate,
  onHeroSearch,
  showBanner,
  refreshKey
}) {
  const [searchText, setSearchText] = useState('');
  const [popular, setPopular] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [ranking, setRanking] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [moviesData, reviewsData, rankingData] = await Promise.all([
          callApi('/api/filmy?sort=ocena'),
          callApi('/api/opinie'),
          callApi('/api/ranking?limit=3')
        ]);
        if (!active) return;
        setPopular(moviesData.slice(0, 5));
        setReviews(reviewsData.slice(0, 2));
        setRanking(rankingData);
      } catch (err) {
        if (active) showBanner(err.message, 'error');
      }
    }
    load();
    return () => { active = false; };
  }, [refreshKey, showBanner]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    onHeroSearch(searchText.trim());
  }

  return (
    <section className="view">
      <div className="hero">
        <div className="eyebrow">— FILMY, KTÓRE WARTO ZOBACZYĆ</div>
        <h1>
          Znajdź swój następny <em>dobry film.</em>
        </h1>
        <p className="hero-sub">
          Odkrywaj, oceniaj i dziel się opinią z innymi miłośnikami kina.
        </p>
        <form className="search-wrap" onSubmit={handleSearchSubmit}>
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            className="search-input"
            type="text"
            placeholder="Wpisz tytuł, reżysera lub gatunek filmu..."
            autoComplete="off"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <button type="submit" className="search-enter">ENTER</button>
        </form>
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="eyebrow">TERAZ NA TOPIE</div>
            <h2 className="section-title">Popularne filmy</h2>
          </div>
          <button
            type="button"
            className="link-btn"
            onClick={() => onNavigate('filmy')}
          >
            Zobacz wszystkie →
          </button>
        </div>
        <div className="movie-grid">
          {popular.map((movie, idx) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              index={idx}
              showNumber
              isLiked={favoriteIds.has(movie.id)}
              onToggleFavorite={onToggleFavorite}
              onSelect={onOpenMovie}
            />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="opinions-split">
          <div className="opinions-intro">
            <div className="eyebrow">GŁOS WIDZÓW</div>
            <h2 className="section-title editorial">
              Ostatnie <em>opinie</em>
            </h2>
            <p className="muted-copy">
              Zobacz, co inni myślą o filmach i dołącz do rozmowy po założeniu konta.
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate('opinie')}
            >
              Dodaj swoją opinię →
            </button>
          </div>
          <div className="review-list">
            {reviews.map((rev) => (
              <ReviewCard key={rev.id} review={rev} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="eyebrow">NAJLEPIEJ OCENIANE</div>
            <h2 className="section-title">Ranking widzów</h2>
          </div>
          <span className="meta-note">Aktualizowany na podstawie ocen społeczności</span>
        </div>
        <div className="ranking-list">
          {ranking.map((movie, idx) => (
            <RankingRow
              key={movie.id}
              movie={movie}
              index={idx}
              onSelect={onOpenMovie}
            />
          ))}
        </div>
      </section>
    </section>
  );
}
