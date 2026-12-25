FROM node:24-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend ./
RUN npm run build

FROM python:3.13-slim AS build
WORKDIR /src
COPY pyproject.toml README.md ./
COPY src ./src
RUN python -m venv --without-pip /venv && pip --python /venv/bin/python install --no-cache-dir .

FROM python:3.13-slim
ENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1 FRONTEND_DIR=/app/frontend
WORKDIR /app
# The app does not need pip, and the libraries inside pip have known vulnerabilities.
RUN pip uninstall --yes pip
COPY --from=build /venv /venv
COPY alembic.ini ./
COPY alembic ./alembic
COPY --from=frontend /src/dist ./frontend
USER 10001:10001
EXPOSE 8000 9100
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/api/v1/ready', timeout=2)"]
CMD ["apisentinel", "serve"]
