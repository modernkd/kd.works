import { useEffect } from 'react';
import { notesRequest } from '../../lib/notes';
import ContactForm from './ContactForm';
import type { QueuedSubmission } from '../../types';

export interface ContactFormWrapperProps {
  isVisible?: boolean;
  onClose?: () => void;
  onSubmissionQueued?: (submission: QueuedSubmission) => void;
}

const key = 'queuedContactSubmissions';
function readQueue(): QueuedSubmission[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(raw)) return [];
    // Older versions saved the form fields directly, without a retry ID.
    return raw.map((entry: QueuedSubmission | QueuedSubmission['data']) =>
      'data' in entry
        ? entry
        : {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            data: entry,
          }
    );
  } catch {
    return [];
  }
}

async function send(entry: QueuedSubmission) {
  await notesRequest('/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...entry.data, id: entry.id }),
  });
}

let inFlightRetry: Promise<void> | null = null;

function retry() {
  if (!navigator.onLine) return Promise.resolve();
  if (inFlightRetry) return inFlightRetry;
  inFlightRetry = (async () => {
    const entries = readQueue();
    if (!entries.length) return;
    localStorage.setItem(key, JSON.stringify(entries));
    for (const entry of entries) {
      await send(entry);
      localStorage.setItem(key, JSON.stringify(readQueue().filter((item) => item.id !== entry.id)));
    }
  })().finally(() => {
    inFlightRetry = null;
  });
  return inFlightRetry;
}

export default function ContactFormWrapper({
  isVisible = false,
  onClose,
  onSubmissionQueued,
}: ContactFormWrapperProps) {
  useEffect(() => {
    function flush() {
      void retry().catch(() => {
        /* Keep unacknowledged notes for the next reconnect. */
      });
    }
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, []);

  async function submit(data: QueuedSubmission['data']) {
    const entry = { id: crypto.randomUUID(), timestamp: Date.now(), data };
    const offline = !navigator.onLine;
    if (offline) localStorage.setItem(key, JSON.stringify([...readQueue(), entry]));
    else await send(entry);
    onSubmissionQueued?.(entry);
    return offline;
  }
  return <ContactForm isVisible={isVisible} onClose={onClose} onSubmit={submit} />;
}
