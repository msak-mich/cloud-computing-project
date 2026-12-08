import { useEffect, useRef, useState } from 'react';
import { initialGame } from './demoGame.js';
import { gameApi, isDemo } from './gameApi.js';

export function useGame() {
  const [game, setGame] = useState(() => isDemo ? gameApi.getState() : initialGame);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [ready, setReady] = useState(isDemo);
  const inFlight = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    if (isDemo) return;

    const controller = new AbortController();
    let timer;

    async function refresh() {
      const currentRevision = revision.current;
      if (!inFlight.current) {
        try {
          const snapshot = await gameApi.getState({ signal: controller.signal });
          if (!controller.signal.aborted && revision.current === currentRevision) {
            setGame(snapshot);
            setReady(true);
            setConnectionError('');
          }
        } catch {
          if (!controller.signal.aborted && revision.current === currentRevision) {
            setConnectionError('Could not refresh the game. Retrying…');
          }
        }
      }

      if (!controller.signal.aborted) timer = window.setTimeout(refresh, 2000);
    }

    refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  async function run(action, payload = {}) {
    if (inFlight.current) return;

    inFlight.current = true;
    revision.current += 1;
    setPendingAction(action);
    setActionError('');

    try {
      setGame(await gameApi[action](payload));
      setConnectionError('');
    } catch (error) {
      setActionError(error.message || 'The action could not be completed.');
    } finally {
      inFlight.current = false;
      setPendingAction(null);
    }
  }

  return { game, pendingAction, actionError, connectionError, ready, run };
}
