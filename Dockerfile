# Çıktı düz dosyalar olduğu için derleme her mimaride aynı, yalnızca bir kez çalışır.
FROM --platform=$BUILDPLATFORM node:22-alpine AS derle
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
LABEL org.opencontainers.image.source="https://github.com/JagerStudios/ODDA" \
      org.opencontainers.image.title="ODDA" \
      org.opencontainers.image.description="Tarayıcıda çalışan 3D oda planlayıcısı" \
      org.opencontainers.image.licenses="MIT"
COPY --from=derle /app/dist /usr/share/nginx/html
EXPOSE 8080
