FROM node:22-slim AS build
WORKDIR /app
ARG VITE_API_BASE
ARG VITE_SHARE_URL
ENV VITE_API_BASE=$VITE_API_BASE VITE_SHARE_URL=$VITE_SHARE_URL
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# SPA fallback so client-side routes (e.g. /brain/:hash) work on refresh
RUN printf 'server { listen 80; root /usr/share/nginx/html; location / { try_files $uri /index.html; } }' > /etc/nginx/conf.d/default.conf
EXPOSE 80
