# thai-makhos

**หมากฮอสไทย** — Thai checkers (Makhos) in the browser. Play against the computer or against other people online, with chat, reactions, coins and a skin shop.

## Features

### Against the computer

Three levels, computed in a Web Worker so the board stays responsive:

| Level | How it plays |
|---|---|
| Easy | Picks a random legal move |
| Medium | Searches 3 moves ahead and sometimes picks one of its top three moves |
| Hard | Alpha-beta search with iterative deepening, up to about 1.2 seconds per move |

### Online

- Quick match, or create a room (open, or locked with a code)
- Browse open rooms, or invite a friend with a link
- In-game chat, emoji reactions and gestures
- See which piece your opponent is holding, a "thinking…" indicator, draw offers and rematches

### Coins and shop

- Earn coins from online games (win, draw or loss), games against the computer and a daily bonus
- Spend them on board and piece skins, colours and move effects

## Tech stack

| Part | Technology |
|---|---|
| Client | [Svelte 5](https://svelte.dev/), TypeScript, [Vite](https://vite.dev/) |
| Server | [Cloudflare Workers](https://developers.cloudflare.com/workers/) |
| Rooms and lobby | Durable Objects over WebSockets |
| Players, wallet and shop | Cloudflare D1 (SQLite) |
| Tests | [Vitest](https://vitest.dev/) with the Cloudflare Workers pool |

Players are anonymous: the server issues a random token, and only its SHA-256 hash is stored.

## Getting started

```bash
npm install
npm run db:local   # create the local D1 database
npm run build      # build the client into dist/
npm run api        # start the Worker (serves the API and dist/) on http://localhost:8790
```

For client-only development, run `npm run dev`.

## Tests and checks

```bash
npm test        # 189 tests: rules, AI, coins, protocol, rooms, wallet and API
npm run check   # svelte-check
```

## Project structure

```
shared/       # Game rules, AI, coin rules, shop catalog and the client–server protocol
src/          # Svelte client: board, menus, lobby, online table, chat and shop
worker/       # Cloudflare Worker: API, auth, wallet, Room and Lobby Durable Objects
migrations/   # D1 schema for players and the shop
```
