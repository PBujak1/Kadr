# Kadr — Serwis filmowy (SQLite + Express.js + React)

Serwis filmowy **Kadr** (Bober Weronika, Bujak Piotr) zbudowany w oparciu o:
- **SQLite** (`node:sqlite`, baza w `data/kadr/kadr.db`)
- **Express.js** (`src/server.js`, REST API + uwierzytelnianie JWT)
- **React + Vite** (`client/src/`, budowany do `public/` serwowanego przez Express)

## Jak uruchomić

1. Zainstaluj zależności:
   ```bash
   npm install
   ```
2. (Opcjonalnie) Zasil bazę przykładowymi danymi:
   ```bash
   npm run seed
   ```
3. Zbuduj frontend Reacta do `public/`:
   ```bash
   npm run build
   ```
4. Uruchom serwer Express:
   ```bash
   npm start
   ```
   Aplikacja będzie dostępna pod adresem `http://localhost:3000`.

### Tryb deweloperski (HMR)
W jednym terminalu uruchom backend (`npm start`), a w drugim serwer Vite:
```bash
npm run dev
```

### Testy automatyczne
```bash
npm test
```
