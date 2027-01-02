import { duel } from '../../splendor/duelData';
import { CARDS, NOBLES, variants } from '../../splendor/data';
import { forgery } from '../../splendor/forgersData';

// Generate the server's rule data from the very same rows used by the browser.
export function GET() {
  return Response.json({
    cards: CARDS,
    nobles: NOBLES,
    variants: { ...variants, duel, forgers: forgery },
  });
}
