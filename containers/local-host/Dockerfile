FROM oven/bun:1.4.4-debian
USER root
RUN apt-get update && apt-get install -y --no-install-recommends redis-server chromium ca-certificates fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
WORKDIR /repo
COPY bun.lock package.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api ./apps/api
COPY packages ./packages
RUN bun install --frozen-lockfile --filter '@vkara/api' && chown -R bun:bun /repo/apps/api
COPY containers/local-host/controller.mjs ./containers/local-host/
ENV PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
USER bun
CMD ["bun", "containers/local-host/controller.mjs"]
