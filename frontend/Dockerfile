# Stage 1: Build the React Application
FROM node:20-slim AS build

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Stage 2: Serve the build static assets via Nginx
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration if needed, otherwise fallback to default Nginx setup
# Expose Port 80 for web traffic
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
