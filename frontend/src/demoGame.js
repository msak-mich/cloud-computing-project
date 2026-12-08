import { objectsById } from './objects.js';

const storageKey = 'object-quest.demo.v1';

export const initialGame = {
  device: { id: null, connected: false, lastSeenAt: null },
  round: null,
  history: [],
  output: { message: 'Waiting for a round', light: false, buzzer: false },
  capture: null,
};

function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.output && Array.isArray(saved.history)) return saved;
  } catch {
    // The demo can continue in memory if storage is unavailable.
  }
  return {
    ...initialGame,
    device: { id: 'Demo camera', connected: true, lastSeenAt: null },
  };
}

let state = loadDemo();

function id() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
}

function save(patch) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // The current page remains playable.
  }
  return state;
}

function activeRound(statuses) {
  if (!state.round || !statuses.includes(state.round.status)) {
    throw new Error('This action is not available for the current round.');
  }
  return state.round;
}

function complete(round, status, endedAt) {
  return { ...round, status, endedAt };
}

export const demoGame = {
  getState() {
    return state;
  },

  startRound({ targetId }) {
    const object = objectsById[targetId];
    if (!object) throw new Error('Choose a target object first.');
    if (['playing', 'awaiting-image', 'checking'].includes(state.round?.status)) {
      throw new Error('End the current round before starting another.');
    }

    const now = new Date().toISOString();
    const hint = { id: id(), text: object.hints[0], createdAt: now };

    return save({
      round: {
        id: id(),
        number: (state.history[0]?.number ?? 0) + 1,
        targetId,
        status: 'playing',
        startedAt: now,
        endedAt: null,
        hints: [hint],
        attempts: [],
      },
      capture: null,
      output: { message: hint.text, light: false, buzzer: false },
    });
  },

  addHint() {
    const round = activeRound(['playing']);
    const text = objectsById[round.targetId].hints[round.hints.length];
    if (!text) throw new Error('All demo hints have been used for this object.');
    const hint = { id: id(), text, createdAt: new Date().toISOString() };

    return save({
      round: { ...round, hints: [...round.hints, hint] },
      output: { ...state.output, message: text },
    });
  },

  checkAnswer() {
    const round = activeRound(['playing']);

    return save({
      round: { ...round, status: 'awaiting-image' },
      output: { message: 'Show your guess to the camera', light: false, buzzer: false },
    });
  },

  endRound() {
    const round = activeRound(['playing', 'awaiting-image', 'checking']);
    const finished = complete(round, 'ended', new Date().toISOString());

    return save({
      round: finished,
      history: [finished, ...state.history],
      output: { message: 'Round ended', light: false, buzzer: false },
    });
  },

  sendFrame({ objectId }) {
    const object = objectsById[objectId];
    if (!object) throw new Error('Choose a sample object first.');

    const now = new Date().toISOString();
    const capture = { id: id(), imageUrl: object.image, capturedAt: now };
    const device = { ...state.device, lastSeenAt: now };
    const round = state.round;

    if (round?.status !== 'awaiting-image') {
      return save({ capture, device, output: { ...state.output, buzzer: false } });
    }

    const correct = objectId === round.targetId;
    const attempt = {
      id: id(),
      imageUrl: capture.imageUrl,
      capturedAt: now,
      label: object.label,
      confidence: 98,
      correct,
    };
    const checked = { ...round, attempts: [...round.attempts, attempt], status: 'playing' };
    const updatedRound = correct ? complete(checked, 'solved', now) : checked;

    return save({
      capture,
      device,
      round: updatedRound,
      history: correct ? [updatedRound, ...state.history] : state.history,
      output: {
        message: correct ? 'Correct! You win!' : 'Wrong! Try again.',
        light: correct,
        buzzer: !correct,
      },
    });
  },
};
