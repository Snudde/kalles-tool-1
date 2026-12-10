/** A note of the example API, as the API returns it. Shared by the server and the browser. */
export interface Note {
  id: string;
  text: string;
  /** The name of the user who wrote it, as the gateway vouched for them. */
  createdBy: string;
  createdAt: string;
}

export const MAX_NOTE_LENGTH = 200;
