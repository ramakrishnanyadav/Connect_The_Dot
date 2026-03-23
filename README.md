# Infrastructure Integration Challenge

A full-stack infrastructure deployment demonstrating production-grade container orchestration, API design, robust storage, and system observability.

## Architecture

- **Nginx**: Edge proxy routing `/api/*` to backend, `/storage/*` to MinIO, and serving the React SPA. Handles rate limiting and security headers.
- **Node.js / Express Backend**: REST JSON API handling metadata, file uploads (`POST /api/upload-file`), and file resolution (`GET /api/get-file`). Connects to MongoDB and MinIO. Exposes `/api/metrics`.
- **MongoDB**: Primary document store for metadata.
- **MinIO**: S3-compatible object store for file uploads.
- **React + Vite Frontend**: Operational dashboard (not a product UI) built with minimal dependencies to expose system health, metadata, and async file uploads.
- **Prometheus + Grafana**: *Optional* observability stack. Disabled by default to respect simplicity and cost constraints. Scrapes node runtime and HTTP histogram metrics when manually activated.

> **Note on Simplicity**: This project is built strictly to the challenge constraints. Advanced features like the observability stack are strictly opt-in (via Docker profiles) to respect minimum viable complexity. The UI is designed solely as a functional operational verification surface.

## 🚀 Quick Start (Running the Project)

This project runs entirely inside Docker. You only need `docker` and `docker compose` installed.

1. **Configure Environment:**
   A `.env.example` file is provided. You can just copy it to `.env`:
   ```bash
   cp .env.example .env
   ```

2. **Boot the Infrastructure:**
   Use the provided Makefile or Docker directly:
   ```bash
   make up
   # OR: docker compose up -d --build
   ```
   *System will pull necessary images and be ready in ~20-30 seconds.*

3. **Access the Application:**
   Open your browser to the central Nginx gateway:
   - **Operational Dashboard**: [http://localhost](http://localhost) (The sleek new UI)
   - **MinIO Console (Storage)**: [http://localhost:9001](http://localhost:9001)

4. **Shutting Down:**
   To stop all services and remove the containers cleanly:
   ```bash
   make down
   # OR: docker compose down -v
   ```

*(Optional)* To start the observability stack (Prometheus + Grafana):
```bash
make monitoring-up
```

## Development
To enable hot-reloading for frontend and backend:
Ensure `docker-compose.override.yml` is present. Run `docker compose up --build`. This replaces the production multi-stage targets with `--watch` mode targets and bind-mounts the `src/` directories.

## Testing
Wait for containers to turn healthy, then run:
```bash
make test
```
*All endpoints validated sequentially.* This runs `scripts/test.sh`, which exercises the health endpoint, creates/reads/deletes metadata, and uploads a dummy file to MinIO, exiting 1 only if a scenario fails.

## Explicit Failure Behaviours

The system treats fault-tolerance natively:
- **If MongoDB is unavailable**: The Backend retries connection with exponential backoff (2s, 4s, 8s...). During downtime, hitting the API directly returns `503 Service Unavailable`.
- **If MinIO is unavailable**: Upload endpoints fail gracefully with a `500` error, but existing metadata remains accessible via Mongo.
- **If the Backend crashes**: Nginx immediately returns `502 Bad Gateway`, and the Docker-native healthcheck marks the service unhealthy.
