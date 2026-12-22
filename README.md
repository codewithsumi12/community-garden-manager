# Community Garden Manager

A walking skeleton for a community garden: it proves end-to-end connectivity
between the React frontend and the backend API, with garden plots as the
working data. Staff sign in with Google, see every plot with its gardener,
crop and status, add new plots, update planting status and remove plots.
All data is stored in a real database, so it stays saved between visits.

## How to use

1. Open the live site and click **Sign in with Google**.
2. The header shows the backend connection status; the hero section shows
   live counts (total, available, planted/growing, ready to harvest).
3. **Add a Plot** — plot code (e.g. `A-01`) and size are required; gardener,
   crop and status are optional. Missing or invalid fields are highlighted
   in red and the form is not submitted. Duplicate plot codes are rejected.
4. **All Plots** — search by code, gardener or crop. An empty result shows
   "No data found".
5. Change a plot's status from its card (Available → Planted → Growing →
   Ready to Harvest), or remove the plot with **Remove**.
6. Filter plots by status using the chips, and search by code, gardener
   or crop.
7. **Watering tracker** — every planted plot shows when it was last
   watered; plots due for watering are counted in the header and marked
   "Due now". Click **Water** to record watering.
8. **Harvest log** — record each harvest (plot + quantity in kg); the
   total harvest and recent entries are shown on the dashboard.

## Architecture

```
React frontend (Vite)
        │  fetch /api/*
        ▼
Backend API
  ├─ Deployed: Cloudflare Pages Functions + D1 database (garden-db)
  └─ Local dev: Express server in backend/ (same routes)
        │
        ▼
   plots table
```

- `GET /api/health` — public health check (status, database, time). The
  frontend uses it to show the connection indicator.
- `GET /api/plots` — list plots (staff login required).
- `POST /api/plots` — create a plot (staff login required).
- `PATCH /api/plots/:id` — update gardener, crop or status.
- `DELETE /api/plots/:id` — remove a plot.
- `POST /api/plots/:id/water` — mark a plot as watered now.
- `GET /api/harvests` — recent harvest records.
- `POST /api/harvests` — record a harvest (plot + quantity in kg).

Staff endpoints verify the Firebase ID token sent by the frontend; requests
without a valid login return `401`.

## Data model

`plots(id, code, gardener, crop, size_sqft, status, created_at)` — status is
one of `available`, `planted`, `growing`, `ready`. Plot codes are unique.

## Run locally

Frontend:

```bash
npm install
npm run dev
```

Express backend (local development):

```bash
cd backend
npm install
npm start        # http://localhost:4000
```

## Tech stack

- React + Vite, plain CSS (monochromatic corporate design, 16px/32px spacing)
- Express backend for local development (`backend/server.js`)
- Cloudflare Pages + Pages Functions + D1 for the deployed site
- Firebase Authentication (Google sign-in) for staff access

## Notes

- Inputs are sanitized against XSS before storage, on both frontend and
  backend.
- Interactive elements have ARIA labels and are keyboard navigable.
- A simulated analytics ping is logged on primary actions:
  `[Analytics] User interacted with Walking Skeleton`.
