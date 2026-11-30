# Standalone Sonny's chatbot backend

Deploy **only this `backend/` folder** as a Vercel project. Set Vercel's Root Directory to `backend`; the rest of the website is not required. Include `knowledge/data/catalog_search_index.json` and `knowledge/data/catalog_snapshot_manifest.json` in the Git commit or uploaded backend folder. They are not Git-ignored. The deployed script URL remains `https://sonnys-chatbot.vercel.app/sonnys-chat.js` when deployed to the existing project.

## Configuration

Set these environment variables in Vercel Project Settings → Environment Variables for Production:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | GPT-6 Luna answers and query/skill embeddings |
| `BIGCOMMERCE_STORE_HASH` | BigCommerce store identifier |
| `BIGCOMMERCE_AUTH_TOKEN` | BigCommerce Catalog API credential |
| `SHOP_URL` | Product-page origin, e.g. `https://sandboxshop.sonnysdirect.com/` |
| `CRON_SECRET` | Secret that protects `/api/sync`; Vercel supplies it as a Bearer token |

Create and connect a **private Vercel Blob store** in the same Vercel project. Vercel supplies `BLOB_STORE_ID` and its rotating OIDC credential automatically. If you use a static Blob credential instead, set `BLOB_READ_WRITE_TOKEN` as an environment variable. No credentials belong in source code or a committed `.env` file. For local development, copy `.env.example` to `.env` and fill it in; `.env` is git-ignored.

The BigCommerce token pasted in chat should be rotated after configuration because it has been exposed outside the Vercel environment.

## Catalog refresh

`knowledge/data/catalog_search_index.json` is a bundled catalog snapshot built from the full product and metafield sync. It contains 8,399 visible products with valid custom URLs and is loaded immediately after deployment, so SKU, name, and part searches work before the first server refresh. `knowledge/data/catalog_snapshot_manifest.json` records when the snapshot was generated. `/api/health` reports `catalogSource: "bundled"` until a newer live refresh is loaded, then `"live"`.

`/api/sync` fetches every page of BigCommerce products, product metafields, and categories (250 per page), joins metafields by `resource_id = product.id`, and stores the raw data and search index in private Blob storage. For parent products without a positive base price, it also requests variant prices. The search index contains visible products with valid `custom_url.url` values. Product cards use that exact path on `SHOP_URL`; no product slug is synthesized. Variant SKUs and variant specifications are searchable through their parent product. Zero and missing prices display as "Price unavailable"; products with varying variant prices display "From $...".

The full raw product and metafield JSON files are intentionally kept out of Git because they total tens of megabytes and may contain fields unrelated to public product search. A local `npm run sync` writes them to ignored `catalog-data/` for inspection; on Vercel the same files are stored in the private Blob store. Commit the product-search-ready snapshot files with the backend source.

No scheduled Vercel cron sync is configured. Product search reads directly from the bundled snapshot (`knowledge/data/catalog_search_index.json` and `knowledge/data/catalog_snapshot_manifest.json`) in deployed environments. To refresh catalog data on demand from BigCommerce, configure `backend/.env` and run `npm run sync` locally from `backend/`; this updates `catalog-data/` and copies the ready search snapshot into `knowledge/data/` for commit and deployment.

Product search works from the bundled snapshot as soon as you deploy. After connecting Blob storage and setting the environment variables, start the first live sync rather than waiting for the next scheduled run:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://sonnys-chatbot.vercel.app/api/sync
```

To refresh immediately even when the catalog is less than 48 hours old, call `/api/sync?force=1` with the same Bearer secret.

Check `https://sonnys-chatbot.vercel.app/api/health` for `catalogSource`, `catalogProducts`, `catalogMetafields`, `productsIndexed`, and `catalogUpdatedAt`. If the sync is incomplete, `/api/sync` returns an error and the bundled or previous complete catalog remains available. Without BigCommerce and Blob configuration, the bundled snapshot continues to answer product queries but cannot refresh automatically.

## Chat widget

Add this to each website:

```html
<script src="https://sonnys-chatbot.vercel.app/sonnys-chat.js" defer></script>
```

The script displays the chat icon and sends requests to the standalone backend. The answer model is `gpt-6-luna`. Product retrieval uses current BigCommerce names, category names, SKUs, specifications, attribute metafields, and variant data. Catalog-grounded matching handles spelling errors, sizes, and combined specifications and returns up to 10 relevant products. GPT writes the conversational answer but cannot add unverified product cards. Skill and query embeddings use `text-embedding-3-small`; the 8,000+ products are not re-embedded on every 48-hour refresh.

## Local checks

From `backend/`, run `npm ci`, `npm test`, and `npm run sync`. `npm test` mocks network responses and checks the API, pagination, join, persistence, and product links without using billable APIs. `npm run sync` needs the BigCommerce variables and `SHOP_URL`; it writes ignored JSON files to `catalog-data/`. Run `npm start` to serve locally on port 3001.
