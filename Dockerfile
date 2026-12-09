# Ambiente de teste/homologação local (REC-023). Não é imagem de produção.
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# Valores fictícios: em AUTH_MODE=local o login não usa Firebase.
ARG VITE_API_BASE_URL=http://localhost:3000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_FIREBASE_API_KEY=teste-local \
    VITE_FIREBASE_AUTH_DOMAIN=localhost \
    VITE_FIREBASE_PROJECT_ID=teste-local \
    VITE_FIREBASE_STORAGE_BUCKET=teste-local \
    VITE_FIREBASE_MESSAGING_SENDER_ID=0 \
    VITE_FIREBASE_APP_ID=teste-local \
    VITE_PREMIUM_FOR_ALL_USERS=true
RUN npm run build
EXPOSE 5173
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173"]
