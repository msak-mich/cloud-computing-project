import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Play, Plus, Sparkles } from 'lucide-react';
import { objects, objectsById } from './objects.js';
import { createRound, generateRiddle, getRound, listRounds } from './riddleApi.js';
import RoundActivity from './RoundActivity.jsx';

const MAX_HINTS = 3;
const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function Home({ rounds, status, retry }) {
  return (
    <main className={rounds.length ? 'start-screen has-history' : 'start-screen'}>
      <div className="start-stage">
        <a className="start-button" href="#/choose">
          <Play size={24} fill="currentColor" aria-hidden="true" />
          Start a new round
        </a>
      </div>
      {status && <div className="wrap round-history" role="status">{status}{retry && <button type="button" className="generate" onClick={retry}>Retry</button>}</div>}
      {rounds.length > 0 && (
        <section className="round-history wrap" aria-labelledby="history-heading">
          <h1 id="history-heading">Round history</h1>
          <table>
            <thead><tr><th scope="col">Round</th><th scope="col">Created</th><th scope="col">Hints</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody>
              {rounds.map((round) => (
                <tr key={round.id}>
                  <th scope="row">Round {round.id}<span className="history-target">{round.targetName}</span></th>
                  <td><time dateTime={round.createdAt}>{formatDate.format(new Date(round.createdAt))}</time></td>
                  <td>{round.hintsUsed} / {MAX_HINTS}</td>
                  <td><a className="resume-link" href={`#/round/${round.id}`} aria-label={`Resume round ${round.id}`}>Resume <ArrowRight size={15} aria-hidden="true" /></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}

function ObjectPicker({ targetId, onSelect, onStart, busy, error }) {
  return (
    <main className="wrap choose-stage slide-page">
      <div className="page-heading"><h1>Choose an object to guess</h1></div>
      <form className="panel picker" onSubmit={onStart}>
        <fieldset className="object-grid" disabled={busy}>
          <legend className="sr-only">Secret object</legend>
          {objects.map((object) => (
            <label className="object-card" key={object.id}>
              <input className="sr-only" type="radio" name="target" value={object.id} checked={targetId === object.id} onChange={() => onSelect(object.id)} />
              <span className="object-photo" style={{ backgroundColor: object.color }}>
                <img src={object.image} alt="" width="512" height="512" />
                {targetId === object.id && <span className="selection-mark"><Check size={14} aria-hidden="true" /></span>}
              </span>
              <span className="object-name">{object.name}</span>
            </label>
          ))}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="generate" disabled={!targetId || busy} type="submit">
            {busy ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            {busy ? 'Starting…' : 'Start round'}
          </button>
        </div>
      </form>
    </main>
  );
}

function RoundPage({ round, onHint, busy, error }) {
  const target = objectsById[round.targetId];
  const remaining = MAX_HINTS - round.clues.length;
  return (
    <main className="wrap page slide-page">
      <div className="page-heading"><h1>Round {round.id}</h1></div>
      <div className="round-grid">
      <RoundActivity key={round.id} round={round} />
        <section className="panel secret-object" aria-labelledby="secret-heading">
          <h2 id="secret-heading">Secret object</h2>
          {target && <img src={target.image} alt="" width="512" height="512" />}
          <p>{round.targetName}</p>
        </section>
        <section className="panel round-clues" aria-labelledby="riddle-heading">
          <div className="riddle-heading">
            <span className="riddle-icon"><Sparkles size={20} aria-hidden="true" /></span>
            <h2 id="riddle-heading">Riddle and hints</h2>
          </div>
          <p className="hint-count" role="status">{round.clues.length} of {MAX_HINTS} used <span>{remaining} remaining</span></p>
          <div className="riddle-display" aria-live="polite">
            {round.clues.length ? (
              <ol className="clue-list">
                {round.clues.map((clue, index) => (
                  <li key={index}><span>{index === 0 ? 'Opening riddle' : `Hint ${index + 1}`}</span><p className="clue">{clue}</p></li>
                ))}
              </ol>
            ) : <p className="placeholder">Generate the opening riddle to get started.</p>}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button className="generate" type="button" onClick={onHint} disabled={busy || remaining < 1}>
              {busy ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : <Sparkles size={18} aria-hidden="true" />}
              {busy ? 'Generating…' : remaining < 1 ? 'All hints used' : round.clues.length ? 'Get a hint' : 'Generate riddle'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function App() {
  const [route, setRoute] = useState(window.location.hash);
  const [rounds, setRounds] = useState([]);
  const [history, setHistory] = useState([]);
  const [readStatus, setReadStatus] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [liveDetail, setLiveDetail] = useState(null);
  const [targetId, setTargetId] = useState('');
  const [request, setRequest] = useState(null);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    function onHashChange() {
      setRoute(window.location.hash);
      setTargetId('');
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const choosing = route === '#/choose';
  const roundId = /^#\/round\/(\d+)$/.exec(route)?.[1];
  const round = rounds.find((item) => String(item.id) === roundId);
  const retry = () => setRetryCount((count) => count + 1);

  useEffect(() => {
    if (choosing) return;
    const controller = new AbortController();
    let nextPoll;
    setReadStatus({ route, loading: true });

    async function load() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        if (!roundId) {
          const summaries = await listRounds(signal);
          if (controller.signal.aborted) return;
          setHistory(summaries.map((item) => ({
            id: item.roundId, targetName: item.target, createdAt: item.createdAt, hintsUsed: item.hintsUsed,
          })));
        } else {
          const detail = await getRound(roundId, signal);
          if (controller.signal.aborted) return;
          const target = Object.values(objectsById).find((object) => object.name.toLowerCase() === detail.target.toLowerCase());
          setRounds((items) => {
            const clues = [];
            const clueTimes = [];
            for (const hint of detail.hints) {
              if (hint.hintNumber < 1 || hint.hintNumber > MAX_HINTS) continue;
              clues[hint.hintNumber - 1] = hint.clue;
              clueTimes[hint.hintNumber - 1] = hint.createdAt;
            }
            const merged = {
              id: detail.roundId, targetId: target?.id ?? '', targetName: detail.target,
              createdAt: detail.createdAt, clues: clues.filter(Boolean), clueTimes: clues.flatMap((clue, i) => clue ? [clueTimes[i] ?? null] : []),
            };
            return [merged, ...items.filter((item) => String(item.id) !== roundId)];
          });
          setLiveDetail({ id: roundId, captures: detail.captures });
        }
        setReadStatus(null);
      } catch (problem) {
        if (!controller.signal.aborted) setReadStatus({ route, message: problem.message });
      } finally {
        if (roundId && !controller.signal.aborted) nextPoll = window.setTimeout(load, 5000);
      }
    }

    load();
    return () => {
      controller.abort();
      window.clearTimeout(nextPoll);
    };
  }, [choosing, retryCount, roundId, route]);

  const loadState = readStatus?.route === route ? readStatus : null;
  const error = failure?.route === route ? failure.message : null;

  async function startRound(event) {
    event.preventDefault();
    const target = objectsById[targetId];
    if (!target || request) return;
    setRequest(route);
    setFailure(null);
    try {
      const id = await createRound(target.name);
      const created = { id, targetId, targetName: target.name, createdAt: new Date().toISOString(), clues: [] };
      setRounds((items) => [created, ...items]);
      if (window.location.hash === route) window.location.hash = `/round/${id}`;
    } catch (problem) {
      setFailure({ route, message: problem.message });
    } finally {
      setRequest(null);
    }
  }

  async function takeHint() {
    if (!round?.targetId || request || round.clues.length >= MAX_HINTS) return;
    setRequest(route);
    setFailure(null);
    try {
      const clue = await generateRiddle(round.targetId, round.id, round.clues.length + 1, round.clues);
      setRounds((items) => items.map((item) => (
        item.id === round.id ? {
          ...item,
          clues: [...item.clues, clue],
          clueTimes: [...(item.clueTimes ?? Array(item.clues.length).fill(null)), new Date().toISOString()],
        } : item
      )));
    } catch (problem) {
      setFailure({ route, message: problem.message });
    } finally {
      setRequest(null);
    }
  }

  if (!choosing && !roundId) {
    return <Home rounds={history} status={loadState?.message ?? (loadState?.loading ? 'Loading round history…' : null)} retry={loadState?.message ? retry : null} />;
  }

  return (
    <div className={choosing ? 'game-backdrop choose-screen' : undefined}>
      <header className="topbar">
        <nav className="wrap game-nav" aria-label="Round navigation">
          <a href="#/" className="nav-link"><ArrowLeft size={17} aria-hidden="true" /> Change round</a>
          {round && <a href="#/choose" className="nav-link new-round"><Plus size={17} aria-hidden="true" /> Play new round</a>}
        </nav>
      </header>
      {choosing && <ObjectPicker targetId={targetId} onSelect={setTargetId} onStart={startRound} busy={Boolean(request)} error={error} />}
      {!choosing && !round && <main className="wrap page"><p role="status">{loadState?.message ?? 'Loading round…'}</p>{loadState?.message && <button type="button" className="generate" onClick={retry}>Retry</button>}</main>}
      {!choosing && round && <RoundPage round={{ ...round, captures: liveDetail?.id === roundId ? liveDetail.captures : [] }} onHint={takeHint} busy={Boolean(request) || !round.targetId} error={error} />}
    </div>
  );
}
