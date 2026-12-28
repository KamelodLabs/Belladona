/** The names a new matter is checked against before it is opened. */
export type ConflictQuery = {
  client: string;
  counterparty: string;
  /** Other parties, separated by `;`. */
  related: string;
};
