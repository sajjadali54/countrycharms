# Step 1: build the React app
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The site is served from "/", and nginx passes /api on to the backend
ENV PUBLIC_URL=/ REACT_APP_API_URL=/api
RUN npm run build

# Step 2: keep only the finished files and a small web server
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
