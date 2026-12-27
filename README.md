# Rounds

Rounds plans field sales visits. It finds businesses around your office, scores
them, and gives each sales rep a route for every working day.

It started as a hackathon project and is not production ready: it has no
sign-in. Read [SECURITY.md](SECURITY.md) before you deploy it.

## What it does

- **Leads:** finds wholesalers and suppliers with Google Places and scores each one high, medium or low, with the reasons.
- **Plans:** schedules a week or a month for several reps, using opening hours, travel time and shift length.
- **Itinerary:** gives each rep a phone page with stops in order, calling, maps and visit outcomes.
- **Follow-ups:** books a return to a lead on a later day.
- **Re-planning:** rebuilds the remaining days after visits are done, skipped or refused.

## Run it locally

You need Node.js 24, a MongoDB replica set (the MongoDB Atlas free tier works) and
a Google Maps Platform key with the Places API (New) enabled.

```bash
npm install
cp .env.example .env   # then fill in both values
npm run db:push
npm run dev
```

| Variable | Used for |
|---|---|
| `DATABASE_URL` | MongoDB connection string, including the database name |
| `GOOGLE_API_KEY` | Finding leads. Google bills these searches beyond its free allowance |

The office location, search radius and shift rules are in
[`src/lib/config.ts`](src/lib/config.ts). A new database has no leads, so start
with "Find more leads" on the Leads screen.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Builds for production. Reads the database |
| `npm run typecheck` | Checks types |
| `npm run lint` | Runs ESLint |
| `npm test` | Runs the tests |
| `npm run db:push` | Applies the Prisma schema to the database |

## How planning works

The planner splits leads between reps by direction from the office, drafts the
whole period at once, then keeps improving it by removing and reinserting groups
of visits. The result is a strong plan, not a proven best one. Travel time is an
estimate from grid distance, not live traffic. The code is in
[`src/lib/engine`](src/lib/engine).

## Data

The repository contains no business data. Leads come from Google Places, and
[Google's terms](https://cloud.google.com/maps-platform/terms) limit how long that
data may be stored. Maps use [OpenStreetMap](https://www.openstreetmap.org/copyright)
tiles, and road paths come from the public [OSRM](https://project-osrm.org) server.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems [privately](SECURITY.md).

## License

[MIT](LICENSE)
