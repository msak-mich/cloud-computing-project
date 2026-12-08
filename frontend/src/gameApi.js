import { demoGame } from './demoGame.js';

const baseUrl = import.meta.env.VITE_GAME_API_URL?.trim();
const deviceId = import.meta.env.VITE_DEVICE_ID?.trim();

export const isDemo = !baseUrl;

async function request(path, { body, signal } = {}) {
  const base = new URL(`${baseUrl.replace(/\/+$/, '')}/`, window.location.origin);
  const url = new URL(path, base);
  if (deviceId) url.searchParams.set('deviceId', deviceId);

  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? { Accept: 'application/json' } : {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.message || `The game API returned HTTP ${response.status}.`);
  }

  const state = await response.json();
  if (!state?.device || !state.output || !Array.isArray(state.history)) {
    throw new Error('The game API returned an unexpected response.');
  }
  return state;
}

function changeRound(roundId, action) {
  return request(`rounds/${encodeURIComponent(roundId)}/${action}`, { body: {} });
}

export const gameApi = isDemo ? demoGame : {
  getState: (options) => request('game', options),
  startRound: ({ targetId }) => request('rounds', { body: { targetId } }),
  addHint: ({ roundId }) => changeRound(roundId, 'hints'),
  checkAnswer: ({ roundId }) => changeRound(roundId, 'check'),
  endRound: ({ roundId }) => changeRound(roundId, 'end'),
};
