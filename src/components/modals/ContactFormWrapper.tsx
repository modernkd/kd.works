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
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  // Older versions saved the form fields directly, without a retry ID.
  return saved.map((entry: QueuedSubmission | QueuedSubmission['data']) =>
    'data' in entry
      ? entry
      : {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          data: entry,
        }
  );
}

async function send(entry: QueuedSubmission) {
  await notesRequest('/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...entry.data, id: entry.id }),
  });
}

async function retry() {
  if (!navigator.onLine) return;
  const entries = readQueue();
  if (!entries.length) return;
  localStorage.setItem(key, JSON.stringify(entries));
  for (const entry of entries) {
    await send(entry);
    localStorage.setItem(key, JSON.stringify(readQueue().filter((item) => item.id !== entry.id)));
  }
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
