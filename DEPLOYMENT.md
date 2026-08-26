# Production Deployment & Operations Runbook

This guide covers deploying **Khui AI** on modern cloud platforms (Vercel, Docker, and Self-Hosted Linux VPS).

---

## ☁️ Option 1: Vercel + PostgreSQL (Recommended)

Vercel provides the ideal environment for Next.js 14 Server Components and Edge Streaming.

### Step-by-Step Instructions:

1. **Provision PostgreSQL Database:**
   - Create a serverless PostgreSQL database on [Neon](https://neon.tech), [Supabase](https://supabase.com), or AWS RDS.
   - Obtain the connection string: `postgresql://user:password@ep-host.region.neon.tech/khuiai?sslmode=require`

2. **Update Prisma Schema for PostgreSQL:**
   In `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

3. **Deploy to Vercel:**
   - Push your code to GitHub.
   - Import the repository on [Vercel](https://vercel.com).
   - Set Environment Variables:
     - `DATABASE_URL` = (Your PostgreSQL URI)
     - `JWT_SECRET` = (Generate a 64-char base64 string)
     - `OPENAI_API_KEY` = (Your LLM provider key)
     - `AI_MODEL` = `gpt-4o-mini` (or your preferred model)
     - `NEXT_PUBLIC_APP_URL` = `https://your-domain.com`

4. **Build Command:**
   ```bash
   npx prisma db push && npm run db:seed && npm run db:seed:site && next build
   ```

---

## 🐳 Option 2: Docker & Docker Compose

### 1. Dockerfile
Create or use the existing `Dockerfile`:

```dockerfile
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000
CMD ["node", "server.js"]
```

### 2. Run Container
```bash
docker build -t khuiai:latest .
docker run -d -p 3000:3000 --env-file .env.production --name khuiai khuiai:latest
```

---

## 🖥️ Option 3: VPS Linux Server with PM2 & Nginx

### 1. Setup Node.js & PM2
```bash
# Install Node.js 20 & PM2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### 2. Clone & Build
```bash
git clone https://github.com/Gubbitkeytoday/khuiai-fullstack.git /var/www/khuiai
cd /var/www/khuiai
npm ci
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run db:seed:site
npm run build
```

### 3. Launch via PM2
```bash
pm2 start npm --name "khuiai" -- start
pm2 save
pm2 startup
```

### 4. Nginx Reverse Proxy Configuration
```nginx
server {
    listen 80;
    server_name khuiai.com www.khuiai.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name khuiai.com www.khuiai.com;

    ssl_certificate /etc/letsencrypt/live/khuiai.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/khuiai.com/privkey.pem;

    # Enable SSE Streaming Buffering Disabling
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # Critical for SSE Real-time Streaming
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
```

---

## 🔍 Post-Deployment Verification

- [ ] Verify root endpoint loads: `curl -I https://your-domain.com`
- [ ] Test SSE chat streaming response on `/api/conversations/[id]/messages`
- [ ] Ensure database migrations and multi-stage seeders executed without errors
- [ ] Confirm Web Speech API synthesizes audio on supported desktop and mobile browsers
