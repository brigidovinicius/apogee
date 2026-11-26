FROM rust:1.100-bookworm AS build
ARG FIRECRAWL_REV=68291b7a8c27d60b848a58f26e271be808912735
ENV CARGO_NET_GIT_FETCH_WITH_CLI=true CARGO_BUILD_JOBS=1
ENV CARGO_PROFILE_RELEASE_LTO=false CARGO_PROFILE_RELEASE_CODEGEN_UNITS=8 CARGO_PROFILE_RELEASE_OPT_LEVEL=2
WORKDIR /src
RUN git init && git remote add origin https://github.com/firecrawl/firecrawl.git \
    && git sparse-checkout init --cone \
    && git sparse-checkout set apps/local apps/api/native \
    && git fetch --depth 1 origin "$FIRECRAWL_REV" \
    && git checkout --detach FETCH_HEAD \
    && test "$(git rev-parse HEAD)" = "$FIRECRAWL_REV"
COPY browser-scope.patch /tmp/browser-scope.patch
RUN git apply /tmp/browser-scope.patch \
    && cargo build --locked --release --manifest-path apps/local/Cargo.toml --bin firecrawl-local
COPY browser-response.patch /tmp/browser-response.patch
RUN git apply /tmp/browser-response.patch && cargo build --locked --release --manifest-path apps/local/Cargo.toml --bin firecrawl-local

FROM node:22-bookworm-slim
ARG FIRECRAWL_REV=68291b7a8c27d60b848a58f26e271be808912735
LABEL org.opencontainers.image.source="https://github.com/firecrawl/firecrawl" \
      org.opencontainers.image.revision="$FIRECRAWL_REV" \
      org.opencontainers.image.licenses="AGPL-3.0"
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates chromium chromium-sandbox fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/apps/local/target/release/firecrawl-local /usr/local/bin/firecrawl-local
COPY --from=build /src/LICENSE /usr/share/doc/firecrawl-local/LICENSE
WORKDIR /app
COPY --chmod=0444 server.mjs sources.json ./
USER node
EXPOSE 3002
CMD ["node", "server.mjs"]
