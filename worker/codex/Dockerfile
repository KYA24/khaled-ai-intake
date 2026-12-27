FROM node:22-bookworm
RUN npm install -g @openai/codex@0.155.1 && npm cache clean --force && install -d -o node -g node -m 0700 /home/node/.codex
COPY bridge.mjs /srv/codex-bridge.mjs
RUN chmod 0444 /srv/codex-bridge.mjs
USER node
ENV CODEX_HOME=/home/node/.codex CODEX_BINARY=/usr/local/bin/codex
WORKDIR /tmp
CMD ["node","/srv/codex-bridge.mjs"]
