# Standalone Sonny's chatbot backend

Deploy **this `backend/` folder only** as a Vercel project. Set the Vercel project's **Root Directory** to `backend`. Its `vercel.json` deploys the `api/` handlers as Node functions, and Vercel serves `public/sonnys-chat.js` as a static file. No frontend build or parent project files are needed.

In Vercel Project Settings → Environment Variables, set `OPENAI_API_KEY` for the environments you use. Then deploy. The chatbot uses GPT-6 Luna (`gpt-6-luna`) for answers and `text-embedding-3-small` for retrieval. Optionally set `SHOP_URL` to the public URL of the website containing the product pages, such as `https://shop.example.com/`. This makes product links in API results absolute. Keep the API key on the server.

Once deployed, check `https://YOUR-BACKEND.vercel.app/api/health`. It should return `"ready": true`, positive `skillsLoaded` and `productsIndexed` counts, and cached embeddings. Visit the deployment root to see the chatbot running and copy the script tag. Add this tag to each website:

```html
<script src="https://YOUR-BACKEND.vercel.app/sonnys-chat.js" defer></script>
```

The script loads its UI and styles, then sends questions directly to `https://YOUR-BACKEND.vercel.app/api/chat`. The backend allows cross-origin requests. It returns model token usage for each request; the widget shows request input tokens beneath the visitor's message and output tokens beneath the answer. The input count covers the full request, including instructions and recent chat history; retrieval tokens are shown separately. If product pages are on a separate website, either set `SHOP_URL` on Vercel or add `data-shop-url="https://YOUR-SHOP-DOMAIN/"` to the script tag. The chat and knowledge base work without a shop URL; product cards need it to open the right website.

The widget uses the website's main content font, size, style, and letter spacing. To choose a specific font for a website, set `data-font-family="'Montserrat', sans-serif"` on its script tag.

For local development, run `npm ci` and `npm start` from `backend/`. Set `OPENAI_API_KEY` in a local `.env` file or your shell. The server listens on `PORT` or port 3001. Run `npm test` to check the API, script, cache, and cross-origin flow with mocked OpenAI responses. This test does not make billable OpenAI calls. A live question after deployment verifies your key and Vercel network access.
