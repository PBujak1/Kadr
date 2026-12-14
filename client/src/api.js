const POSTER_GRADIENTS = [
  'linear-gradient(160deg, #3c3c40, #111111)',
  'linear-gradient(160deg, #1f4f6b, #2b1016)',
  'linear-gradient(160deg, #0d4550, #171216)',
  'linear-gradient(160deg, #4f463d, #141210)',
  'linear-gradient(160deg, #52616a, #171c20)',
  'linear-gradient(160deg, #3a243b, #141118)'
];

export function posterBg(id) {
  return POSTER_GRADIENTS[(Number(id) - 1) % POSTER_GRADIENTS.length];
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name || '?').slice(0, 2).toUpperCase();
}

export async function callApi(url, { token = null, headers: customHeaders = {}, ...options } = {}) {
  const headers = { ...customHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    ...options,
    headers,
    cache: 'no-store'
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${body.blad || 'Błąd żądania'}`);
  }
  return body;
}
