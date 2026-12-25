# One process serves the API, the keeper and the built web app. See "Hosting it" in the README.
FROM node:22-slim
WORKDIR /app
COPY . .
# The server runs through tsx, a dev dependency, so they all stay.
RUN npm ci && npm run build
ENV HOST=0.0.0.0
CMD ["npm", "start"]
