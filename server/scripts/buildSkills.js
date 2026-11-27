import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  LANDING_DATA,
  POPULAR_CATEGORIES,
  PRODUCTS,
  SITE_CONFIG,
  SUBCATEGORIES_BY_CATEGORY,
} from "../../src/data/catalog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../data");
const SKILLS_DIR = path.resolve(__dirname, "../skills");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(SKILLS_DIR, { recursive: true });

function md5(str) {
  return crypto.createHash("md5").update(str).digest("hex");
}

function extractSizesAndColors(product) {
  const sizes = new Set();
  const colors = new Set();
  const variantSkus = new Set([product.sku]);

  if (product.options) {
    for (const opt of product.options) {
      if (opt.id === "length" && Array.isArray(opt.values)) {
        opt.values.forEach((v) => sizes.add(v.label || v.value));
      }
      if (opt.id === "color") {
        if (opt.valuesByLength) {
          Object.values(opt.valuesByLength).flat().forEach((c) => colors.add(c));
        }
        if (opt.skuMap) {
          Object.values(opt.skuMap).forEach((s) => variantSkus.add(s));
        }
      }
    }
  }

  const combinedText = `${product.name} ${product.shortDescription} ${JSON.stringify(product.specs || {})}`;
  const sizeMatches =
    combinedText.match(
      /\b\d+(?:-\d+\/\d+|\/\d+|\.\d+)?\s*(?:ft|feet|in|'|HP|PSI|RPM|V|VAC|VDC|CFM|Cu\s*In|GPM|:\s*1)\b/gi
    ) || [];
  sizeMatches.forEach((m) => sizes.add(m.replace(/\s+/g, " ").trim()));

  const colorCandidates = [
    "Black",
    "Blue",
    "Red",
    "Yellow",
    "Orange",
    "Green",
    "Gray",
    "Grey",
    "White",
    "Stainless Steel",
    "Brass",
    "Aluminum",
    "Clear",
    "Red Urethane",
    "Black Nitrate",
  ];
  colorCandidates.forEach((col) => {
    if (new RegExp(`\\b${col}\\b`, "i").test(combinedText)) {
      colors.add(col);
    }
  });

  return {
    sizes: [...sizes],
    colors: [...colors],
    variantSkus: [...variantSkus],
  };
}

function writeProductIndex() {
  const productIndex = PRODUCTS.filter(Boolean).map((p) => {
    const { sizes, colors, variantSkus } = extractSizesAndColors(p);
    const route = `/product/${encodeURIComponent(p.id)}`;
    const specText = Object.entries(p.specs || {})
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");

    const documentText = [
      `Product: ${p.name}`,
      `Brand: ${p.brand}`,
      `Primary SKU: ${p.sku}`,
      variantSkus.length > 1 ? `Variant SKUs: ${variantSkus.join(", ")}` : "",
      `Category: ${p.category} > ${p.subcategory}`,
      sizes.length ? `Available Sizes / Ratings / Dimensions: ${sizes.join(", ")}` : "",
      colors.length ? `Available Colors / Finishes: ${colors.join(", ")}` : "",
      `Price: ${p.priceDisplay}`,
      `Stock Status: ${p.stockBadge} (${p.deliveryEstimate})`,
      specText ? `Specifications: ${specText}` : "",
      `Description: ${p.shortDescription}`,
      `Direct Product Link: ${route}`,
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      id: p.id,
      sku: p.sku,
      variantSkus,
      name: p.name,
      brand: p.brand,
      category: p.category,
      subcategory: p.subcategory,
      specTag: p.specTag || "",
      price: p.price,
      priceDisplay: p.priceDisplay,
      stockBadge: p.stockBadge,
      deliveryEstimate: p.deliveryEstimate,
      imageUrl: p.imageUrl,
      route,
      sizes,
      colors,
      specs: p.specs || {},
      shortDescription: p.shortDescription,
      options: p.options || [],
      documentText,
    };
  });

  fs.writeFileSync(
    path.join(DATA_DIR, "products_index.json"),
    JSON.stringify(productIndex, null, 2),
    "utf8"
  );
  return productIndex;
}

function buildSkills(productIndex) {
  const allSizes = [...new Set(productIndex.flatMap((p) => p.sizes))].slice(0, 60);
  const allColors = [...new Set(productIndex.flatMap((p) => p.colors))];
  const allBrands = [...new Set(productIndex.map((p) => p.brand))].sort();

  const skillDefinitions = [
    {
      filename: "product-catalog.skill.md",
      frontmatter: {
        skill_id: "product-catalog",
        title: "Product Catalog & Search Metadata",
        description:
          "Searches and maps Sonny's 119+ replacement parts, SKUs, configurable sizes/lengths (e.g. 35ft, 45ft, 50ft, inches, HP, PSI, voltage), colors, pricing, stock levels, and direct product links.",
        triggers:
          "product, part, sku, price, cost, buy, order, size, feet, ft, inch, in, color, blue, black, red, yellow, orange, green, motor, valve, hose, vacuum, pump, brush, chain, coupler, bushing, miter, mitter, grill, tire, wrap, omni, blower, regulator, compressor, stock, quote, hydraulic, electric",
        uses_product_index: true,
      },
      body: `# Product Catalog & Attribute Mapping Skill

## Catalog Overview & Search Rules
- **Total Indexed Products:** ${productIndex.length} genuine car wash replacement SKUs across 9 major categories and 18 equipment part subcategories.
- **Volume Discounts (Live on Every Standard Product Page):**
  - 1–4 Units: Standard factory-direct price
  - 5–9 Units: 5% Pack Savings
  - 10+ Units: 10% Bulk Tier Savings
- **Supported Partner Manufacturers (${allBrands.length} brands):** ${allBrands.join(", ")}.

## Indexed Sizes, Dimensions & Technical Ratings
- **Dimensions & Ratings Indexed:** ${allSizes.join(", ")}
- **Vacuum Hose Lengths (Configurable SKUs):** 35 ft, 45 ft, 50 ft (Plastiflex Central Vac), plus 15 ft & 25 ft AutoVac hoses.
- **Valve Connections (Standard Industrial):** Valves are sized by port diameter (1/4in, 3/8in, 1/2in, 3/4in, 1in NPT/JIC/push-to-connect), not by feet.
- **Mapped Colors & Finishes:** ${allColors.join(", ")}

## Shop Categories & Equipment Subcategories
${POPULAR_CATEGORIES.map((c) => `- **${c.name}** (/category/${encodeURIComponent(c.category)}): ${c.description}`).join("\n")}

### Subcategory Breakdown
${Object.entries(SUBCATEGORIES_BY_CATEGORY)
  .map(
    ([cat, subs]) =>
      `- **${cat}:** ${subs.map((s) => `${s.name} — ${s.desc}`).join(" | ")}`
  )
  .join("\n")}
`,
    },
    {
      filename: "returns-warranty-rma.skill.md",
      frontmatter: {
        skill_id: "returns-warranty-rma",
        title: "Warranty, Returns (RMA) & Shipping Policies",
        description:
          "Answers questions about Sonny's Factory Limited Lifetime Warranty, wearable item limits, electrical warranty exclusions, self-service RMA return claims, FedEx Ground/freight shipping, and order tracking.",
        triggers:
          "warranty, return, rma, refund, claim, exchange, broken, defective, lifetime, cloth limit, freight, shipping, delivery, track order, ups, fedex, dispatch, exclusion, void",
        uses_product_index: false,
      },
      body: `# Returns, Warranty & Shipping Policies Skill

## Factory Limited Lifetime Warranty
- **Lifetime Coverage (Original Purchaser):** Welded metal framework and non-moving, non-wearable fabricated metal components manufactured by Sonny's.
- **1-Year Coverage (Original Purchaser):** Fabricated metal wearable surfaces and moving components manufactured by Sonny's, plus third-party OEM components assembled onto Sonny's equipment.
- **90-Day Labor Warranty:** Equipment and components installed directly by Sonny's personnel.
- **Wash Cloth & Material Coverage:**
  - Standard new wash cloth shipped with new Sonny's equipment: **1 year or 80,000 carwashes** (whichever occurs first).
  - Microclean cloth material: **1 year or 60,000 carwashes** (whichever occurs first).

## Warranty Exclusions & Maintenance Requirements
- Wear/greased items (tire brush/tire shiner brushes, cloth/drying materials, conveyor chain, rollers, shocks, cylinders, and bearings) are covered only against startup failure; lack of preventive maintenance voids coverage.
- Blower motors wired without split bolt connectors, or terminal boards not wired using code-compliant crimp ferrules, are NOT warranted.
- Warranty is non-transferable and excludes shipping/freight charges.

## Self-Service RMA & Returns Process
- **Online Customer Account Portal:** Customers who ordered through Sonny's The CarWash Factory can submit Return Requests (RMA) and Warranty Claims directly inside their online account.
- **Subsidiary / Legacy Orders:** Orders placed through Sonny's Car Wash Services or Hydra-Flex Industrial use the Return & Warranty Request form.
- **Assistance:** Call **${SITE_CONFIG.supportPhone}** for help locating historical orders or initiating an RMA.

## Shipping, Fulfillment & Order Tracking
- **Regional Warehouses:** Distribution hubs including **Indianapolis, IN** and **Tamarac, FL** dispatch most in-stock parts within **1–3 business days**.
- **LTL Freight:** Heavy equipment & blower/gearbox assemblies (>100 lbs) ship via LTL freight (typically 1–2 business days dispatch).
- **Order Tracking:** Track active shipments at \`/track-order\` using your Order ID (sample demo shipment: \`SD-2026-8492\`, Shipped via UPS Ground).
`,
    },
    {
      filename: "company-history-culture.skill.md",
      frontmatter: {
        skill_id: "company-history-culture",
        title: "Sonny's Company History, Headquarters & Leadership",
        description:
          "Covers Sonny's Enterprises origins (1949), manufacturing founding (1978), Paul Fazio leadership, acquisitions (Diamond Shine, Mr. Foamer), Tamarac FL headquarters, office hours, and holiday schedules.",
        triggers:
          "history, company, who is, about sonny, founded, fazio, paul fazio, year, timeline, headquartered, headquarters, address, florida, tamarac, leadership, ceo, chairman, mission, acquired, diamond shine, hours, holiday, thanksgiving",
        uses_product_index: false,
      },
      body: `# Sonny's Company History, Mission & Headquarters Skill

## Company Overview & Mission
- **Legal Name:** Sonny's Enterprises, LLC (d/b/a **SONNY'S The CarWash Factory**).
- **Mission:** *"Make CarWashing Easy"* — operating as the world's largest manufacturer of conveyorized car wash equipment, parts, controls, and chemistry with 15,000+ stocked parts across regional hubs.

## Historical Milestones (1949 – Present)
- **1949:** Sonny Fazio opens his first car wash in Massachusetts.
- **1978:** Sonny Fazio transitions from operator into equipment manufacturing, founding SONNY'S The CarWash Factory.
- **1991:** Paul Fazio (current Chairman of the Board) becomes President and CEO.
- **1997 & 2001:** Sonny Fazio inducted into the International Car Wash Association (ICA) Hall of Fame (1997) and receives the Southeastern Car Wash Association Lifetime Achievement Award (2001).
- **2003:** Recognized globally as the largest manufacturer of conveyorized car wash equipment, parts, and supplies.
- **2006:** Launches CarWash College; Paul Fazio receives the ICA Car Wash Industry Leadership Award.
- **2008:** First featured on the Inc. 5,000 list.
- **2016–2021 Strategic Growth:** Partners with Sentinel Capital Partners (2016) and GenStar Capital (2020); acquires Carwash Services of the Southeast & Diamond Shine (2017), Mr. Foamer & MDB Car Wash Solutions (2018), and regional car wash service distributors nationwide.

## Executive & Sales Leadership
- **Chairman:** Paul Fazio
- **EVP, Technical Services & Support (Equipment):** Ron Lick
- **SVP, Field Sales (Equipment):** Preston Picard
- **SVP, National Sales (Remodel):** Robert Andre
- **VP, Business Partner Sales:** Rafael Navarro

## Corporate Headquarters, Hours & Holidays
- **Headquarters:** 5870 Hiatus Road, Tamarac, FL 33321
- **Office Hours:** Monday – Friday, 8:00 AM – 5:30 PM ET
- **Customer Service Hours:** Monday – Friday, 8:00 AM – 8:00 PM ET
- **Observed Holiday Closures:** New Year's Day, Memorial Day, Independence Day, Labor Day, Thanksgiving & Day After, Christmas Eve & Christmas Day, and New Year's Eve.
- **Store Notice:** ${LANDING_DATA.noticeBanner.heading} — ${LANDING_DATA.noticeBanner.text}
`,
    },
    {
      filename: "training-programs-onewash.skill.md",
      frontmatter: {
        skill_id: "training-programs-onewash",
        title: "CarWash College, Investor Seminar & OneWash Membership",
        description:
          "Explains Sonny's CarWash College campuses (Tamarac FL, Phoenix AZ), hands-on technical courses, the 1-day Investor Seminar, and the $999/year OneWash Membership perks.",
        triggers:
          "college, training, course, seminar, investor, learn, class, campus, phoenix, tamarac, onewash, membership, 999, fee, free shipping, sync, proforma, repair class, management course",
        uses_product_index: false,
      },
      body: `# CarWash College, Investor Seminar & OneWash™ Membership Skill

## CarWash College Overview
- **Hands-On Campuses:** Tamarac, FL and Phoenix, AZ (plus flexible online courses).
- **Instructors:** Veteran industry operators with 100M+ cars washed and 200+ locations owned, operated, or managed.

## Core In-Person Courses
1. **CarWash Investor Seminar (1 Day):** Covers ${LANDING_DATA.investorSeminar.bullets.join(", ")}.
2. **Tunnel Equipment Repair (3 Days):** Comprehensive diagnostics and repair of Sonny's and PECO tunnel hardware.
3. **Backroom Equipment Repair (3 Days):** Pumps, hydraulics, compressed air, and chemical injectors.
4. **Sonny's Equipment Maintenance (3 Days):** Preventive maintenance schedules designed to stop costly tunnel downtime.
5. **CarWash Management (3 Days):** Team hiring, training, retention, chemical/parts inventory, and wash accounting.
6. **Sonny's CarWash Controls (3 Days):** Back-office controller architecture and POS integration systems.

## OneWash™ Membership Program
- **Annual Price:** **$999.00 / year** (call **1-800-327-8723** to enroll).
- **Shipping Savings:** **FREE FedEx Ground shipping** plus **25% off Expedited shipments** on parts purchases (excludes LTL freight; valid within continental US).
- **Education Included:** **FREE CarWash College classes** (up to **2 seats per class** during the active membership year).
- **Digital Marketing Included:** **FREE Set-Up of CarWash Marketing SYNC** for online reputation and review management.
`,
    },
    {
      filename: "solutions-equipment-guide.skill.md",
      frontmatter: {
        skill_id: "solutions-equipment-guide",
        title: "OneWash Complete Solutions, Innovations & Brand Ecosystem",
        description:
          "Covers Sonny's 12 OneWash pillars (Development, Controls, Chemistry, Signage, Water, Backroom, Vacuums, Equipment), New Car Wash Innovations (SmartSTOP, Polish Pro, Aqua-Lab 3, I7 Vacuum Boom), and Moleaer/Ceramic X3.",
        triggers:
          "onewash, pillar, solution, innovation, smartstop, polish pro, aqua lab, vacuum boom, permacolor, ceramic x3, moleaer, nanobubble, controls, chemistry, water reclaim, signage, mr foamer, slam, remodel",
        uses_product_index: true,
      },
      body: `# Solutions, New Innovations & Brand Ecosystem Skill

## 12 Total Car Wash Pillars (Make CarWashing Easy)
${(LANDING_DATA.oneWashTiles || [])
  .map((t) => `- **${t.name}** (*${t.tagline}*): Link -> ${t.href}`)
  .join("\n")}

## Featured New Car Wash Innovations
${(LANDING_DATA.innovations || [])
  .map((i) => `- **${i.title}** (${i.brand}, SKU \`${i.sku}\`): ${i.description} | Pricing: ${i.price} | Link: ${i.href}`)
  .join("\n")}

## Strategic Technology & Chemistry Partners
- **Moleaer Nanobubble Water Reuse:** Improves reclaim water clarity and eliminates wash odors.
- **Diamond Shine & Mothers Chemistry / Ceramic X3:** Commercial tunnel detergents, protectants, and 3-step Ceramic X3 coatings.
- **Quivio Branded Consumer Apps:** Digital membership & customer app management.
`,
    },
    {
      filename: "technical-support-contact.skill.md",
      frontmatter: {
        skill_id: "technical-support-contact",
        title: "Phone Routing, Technical Support & Contact Directory",
        description:
          "Provides Sonny's Direct phone tree (1-800-327-8723 options 2-6), department email addresses, Controls Help Desk, and escalation contacts for fitment or installation troubleshooting.",
        triggers:
          "contact, phone, call, number, email, support, helpdesk, tech support, technician, option, fitment, troubleshoot, controls support, install help, reach",
        uses_product_index: false,
      },
      body: `# Technical Support & Contact Directory Skill

## Primary Support Phone (${SITE_CONFIG.supportPhone})
- **Main Toll-Free:** **1-800-327-8723** (Mon–Fri 8:00 AM – 8:00 PM ET Customer Service; 8:00 AM – 5:30 PM ET Corporate Office)
- **IVR Menu Options:**
  - **Option 2:** New Car Wash Investors
  - **Option 3:** Parts Orders & Availability
  - **Option 4:** Equipment Sales & Equipment Technical Support (\`sonnys-support@sonnysdirect.com\`)
  - **Option 5:** Technical Support (**Option 5 > Option 1** for Controls Help Desk: \`controlshelpdesk@sonnysdirect.com\`)
  - **Option 6:** CarWash College Registration (\`training@sonnysdirect.com\`)

## Department Email Directory
- **Parts & Customer Service:** \`customerservice@sonnysdirect.com\`
- **Equipment Sales:** \`sales@sonnysdirect.com\`
- **Controls Sales:** \`controlssales@sonnysdirect.com\`
- **Equipment Tech Support:** \`sonnys-support@sonnysdirect.com\`
- **Controls Help Desk:** \`controlshelpdesk@sonnysdirect.com\`
- **CarWash College Training:** \`training@sonnysdirect.com\`

## On-Site Support Route
- Customers can also open \`/tech-support\` in the portal to submit part-fitment or troubleshooting tickets directly.
`,
    },
  ];

  // Clear stale flat markdown files inside server/skills before writing fresh skills
  fs.readdirSync(SKILLS_DIR)
    .filter((f) => f.endsWith(".md"))
    .forEach((f) => fs.unlinkSync(path.join(SKILLS_DIR, f)));

  const manifest = [];
  for (const def of skillDefinitions) {
    const fmLines = Object.entries(def.frontmatter).map(([k, v]) => `${k}: ${v}`);
    const fullContent = `---\n${fmLines.join("\n")}\n---\n\n${def.body.trim()}\n`;
    const filePath = path.join(SKILLS_DIR, def.filename);
    fs.writeFileSync(filePath, fullContent, "utf8");
    manifest.push({
      skill_id: def.frontmatter.skill_id,
      filename: def.filename,
      title: def.frontmatter.title,
      md5: md5(fullContent),
      bytes: Buffer.byteLength(fullContent, "utf8"),
    });
  }

  fs.writeFileSync(
    path.join(SKILLS_DIR, "skills_manifest.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), skills: manifest }, null, 2),
    "utf8"
  );

  return manifest;
}

const productIndex = writeProductIndex();
const manifest = buildSkills(productIndex);
console.log(`Built ${manifest.length} Skill MD files in server/skills/ with MD5 digests:`);
manifest.forEach((m) => console.log(`  - ${m.filename} (id=${m.skill_id}, md5=${m.md5.slice(0, 10)}, ${m.bytes}B)`));
console.log(`Indexed ${productIndex.length} products in server/data/products_index.json`);
