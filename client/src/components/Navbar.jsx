import React from 'react';

const NAV_ITEMS = [
  { id: 'home', label: 'Start' },
  { id: 'filmy', label: 'Filmy' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'opinie', label: 'Opinie' },
  { id: 'panel', label: 'Dodaj / Edytuj' }
];

export default function Navbar({ activeView, onNavigate, currentUser, hasToken }) {
  const authLabel = currentUser && hasToken
    ? `${currentUser.login} (rola ${currentUser.uprawnienia})`
    : 'Zaloguj się';

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button
          type="button"
          className="logo"
          aria-label="Strona główna Kadr"
          onClick={() => onNavigate('home')}
        >
          <span className="logo-circle">K</span>
          <span>Kadr</span>
        </button>

        <nav className="nav-links" aria-label="Główna nawigacja">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-btn${activeView === item.id ? ' active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-auth">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onNavigate('auth')}
          >
            {authLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
