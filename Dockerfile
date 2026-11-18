# Ảnh chạy app: Node 22. docker compose up tự build, không cần chạy tay.
FROM node:22-alpine

WORKDIR /app
ENV TZ=Asia/Ho_Chi_Minh

# Cài thư viện trước (tận dụng cache khi chỉ sửa code), gồm cả devDependencies để build Tailwind
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build:css && npm prune --omit=dev

ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "docker/khoi-dong.sh"]
