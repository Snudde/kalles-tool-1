'use client';

import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { apiUrl } from '../lib/api-url';
import { MAX_NOTE_LENGTH, type Note } from '../lib/note';

const NOTES_URL = apiUrl('/api/example');

/** What the backend answered, in words a user understands. */
function describe(status: number): string {
  switch (status) {
    case 401:
      return '401: inte inloggad. Ladda om sidan.';
    case 403:
      return '403: backend nekade. Du saknar rollen som krävs.';
    case 400:
      return '400: anteckningen är tom eller för lång.';
    default:
      return `${status}: något gick fel.`;
  }
}

function useNotes() {
  const [notes, setNotes] = useState<readonly Note[]>([]);
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    const response = await fetch(NOTES_URL, { cache: 'no-store' });
    if (!response.ok) {
      setError(describe(response.status));
      return;
    }
    const body = (await response.json()) as { notes: Note[] };
    setNotes(body.notes);
    setError(undefined);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { notes, error, reload };
}

async function postNote(text: string): Promise<Response> {
  return fetch(NOTES_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

function NoteItems({ notes }: { notes: readonly Note[] }) {
  if (notes.length === 0) {
    return <p className="text-sm text-slate-500">Inga anteckningar än.</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {notes.map((note) => (
        <li key={note.id} className="py-2 text-sm">
          {/* Plain text in JSX is escaped by React. Never render user input as HTML. */}
          <p>{note.text}</p>
          <p className="text-xs text-slate-500">
            {note.createdBy}, {new Date(note.createdAt).toLocaleString('sv-SE')}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** The notes, for everyone with the user role. */
export function NoteList() {
  const { notes, error } = useNotes();
  return error === undefined ? <NoteItems notes={notes} /> : <p role="alert">{error}</p>;
}

/** The form and the notes, on the admin page. */
export function NoteManager() {
  const { notes, error, reload } = useNotes();
  const [text, setText] = useState('');
  const [result, setResult] = useState<string>();

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await postNote(text);
    if (response.ok) {
      setText('');
      setResult('Sparad.');
      await reload();
    } else {
      setResult(describe(response.status));
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={(event) => void submit(event)} className="flex gap-2">
        <label htmlFor="note" className="sr-only">
          Ny anteckning
        </label>
        <input
          id="note"
          value={text}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(event) => {
            setText(event.target.value);
          }}
          className="flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
          placeholder="Ny anteckning"
        />
        <button type="submit" className="rounded bg-slate-900 px-4 py-1.5 text-sm text-white">
          Lägg till
        </button>
      </form>
      {result !== undefined && <output className="block text-sm">{result}</output>}
      {error === undefined ? <NoteItems notes={notes} /> : <p role="alert">{error}</p>}
    </div>
  );
}

/**
 * For users without the admin role, who never see the form. Sends the same
 * request anyway, to show that the backend checks the role by itself.
 */
export function TryWithoutRole() {
  const [result, setResult] = useState<string>();
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          void postNote('Ett försök utan admin-rollen').then((response) => {
            setResult(describe(response.status));
          });
        }}
        className="rounded border border-slate-300 px-4 py-1.5 text-sm"
      >
        Försök lägga till ändå
      </button>
      {result !== undefined && <output className="block text-sm">{result}</output>}
    </div>
  );
}
