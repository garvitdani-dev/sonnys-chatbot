# Deploy the chatbot on Vercel

Import this project at its root directory into Vercel. The included `vercel.json` runs `npm run build`, serves the Vite output from `dist`, and deploys `/api/chat`, `/api/health`, and `/api/skills` as Node functions. No separate backend service is required.

Set `OPENAI_API_KEY` in **Project Settings → Environment Variables** for each environment you deploy. Keep the key server-side. The committed `server/data/embeddings_cache.json` lets the function load its knowledge base without embedding every document on each cold start; if source documents change, run `npm run kb:build` locally and refresh the cache before deploying.

After deployment, open `https://YOUR-PROJECT.vercel.app/api/health`. `ready` and `configured` should both be `true`, and the skill and product counts should be positive. Open `https://YOUR-PROJECT.vercel.app/embed-demo.html` to check the chat button and send a question. Then add this tag to each external website:

```html
<script src="https://YOUR-PROJECT.vercel.app/sonnys-chat.js" defer></script>
```

The script uses `/api/chat` on its own domain and sends product links to that domain by default. If the shop is hosted elsewhere, add `data-shop-url="https://YOUR-SHOP-DOMAIN/"` to the script tag. If your website uses Content Security Policy, allow the Vercel domain in `script-src` and `connect-src`, or provide a valid nonce on the script tag for the widget styles.

Run `npm run verify:vercel` after `npm run build` for a local check of the API, cache, CORS, and embed asset. That check stubs OpenAI calls; sending a live question after deployment verifies your configured API key and network access.
