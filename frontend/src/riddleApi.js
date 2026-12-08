async function postJson(path, body, name, method = 'POST', signal = AbortSignal.timeout(20000)) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new Error(`The ${name} request took too long. Try again.`);
    }
    throw new Error(`Could not reach the ${name} API. Try again.`);
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || `The ${name} API returned HTTP ${response.status}.`);
  }
  return result;
}

export async function checkAnswer(roundId) {
  const result = await postJson(
    '/api/check-answer', { roundId }, 'answer check', 'POST', AbortSignal.timeout(30000),
  );
  if (
    result?.roundId !== roundId ||
    typeof result.correct !== 'boolean' ||
    typeof result.message !== 'string' ||
    !result.message.trim() ||
    !Number.isFinite(Date.parse(result.checkedAt))
  ) {
    throw new Error('The answer check response was invalid.');
  }
  return result;
}

export async function getLatestPhotos(signal) {
  const result = await postJson('/api/latest-photos', undefined, 'camera', 'GET', signal);
  if (!Array.isArray(result?.captures)) throw new Error('The camera response was invalid.');
  return result.captures;
}

export async function listRounds(signal) {
  const result = await postJson('/api/round-history', undefined, 'round history', 'GET', signal);
  if (!Array.isArray(result?.rounds)) throw new Error('The round history response was invalid.');
  return result.rounds;
}

export async function getRound(roundId, signal) {
  const query = new URLSearchParams({ roundId });
  const result = await postJson(`/api/round-detail?${query}`, undefined, 'round details', 'POST', signal);
  if (String(result?.roundId) !== String(roundId) || !Array.isArray(result.hints) || !Array.isArray(result.captures)) {
    throw new Error('The round detail response was invalid.');
  }
  return result;
}

export async function createRound(target) {
  const result = await postJson('/api/rounds', { target }, 'round');
  if (!Number.isSafeInteger(result?.roundId) || result.roundId < 1) {
    throw new Error('The round API did not return a valid round ID.');
  }
  return result.roundId;
}

export async function generateRiddle(targetId, roundId, hintNumber = 1, previousClues = []) {
  const result = await postJson('/api/riddle', { targetId, roundId, hintNumber, previousClues }, 'riddle');
  if (typeof result?.clue !== 'string' || !result.clue.trim()) {
    throw new Error('The riddle API did not return a clue.');
  }
  return result.clue.trim().replace(/^"(.+)"$/s, '$1');
}
