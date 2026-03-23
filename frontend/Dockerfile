# ── Stage 1: builder ────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

# ── Stage 2: production (nginx static serve) ─────────────────────────────────
FROM nginx:1.25-alpine

# Remove default config; we serve via the parent nginx proxy
RUN rm /etc/nginx/conf.d/default.conf

# Copy dist from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Minimal nginx config: serve SPA, handle client-side routing
RUN printf 'server {\n\
    listen 80;\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
    location / {\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
    location /health {\n\
        return 200 "ok";\n\
        add_header Content-Type text/plain;\n\
    }\n\
}\n' > /etc/nginx/conf.d/spa.conf

# Secure the container by running Nginx as non-root
RUN chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx /var/log/nginx /etc/nginx/conf.d /run
USER nginx

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
