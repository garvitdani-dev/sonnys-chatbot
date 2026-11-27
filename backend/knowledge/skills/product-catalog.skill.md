---
skill_id: product-catalog
title: Product Catalog & Search Metadata
description: Finds current Sonny's Direct products by SKU, name, specifications, compatibility, price, and availability from the synced BigCommerce catalog.
triggers: product, part, sku, price, cost, buy, order, size, feet, ft, inch, in, color, blue, black, red, yellow, orange, green, motor, valve, hose, vacuum, pump, brush, chain, coupler, bushing, miter, mitter, grill, tire, wrap, omni, blower, regulator, compressor, stock, quote, hydraulic, electric
uses_product_index: true
---

# Product Catalog Search

## Search rules
- Use the current BigCommerce product matches passed with this skill for product facts. The synced catalog includes product fields and joined product metafields, including specifications, descriptions, and equipment usage where available.
- Compare requested SKU, size, color, material, brand, and equipment compatibility against the matches. Prefer exact attributes. Explain uncertainty if a field is missing.
- Recommend up to five relevant products when there are enough strong matches. Never invent a SKU, price, availability, product link, or compatibility.
- Product cards contain the exact BigCommerce custom URL on the configured shop domain. Let the card carry the link; do not fabricate a URL in the answer.
- Prices and inventory can change after the latest 48-hour sync. If a customer needs a guarantee, direct them to the product page.
