MRMS

This repository contains the MRMS frontend (single-file demo) and the `mrms-backend` Node/Express API.


Quick dev using Docker Compose:

```bash
# from repo root
docker compose up --build

# API will be available at http://localhost:4000
# Health: http://localhost:4000/api/health
```

Run the frontend demo and backend locally:

```bash
# install frontend deps
npm install

# start the React single-file demo
npm run dev
```

Then open `http://localhost:5173` in your browser.

Run the backend separately in another terminal:

```bash
cd mrms-backend
npm install
npm run dev
```

The backend will be available at `http://localhost:4000` and health-checkable at `http://localhost:4000/api/health`.

Environment defaults in `docker-compose.yml` are for local development only — update `JWT_SECRET` and other secrets before using in shared environments. The backend Dockerfile uses a multi-stage build and runs the app as a non-root user for better security.
