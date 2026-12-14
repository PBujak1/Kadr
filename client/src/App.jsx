import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { callApi } from './api';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import HomeView from './views/HomeView.jsx';
import CatalogView from './views/CatalogView.jsx';
import RankingView from './views/RankingView.jsx';
import ReviewsView from './views/ReviewsView.jsx';
import PanelView from './views/PanelView.jsx';
import AuthView from './views/AuthView.jsx';

export default function App() {
  // Token JWT przechowywany WYŁĄCZNIE w pamięci zakładki (nigdy w localStorage/sessionStorage).
  const [accessToken, setAccessToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const [activeView, setActiveView] = useState('home');
  const [genres, setGenres] = useState([]);
  const [directors, setDirectors] = useState([]);
  const [favorites, setFavorites] = useState([]);

  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedMovieId, setSelectedMovieId] = useState(null);
  const [editingMovie, setEditingMovie] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [banner, setBanner] = useState(null);
  const bannerTimerRef = useRef(null);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.id)),
    [favorites]
  );

  const showBanner = useCallback((message, type = 'info') => {
    setBanner({ message, type });
    clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => {
      setBanner(null);
    }, 4500);
  }, []);

  useEffect(() => () => clearTimeout(bannerTimerRef.current), []);

  const bumpRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const refreshFavorites = useCallback(async (tokenOverride) => {
    const token = tokenOverride !== undefined ? tokenOverride : accessToken;
    if (!token) {
      setFavorites([]);
      return [];
    }
    try {
      const favs = await callApi('/api/ulubione', { token });
      setFavorites(favs);
      return favs;
    } catch {
      setFavorites([]);
      return [];
    }
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    async function loadDictionaries() {
      try {
        const [genresData, directorsData] = await Promise.all([
          callApi('/api/gatunki'),
          callApi('/api/rezyserzy')
        ]);
        if (!active) return;
        setGenres(genresData);
        setDirectors(directorsData);
      } catch (err) {
        if (active) showBanner(`Nie udało się pobrać danych: ${err.message}`, 'error');
      }
    }
    loadDictionaries();
    return () => { active = false; };
  }, [showBanner]);

  const handleOpenMovie = useCallback((movieId) => {
    setSelectedMovieId(movieId);
    setActiveView('filmy');
  }, []);

  const handleHeroSearch = useCallback((query) => {
    setCatalogSearch(query);
    setActiveView('filmy');
  }, []);

  const handleOpenNewMovie = useCallback(() => {
    setEditingMovie(null);
    setActiveView('panel');
  }, []);

  const handleStartEditMovie = useCallback((movie) => {
    setEditingMovie(movie);
    setActiveView('panel');
  }, []);

  const handleToggleFavorite = useCallback(async (filmId) => {
    if (!accessToken) {
      showBanner('Zaloguj się, aby zapisywać ulubione filmy.', 'error');
      setActiveView('auth');
      return;
    }
    try {
      const isLiked = favoriteIds.has(filmId);
      await callApi(`/api/ulubione/${filmId}`, {
        method: isLiked ? 'DELETE' : 'POST',
        token: accessToken
      });
      await refreshFavorites(accessToken);
      showBanner(
        isLiked ? 'Usunięto z ulubionych.' : 'Dodano film do ulubionych.',
        'success'
      );
      bumpRefresh();
    } catch (err) {
      showBanner(err.message, 'error');
    }
  }, [accessToken, favoriteIds, refreshFavorites, showBanner, bumpRefresh]);

  const handleDeleteReview = useCallback(async (reviewId) => {
    try {
      await callApi(`/api/opinie/${reviewId}`, {
        method: 'DELETE',
        token: accessToken
      });
      showBanner('Usunięto opinię.', 'success');
      bumpRefresh();
    } catch (err) {
      showBanner(err.message, 'error');
    }
  }, [accessToken, showBanner, bumpRefresh]);

  const handleLoginSuccess = useCallback(async (auth) => {
    setAccessToken(auth.accessToken);
    setCurrentUser(auth.user);
    await refreshFavorites(auth.accessToken);
    showBanner(
      `Zalogowano jako ${auth.user.login}.`,
      'success'
    );
  }, [refreshFavorites, showBanner]);

  const handleCheckMe = useCallback(async () => {
    try {
      const me = await callApi('/api/auth/me', { token: accessToken });
      setCurrentUser(me);
      showBanner(`GET /api/auth/me → OK: ${me.login} (rola ${me.uprawnienia})`, 'success');
    } catch (err) {
      showBanner(`GET /api/auth/me → ${err.message}`, 'error');
    }
  }, [accessToken, showBanner]);

  const handleLogout = useCallback(() => {
    setAccessToken(null);
    setCurrentUser(null);
    setFavorites([]);
    showBanner('Wylogowano.', 'info');
  }, [showBanner]);

  return (
    <>
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        currentUser={currentUser}
        hasToken={Boolean(accessToken)}
      />

      <main className="container">
        {banner && (
          <div className={`banner ${banner.type}`} role="status">
            {banner.message}
          </div>
        )}

        {activeView === 'home' && (
          <HomeView
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenMovie={handleOpenMovie}
            onNavigate={setActiveView}
            onHeroSearch={handleHeroSearch}
            showBanner={showBanner}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'filmy' && (
          <CatalogView
            genres={genres}
            searchQuery={catalogSearch}
            onSearchQueryChange={setCatalogSearch}
            selectedMovieId={selectedMovieId}
            onSelectMovie={setSelectedMovieId}
            onCloseMovie={() => setSelectedMovieId(null)}
            onOpenNewMovie={handleOpenNewMovie}
            onEditMovie={handleStartEditMovie}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            currentUser={currentUser}
            onDeleteReview={handleDeleteReview}
            showBanner={showBanner}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'ranking' && (
          <RankingView
            genres={genres}
            onOpenMovie={handleOpenMovie}
            showBanner={showBanner}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'opinie' && (
          <ReviewsView
            accessToken={accessToken}
            currentUser={currentUser}
            onDeleteReview={handleDeleteReview}
            onReviewAdded={bumpRefresh}
            showBanner={showBanner}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'panel' && (
          <PanelView
            accessToken={accessToken}
            currentUser={currentUser}
            genres={genres}
            directors={directors}
            editingMovie={editingMovie}
            onStartEditMovie={setEditingMovie}
            onCancelEditMovie={() => setEditingMovie(null)}
            onMovieSaved={bumpRefresh}
            showBanner={showBanner}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'auth' && (
          <AuthView
            accessToken={accessToken}
            currentUser={currentUser}
            favorites={favorites}
            favoriteIds={favoriteIds}
            onLoginSuccess={handleLoginSuccess}
            onCheckMe={handleCheckMe}
            onLogout={handleLogout}
            onToggleFavorite={handleToggleFavorite}
            onOpenMovie={handleOpenMovie}
            showBanner={showBanner}
          />
        )}
      </main>

      <Footer />
    </>
  );
}
