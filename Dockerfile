# 1. Build the chat page into plain files.
FROM node:22-slim AS page
WORKDIR /web
COPY web/package.json web/pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY web/ ./
RUN pnpm build

# 2. The Python server, with the page inside it.
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13 /uv /bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --compile-bytecode
COPY *.py ./
COPY --from=page /web/out ./web/out
RUN useradd --no-create-home demo
USER demo
EXPOSE 8000
# No access log: it would record visitors' addresses.
CMD [".venv/bin/uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
