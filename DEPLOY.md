# WhatsApp Analyzer - Deployment Guide

## Quick Deploy Steps

### Step 1: Deploy Python NLP Service to Railway

Open your terminal and run:

```bash
# Login to Railway (opens browser)
railway login

# Navigate to python-api directory
cd /Users/elieschulman/whatsapp-analyzer/python-api

# Initialize a new Railway project
railway init

# Select "Empty Project" when prompted
# Name it: whatsapp-nlp

# Deploy
railway up

# Get the public URL
railway domain
```

After deployment, copy the Railway URL (e.g., `https://whatsapp-nlp-production.up.railway.app`)

### Step 2: Set Up Supabase

1. Go to https://supabase.com and create a new project
2. Once created, go to SQL Editor and run the schema:

```sql
-- Copy from lib/db/schema.sql
```

3. Get your credentials from Settings > API:
   - Project URL: `https://xxx.supabase.co`
   - Anon Key: `eyJ...`
   - Service Role Key: `eyJ...`

### Step 3: Deploy to Vercel

```bash
cd /Users/elieschulman/whatsapp-analyzer

# Commit all changes
git add -A
git commit -m "Add Python NLP, visualizations, and exports"

# Deploy to Vercel
vercel --prod
```

### Step 4: Configure Environment Variables in Vercel

Go to your Vercel project settings > Environment Variables and add:

```
PYTHON_SERVICE_URL=https://your-railway-url.up.railway.app
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
OPENAI_API_KEY=sk-... (optional)
```

### Step 5: Verify Deployment

1. Visit your Vercel URL
2. Upload a WhatsApp chat export
3. Check that NLP insights appear (if Python service is running)
4. Test the visualizations tab
5. Try exporting to different formats

## Troubleshooting

### Python service not responding
- Check Railway logs: `railway logs`
- Ensure the health endpoint works: `curl https://your-railway-url/health`

### Supabase connection issues
- Verify API keys are correct
- Check that schema was applied in SQL Editor

### Charts not showing
- Open browser console for errors
- Ensure Chart.js CDN is loading

## Local Development

```bash
# Terminal 1: Run Python service
cd python-api
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2: Run Node.js server
cd /Users/elieschulman/whatsapp-analyzer
npm run dev
```
