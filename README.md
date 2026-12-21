# Pockit

Pockit is a multi-account personal budgeting and savings-goals app. Its
Netlify Functions API stores registered users' data in MongoDB. **Instant Demo
Login** remains available and stores its sample workspace locally.

## Requirements

- Node.js 22.13.0 or newer
- npm
- MongoDB Atlas (or another MongoDB deployment reachable by Netlify)

## Configure MongoDB

1. Copy `.env.example` to `.env` for local development.
2. Set `MONGODB_URI` to the MongoDB connection string, `MONGODB_DB_NAME` to
   the database name, and `JWT_SECRET` to a random secret of at least 32
   characters.
3. Allow the local machine and deployed Netlify environment to reach the
   MongoDB deployment. Do not commit `.env` or expose these values as
   `VITE_*` variables.

Generate a signing secret locally with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Run locally

```sh
npm install
npm run dev
```

`npm run dev` uses Netlify Dev so the Vite app and Functions API share the
same origin. Set the `.env` values to enable registration and MongoDB-backed
sign-in. Demo Login can be used without MongoDB.

## Data model

The API creates the required indexes and scopes every record to the
authenticated MongoDB user:

- `users`: unique normalized email, password hash, creation metadata, and UI
  preferences.
- `accounts`: separate income accounts with their display order and defaults.
- `budgets`: one document per account/month, including income, categories,
  dated supplemental-income entries, allocation percentages, and itemized
  expenses. Goal contributions are linked to expense items in the `Goals`
  category so they reduce the same month's surplus and appear in statements.
- `goal_sections`: goal sections and progressive contributions per account.

Passwords are hashed with bcrypt. Auth sessions use a signed, seven-day
HttpOnly, SameSite cookie; the MongoDB URI and signing secret remain server
side. Demo data remains in browser `localStorage`.

## Build and preview

```sh
npm run build
npm run preview
```

The static site is written to `dist/`. Netlify deploys the Functions from
`netlify/functions/` alongside the static site.

## Deploy to Netlify

1. Import the project into Netlify. The build command is `npm run build` and
   the publish directory is `dist` (configured in `netlify.toml`).
2. In **Site configuration → Environment variables**, set `MONGODB_URI`,
   `MONGODB_DB_NAME`, and `JWT_SECRET`. Keep these values private and available
   to Functions at runtime.
3. Deploy. `public/_redirects` routes `/api/*` to the Functions API and
   provides the SPA fallback for `/dashboard` and `/goals`.

`vercel.json` still provides the static SPA rewrite, but the MongoDB API in
this project is implemented as Netlify Functions.

## Project structure

- `src/app.js` contains the prototype's budgeting, analytics, and goal flows.
- `src/components/` contains routing, feedback, icons, and theme controls.
- `src/context/` holds shared in-memory state.
- `src/services/storageService.js` switches between MongoDB-backed accounts
  and the local demo workspace.
- `netlify/functions/` contains the authenticated API and MongoDB access.
- `src/styles.css` is compiled by Tailwind/PostCSS at build time.
