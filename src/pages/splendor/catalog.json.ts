import { CARDS, NOBLES } from '../../splendor/data';

// Generate the server's rule data from the very same rows used by the browser.
export function GET() {
  return Response.json({ cards: CARDS, nobles: NOBLES });
}
