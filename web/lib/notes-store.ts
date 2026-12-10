import type { ToolboxUser } from '@foretag/toolbox-sdk';
import { MAX_NOTE_LENGTH, type Note } from './note';

/**
 * Example data for the example API, on the server only: short notes kept in
 * memory, so they are gone when the server restarts. Replace this with a real
 * store for real data.
 */
const MAX_NOTES = 50;

const notes: Note[] = [];

export function listNotes(): readonly Note[] {
  return notes;
}

/** The text of a new note from a request body, or undefined if the body is not valid. */
export function parseNewNote(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('text' in body)) {
    return undefined;
  }
  const { text } = body;
  if (typeof text !== 'string') {
    return undefined;
  }
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_NOTE_LENGTH ? trimmed : undefined;
}

export function addNote(text: string, user: ToolboxUser): Note {
  const note: Note = {
    id: crypto.randomUUID(),
    text,
    createdBy: user.name,
    createdAt: new Date().toISOString(),
  };
  notes.unshift(note);
  notes.length = Math.min(notes.length, MAX_NOTES);
  return note;
}
