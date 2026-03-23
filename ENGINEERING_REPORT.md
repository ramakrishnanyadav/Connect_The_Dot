# ENGINEERING REPORT: InfraWatch Architecture RFC

## 1. Context
The `InfraWatch` system acts as a production-grade metadata and file storage dashboard application. It requires a robust, distributed microservice architecture capable of handling stateless API traffic, persistent document metadata, and binary file uploads while maintaining high observability and strict decoupling of storage layers.

## 2. Constraints
* The system must run entirely within Docker via `docker-compose`.
* Code must be lightweight and built for production without excessive external framework dependencies (e.g., no Redux or Tailwind on the frontend).
* External object storage endpoints must be abstracted so the frontend never communicates directly with internal Docker network IPs (resolving CORS and DNS split-horizon issues).
* The stack must implement self-healing healthchecks and automated metrics collection.

## 3. Options Considered
**Storage Abstraction:**
* *Option A:* Generate MinIO presigned URLs dynamically in the backend. (Rejected: Requires exposing MinIO heavily and injecting network-dependent hostnames that break between dev and production).
* *Option B:* Create a backend proxy route (e.g., `GET /api/files/:id`) that streams chunks from MinIO to the user. (Rejected: Unnecessary CPU/RAM load on the Node.js backend).
* *Option C:* Use an Edge Proxy (Nginx) to intercept a `/storage/` path and rewrite it directly to internal MinIO. (Selected).

## 4. Decision
We selected **Option C** (Edge Proxy Rewrite). The frontend dashboard communicates strictly with Nginx on port 80. The backend provides a decoupled `POST /api/upload-file` endpoint, and a `GET /api/get-file` endpoint explicitly satisfying the problem statement, which returns an absolute `/storage/bucket/key` URL. When the client fetches the URL, Nginx intercepts `/storage/`, strips the prefix, and streams directly from MinIO `9000` independently of the Node.js container, achieving zero-cost streaming logic.

## 5. Tradeoffs
* **Complexity:** Introducing an edge proxy adds configuration weight (`nginx.conf`) and requires maintaining specific `rewrite` and rate-limit contexts.
* **Storage Limits:** We bound in-memory parsing (`multer`) to 25MB to prevent the Node.js backend from crashing. Files larger than this would require direct-to-S3 signed URL uploads, which violates our network decoupling constraints, so we accepted the 25MB cap in this iteration.
* **TCP Connection Stability:** To prevent modern browsers from throwing `ERR_CONNECTION_ABORTED` during active uploads, Nginx is explicitly configured to buffer the request body (`proxy_request_buffering on;`). This prevents Node.js from rejecting invalid files (producing a TCP RST) before the browser finishes sending data, ensuring smooth 400 JSON responses at the cost of slight I/O overhead.

## 6. Failure Handling
* **Exact Failure Scenarios:**
  * *If MongoDB is unavailable:* Backend retries connection iteratively (2s, 4s, 8s). API returns `503` during total downtime without unhandled promise crashes.
  * *If MinIO is unavailable:* Upload endpoints fail gracefully with `500 Server Error`, but existing metadata remains cleanly accessible.
  * *If Backend fails:* Nginx instantly returns `502 Bad Gateway`, and the container's native healthcheck marks the service unhealthy.
* **Startup Ordering:** Docker compose `depends_on: { condition: service_healthy }` ensures Nginx waits for the frontend and backend, which in turn wait for Mongo and MinIO.
* **Service Resiliency:** The Node.js applications use exponential backoff (`Math.pow(2, attempt)`) on boot to reconnect to database/storage targets if they drop.
* **Metrics Cardinality:** The Prometheus middleware defaults to matching Express `req.route.path` rather than raw URLs, defaulting to `"unknown_route"` on 404s to avoid cardinality explosion under automated directory busting attacks.

## 7. Storage Access Control
* MinIO operates internally with `ROOT_USER` and `ROOT_PASS` injected securely via environment `.env` variables.
* The internal MinIO API port (9000) is never publicly exposed outside the `infra_net` bridge network. Nginx is the sole orchestrator of public read access.
* Write-access is strictly controlled by the Node.js backend `/api/upload-file` route which acts as the trusted client to MinIO.

## 8. FinOps Cost Table
*Comparison of a Self-Hosted deployment vs Managed Cloud deployment.*

| Component | Self-Hosted / VM (Hetzner/DO) | Managed AWS + Atlas | Notes / Tradeoffs |
|-----------|-------------------------------|---------------------|-------------------|
| Compute | ~$12/mo (2 vCPU, 4GB RAM) | ~$45/mo (ECS Fargate) | VM requires manual OS patching. Fargate scales instantly. |
| Database | Included in Compute | ~$15/mo (Atlas M10) | Self-hosted loses point-in-time recovery and automated backups. |
| Storage | Included in Compute | ~$5/mo (S3 Standard) | S3 gives 11x9s durability; self-hosted MinIO is single-node. |
| Edge / LB | Included in Compute | ~$20/mo (ALB) | Nginx is free; ALB provides automated SSL and auto-scaling. |
| **Total** | **~$12 / mo** | **~$85 / mo** | Self-hosted is 7x cheaper but carries massive operational debt. |

## 9. Scale Considerations
To scale this architecture to handle 10,000+ RPS:
* The Nginx proxy would need to be extracted to a managed Load Balancer or Kubernetes Ingress.
* The Node.js backend is stateless and can be horizontally scaled (`replicas: 5`) behind the proxy immediately.
* File uploads would need to transition from `multer.memoryStorage` to presigned client-direct S3 uploads (bypassing the Node.js bottleneck entirely) to prevent out-of-memory errors on large concurrent uploads.
