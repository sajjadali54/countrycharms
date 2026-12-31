FROM node:22-alpine
WORKDIR /app

# Copied first, so Docker reuses the installed packages until these files change
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .
# The uploads volume takes its owner from this folder
RUN install -d -o node -g node uploads

# Run as a normal user instead of root
USER node
EXPOSE 5000
CMD ["node", "server.js"]
