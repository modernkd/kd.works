import { useState, useEffect } from 'react';
import { notesRequest } from '../../lib/notes';
import StickyNotes from './StickyNotes';
import type { QueuedSubmission } from '../../types';

interface Note {
  id: number;
  name: string;
  title: string;
  message: string;
  created_at: string;
  status: string;
}

interface StickyNotesWrapperProps {
  isDarkMode?: boolean;
  notes?: Note[];
  onNotesChange?: (notes: Note[]) => void;
  queuedSubmissions?: QueuedSubmission[];
}

export default function StickyNotesWrapper({
  isDarkMode = false,
  notes: initialNotes = [],
  queuedSubmissions = [],
}: StickyNotesWrapperProps) {
  const [notes, setNotes] = useState<Note[]>(initialNotes);

  useEffect(() => {
    const controller = new AbortController();
    notesRequest('/notes', { signal: controller.signal })
      .then((response) => response.json())
      .then((items: Note[]) => {
        if (!controller.signal.aborted) setNotes(items);
      })
      .catch(() => {
        /* Keep locally queued notes visible offline. */
      });
    return () => controller.abort();
  }, []);

  const pending = queuedSubmissions.map(({ data, timestamp }, index) => ({
    id: -1 - index,
    name: data.name,
    title: data.title,
    message: data.message,
    created_at: new Date(timestamp).toISOString(),
    status: 'pending',
  }));
  return <StickyNotes isDarkMode={isDarkMode} notes={[...pending, ...notes]} />;
}
