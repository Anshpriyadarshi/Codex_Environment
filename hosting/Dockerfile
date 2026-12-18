FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package*.json ./
RUN --mount=type=secret,id=ca,target=/etc/ssl/certs/ca-certificates.crt NODE_USE_SYSTEM_CA=1 npm ci --no-audit --no-fund
COPY src src
COPY motion motion
COPY parkpilot parkpilot
RUN npm run build

FROM odoo:18.0
COPY --chown=odoo:odoo --from=build /build/parkpilot /mnt/extra-addons/parkpilot
COPY --chown=odoo:odoo hosting/start.py /opt/start.py
ENTRYPOINT ["python3", "/opt/start.py"]
