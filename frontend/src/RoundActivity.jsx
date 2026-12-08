import { useEffect, useState } from 'react';
import { Camera, LoaderCircle } from 'lucide-react';
import { checkAnswer, getLatestPhotos } from './riddleApi.js';

const formatTime = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

export default function RoundActivity({ round }) {
  const [photos, setPhotos] = useState([]);
  const [cameraStatus, setCameraStatus] = useState('loading');
  const [checks, setChecks] = useState([]);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const latestCheck = checks.at(-1);

  useEffect(() => {
    const controller = new AbortController();
    let nextPoll;

    async function refreshPhotos() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]);
        const captures = await getLatestPhotos(signal);
        if (controller.signal.aborted) return;
        setPhotos(captures);
        setCameraStatus('ready');
      } catch {
        if (!controller.signal.aborted) setCameraStatus('error');
      } finally {
        if (!controller.signal.aborted) {
          nextPoll = window.setTimeout(refreshPhotos, 10000);
        }
      }
    }

    refreshPhotos();
    return () => {
      controller.abort();
      window.clearTimeout(nextPoll);
    };
  }, []);
  async function handleCheckAnswer() {
    if (checking) return;
    setChecking(true);
    setCheckError('');

    try {
      const result = await checkAnswer(round.id);
      setChecks((previous) => [...previous, result]);
    } catch (error) {
      setCheckError(error.message);
    } finally {
      setChecking(false);
    }
  }

  const events = [
    { id: 'start', time: round.createdAt, label: 'Round started', detail: round.targetName },
    ...round.clues.map((clue, index) => ({ id: `hint-${index}`, time: round.clueTimes?.[index], label: index ? `Hint ${index + 1} revealed` : 'Opening riddle revealed', detail: clue })),
    ...checks.map((check, index) => ({
      id: `check-${index}`, time: check.checkedAt, label: 'Answer checked', detail: check.message,
    })),
    ...round.captures.map((photo) => ({ id: `photo-${photo.id}`, time: photo.capturedAt, label: 'Photo captured', detail: photo.label })),
  ].sort((a, b) => (Date.parse(b.time) || 0) - (Date.parse(a.time) || 0));

  return (
    <>
      <section className="panel round-camera" aria-labelledby="camera-heading">
        <div className="camera-toolbar">
          <h2 id="camera-heading">Camera captures</h2>
          <button className="generate" type="button" onClick={handleCheckAnswer} disabled={checking}>
            {checking && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
            {checking ? 'Checking…' : 'Check answer'}
          </button>
        </div>
        <div className="camera-result" role="status">
          {checking ? '' : (checkError || latestCheck?.message)}
        </div>
        {cameraStatus === 'error' && (
          <p role="status">Camera feed unavailable. Retrying…</p>
        )}
        {photos.length > 0 ? (
          <div className="capture-gallery">
            {photos.slice(0, 5).map((photo, index) => (
              <a key={photo.id} href={photo.imageUrl} target="_blank" rel="noreferrer" aria-label={`Open capture ${index + 1}`}>
                <img src={photo.imageUrl} alt={index ? `Camera capture ${index + 1}` : 'Latest camera capture'} />
              </a>
            ))}
          </div>
        ) : (
          <div className="camera-empty" role="status">
            <Camera size={32} aria-hidden="true" />
            {cameraStatus !== 'error' && (
              <p>{cameraStatus === 'loading' ? 'Loading camera photos…' : 'Waiting for camera photos.'}</p>
            )}
          </div>
        )}
      </section>
      <section className="panel round-activity" aria-labelledby="activity-heading">
        <h2 id="activity-heading">Activity</h2>
        <div className="activity-scroll">
          <table className="activity-table">
            <thead><tr><th scope="col">Time</th><th scope="col">Event</th></tr></thead>
            <tbody>{events.map((event) => (
              <tr key={event.id}>
                <td>{event.time ? <time dateTime={event.time}>{formatTime.format(new Date(event.time))}</time> : '—'}</td>
                <td>{event.label}{event.detail && <span>{event.detail}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
