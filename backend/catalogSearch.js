// Catalog-grounded retrieval. Product fields and metadata keys supply the vocabulary;
// query examples do not become product-specific rules.
const STOP = new Set("i me my we our need want looking look find show give tell please can you have do does what which are for with the a an to of in on by and or parts part product products available car system systems related compatible that this from between around at size sized inch inches ft feet foot revolutions per minute run running yes yeah yep sure correct one options option price prices cost costs how much is it its would like help choose right best rated rating delivers deliver gives flow flowrate rate water per minute min gallon gallons made handle handles search sku strongest concentrated small should if provide providing provided get getting got fetch fetching bring bringing send sending list listing share sharing offer offering supply supplying quote quoting check checking buy buying purchase purchasing order ordering recommend recommending suggest suggesting explain explaining describe describing hello hi hey thanks thank someone anyone some any info information detail details link links url page carry sell selling item items about could would will may might good great there also only currently catalog website store sonny sonnys".split(" "));
const UNIT_WORDS = new Set(["gpm", "psi", "rpm", "hp", "cfm", "degree", "bolt", "vac", "volt"]);

function number(value) {
  const raw = String(value).replace(/-/g, " ").trim();
  if (/^\d+\s+\d+\/\d+$/.test(raw)) {
    const [whole, fraction] = raw.split(/\s+/);
    const [top, bottom] = fraction.split("/").map(Number);
    return Number(whole) + top / bottom;
  }
  if (/^\d+\/\d+$/.test(raw)) {
    const [top, bottom] = raw.split("/").map(Number);
    return top / bottom;
  }
  return Number(raw);
}

function numbers(value) {
  return [...String(value).matchAll(/(?<![\d/])\d+(?:[ -]\d+\/\d+|\/\d+|\.\d+)?(?![\d/])/g)]
    .map((match) => number(match[0])).filter(Number.isFinite);
}

function normalize(value) {
  return String(value || "").toLowerCase().replace(/&(?:nbsp|amp|reg);/g, " ")
    .replace(/\bcar wash\b/g, " ")
    .replace(/&deg;|°/g, " degree ")
    .replace(/\bzero[- ]degrees?\b/g, "0 degree")
    .replace(/\bstraight[- ]water jet\b/g, "0 degree wash jet nozzle")
    .replace(/\b(?:strongest )?concentrated spray\b/g, "0 degree nozzle")
    .replace(/\b(?:straight[- ]?(?:stream|water jet)|concentrated stream)\b/g, "0 degree")
    .replace(/\b(?:gallons? (?:of water )?(?:per|a) minute|gallons?\s*\/\s*(?:min|minute))\b/g, "gpm")
    .replace(/\b(?:millilit(?:er|re)s?|ml)\s*\/\s*(?:min|minute)\b/g, "ml/min")
    .replace(/\b(?:inch(?:es)?|inches)\b/g, "in").replace(/\b(?:feet|foot)\b/g, "ft")
    .replace(/revolutions? per minute/g, "rpm").replace(/(\d)\s+(in|ft|rpm|hp|gpm|psi|cfm|vac)\b/g, "$1$2")
    .replace(/\bdegrees?\b/g, "degree")
    .replace(/(\d)-(?=bolt\b|degree\b|in\b|ft\b)/g, "$1 ")
    .replace(/\bwashing\b/g, "wash").replace(/\bspraying\b/g, "spray")
    .replace(/[^a-z0-9./#-]+/g, " ").trim();
}

function stem(word) {
  if (word.endsWith("ies") && word.length > 5) return `${word.slice(0, -3)}y`;
  if (word.endsWith("es") && /(sh|ch|x|s)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && word.length > 3 && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function tokens(value) {
  return normalize(value).split(/[^a-z0-9]+/).filter((word) => !STOP.has(word))
    .map(stem).filter((word) => word.length > 2 && !STOP.has(word) && !UNIT_WORDS.has(word) && !/^\d/.test(word));
}

function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = next;
  }
  return prev[b.length];
}

function specEntries(product) {
  return Object.entries(product.specs || {}).filter(([, value]) => value != null && value !== "");
}

function priceDisplay(value) {
  return /^\$0(?:\.0+)?$/.test(String(value || "")) || !value ? "Price unavailable" : value;
}

const MEASUREMENT = /(?<![a-z0-9])([0-9]+(?:\s+[0-9]+\/[0-9]+|\/[0-9]+|\.[0-9]+)?)\s*(ml\/min|gpm|psi|rpm|hp|cfm|in|ft|degree|bolt|vac|volt)\b/g;
function measurements(value) {
  return [...normalize(value).matchAll(MEASUREMENT)].map((match) => ({
    value: number(match[1]), unit: match[2], at: match.index, end: match.index + match[0].length,
  })).filter((item) => Number.isFinite(item.value));
}
function sameNumber(a, b) { return Math.abs(a - b) < 0.0001; }
function identifier(value) { return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }

const DIMENSION_FIELDS = new Set(["length", "width", "thickness", "height", "depth", "diameter"]);
const FIELD_ALIASES = { thick: "thickness" };

function canonicalField(word) {
  return FIELD_ALIASES[word] || word;
}

function nearestFields(raw, position, fieldWords, skip = "", after = position) {
  let bestAfter = "";
  let bestAfterEnd = 0;
  let afterDistance = 15;
  let bestBefore = "";
  let beforeDistance = 15;
  for (const word of fieldWords) {
    if (word === skip) continue;
    for (const match of raw.matchAll(new RegExp(`\\b${word}\\b`, "g"))) {
      if (match.index >= after && match.index - after < afterDistance) {
        bestAfter = word; afterDistance = match.index - after; bestAfterEnd = match.index + word.length;
      } else if (match.index + word.length <= position
        && position - match.index - word.length < beforeDistance) {
        bestBefore = word; beforeDistance = position - match.index - word.length;
      }
    }
  }
  const primary = bestAfter || bestBefore;
  if (!primary) return [];
  const fields = [canonicalField(primary)];
  // Bind coordinated dimension attributes sharing one measurement (e.g. "2in length and width").
  if (bestAfter && DIMENSION_FIELDS.has(fields[0])) {
    let cursor = bestAfterEnd;
    while (true) {
      const next = raw.slice(cursor).match(/^\s*(?:and|or|&)\s+([a-z]+)\b/);
      if (!next) break;
      const mapped = canonicalField(next[1]);
      if (!DIMENSION_FIELDS.has(mapped)) break;
      if (!fields.includes(mapped)) fields.push(mapped);
      cursor += next[0].length;
    }
  }
  return fields;
}

function matchesMeasurement(candidate, target) {
  if (target.unit === "ml/min") return false; // Never silently read millilitres as GPM.
  if (target.unit === "degree") {
    const namedAngles = measurements(candidate.variant?.name || candidate.name)
      .filter((item) => item.unit === "degree");
    if (namedAngles.length && !namedAngles.some((item) => sameNumber(item.value, target.value))) return false;
  }
  const variantHasField = candidate.variantSpecs?.some(([key, value]) =>
    (target.field && tokens(key).includes(target.field))
    || (target.unit === "degree" && /angle/i.test(key))
    || measurements(`${key} ${value}`).some((item) => item.unit === target.unit)
    || (target.unit && normalize(key).includes(target.unit)));
  const source = variantHasField ? candidate.variantSpecs : candidate.specs;
  const entries = target.field
    ? source.filter(([key]) => tokens(key).includes(target.field))
    : source;
  if (target.field && !entries.length) {
    const nameRaw = normalize(candidate.name);
    return nameRaw.includes(target.field)
      && measurements(nameRaw).some((actual) => actual.unit === target.unit && sameNumber(actual.value, target.value));
  }
  for (const [key, value] of entries) {
    if (measurements(`${key} ${value}`).some((actual) => actual.unit === target.unit && sameNumber(actual.value, target.value))) return true;
    // BigCommerce often stores the unit in the metadata key and only the
    // numeric value in its corresponding metadata value.
    if (target.unit && normalize(key).includes(target.unit)
      && numbers(value).some((actual) => sameNumber(actual, target.value))) return true;
    if (!target.unit && numbers(value).some((actual) => sameNumber(actual, target.value))) return true;
  }
  if (target.field) return false;
  return target.unit && measurements(candidate.name).some((actual) => actual.unit === target.unit && sameNumber(actual.value, target.value));
}

function matchesLinkedMeasurements(candidate, constraints) {
  const source = candidate.variantSpecs?.length ? candidate.variantSpecs : candidate.specs;
  for (const first of constraints) for (const second of constraints) {
    if (first === second || !first.unit || !second.unit || first.unit === second.unit) continue;
    const unitKey = new RegExp(`\\b${first.unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
    const linked = source.filter(([key]) => unitKey.test(normalize(key))
      && measurements(key).some((item) => item.unit === second.unit));
    if (linked.length && !linked.some(([key, value]) =>
      measurements(key).some((item) => item.unit === second.unit && sameNumber(item.value, second.value))
      && numbers(value).some((item) => sameNumber(item, first.value)))) return false;
  }
  return true;
}

export class CatalogSearch {
  constructor(products = []) { this.setProducts(products); }

  setProducts(products) {
    this.products = products;
    this.identifierLookup = new Map();
    const alphaCandidates = [];
    this.records = products.map((product) => {
      const specs = specEntries(product);
      const common = `${product.name} ${product.category || ""} ${product.subcategory || ""} ${product.shortDescription || ""}`;
      const variants = (product.variantOptions || []).map((variant) => {
        const variantSpecs = Object.entries(variant.specs || {});
        const allSpecs = [...specs, ...variantSpecs];
        return { variant, name: `${product.name} ${variant.name || ""}`, specs: allSpecs, variantSpecs,
          words: new Set(tokens(`${common} ${variant.name || ""} ${allSpecs.map(([key, value]) => `${key} ${value}`).join(" ")}`)) };
      });
      const primaryTokens = new Set(tokens(`${product.name} ${product.category || ""} ${product.subcategory || ""}`));
      const allTokens = new Set(tokens(`${common} ${product.documentText || ""}`));
      const candidate = { variant: null, name: product.name || "", specs, words: allTokens };
      const addIdentifier = (value, variant = null, allowAlpha = false) => {
        const key = identifier(value);
        if (!key) return;
        if ((key.length >= 5 || (key.length >= 4 && /[a-z]/.test(key))) && /\d/.test(key)) {
          this.identifierLookup.set(key, { product, variant });
        } else if (allowAlpha && key.length >= 5 && !STOP.has(key)) {
          alphaCandidates.push({ key, entry: { product, variant } });
        }
      };
      addIdentifier(product.sku);
      for (const entry of variants) {
        addIdentifier(entry.variant.sku, entry.variant);
        for (const [key, value] of Object.entries(entry.variant.specs || {})) {
          if (/\b(?:manufacturer|mfr|part|sku|item)\b/i.test(key)) addIdentifier(value, entry.variant, true);
        }
      }
      for (const [key, value] of specs) {
        if (/\b(?:manufacturer|mfr|part|sku|item)\b/i.test(key)) addIdentifier(value, null, true);
      }
      return { product, primaryTokens, allTokens, candidate, variants, specs,
        nameTokens: new Set(tokens(product.name)),
        nameLeadTokens: new Set(tokens(product.name).slice(0, 3)),
        nameHead: tokens(String(product.name || "").split(",")[0]),
        categoryTokens: new Set(tokens(`${product.category || ""} ${product.subcategory || ""}`)) };
    });
    this.vocabulary = new Map();
    this.primaryVocabulary = new Map();
    for (const record of this.records) {
      for (const word of record.primaryTokens) {
        this.primaryVocabulary.set(word, (this.primaryVocabulary.get(word) || 0) + 1);
      }
      for (const word of new Set([
        ...record.primaryTokens, ...record.allTokens, ...record.variants.flatMap((entry) => [...entry.words]),
      ])) {
        this.vocabulary.set(word, (this.vocabulary.get(word) || 0) + 1);
      }
    }
    for (const { key, entry } of alphaCandidates) {
      if ((this.vocabulary.get(key) || 0) <= 5 && !this.identifierLookup.has(key)) {
        this.identifierLookup.set(key, entry);
      }
    }
    this.frequent = [...this.vocabulary].filter(([, count]) => count >= 3).map(([word]) => word);
    this.fieldWords = new Set([
      ...this.records.flatMap((record) => [record.candidate, ...record.variants]
        .flatMap((candidate) => candidate.specs.flatMap(([key]) => tokens(key)))),
      ...Object.keys(FIELD_ALIASES),
    ]);
  }

  correct(word) {
    if (word.length < 4) return word;
    const originalFrequency = this.vocabulary.get(word) || 0;
    // Never rewrite genuine product/category terms into unrelated higher-frequency neighbors (e.g. slide -> side).
    if ((this.primaryVocabulary.get(word) || 0) >= 2 || originalFrequency >= 50) return word;
    let best = word;
    let bestDistance = word.length >= 6 ? 2 : 1;
    let bestFrequency = 0;
    for (const candidate of this.frequent) {
      if (candidate === word) continue;
      if (candidate[0] !== word[0] || Math.abs(candidate.length - word.length) > bestDistance) continue;
      const d = distance(word, candidate);
      const frequency = this.vocabulary.get(candidate);
      if (d < bestDistance || (d === bestDistance && frequency > bestFrequency)) {
        best = candidate; bestDistance = d; bestFrequency = frequency;
      }
    }
    return best !== word && bestFrequency >= Math.max(4, originalFrequency * 8) ? best : word;
  }

  search(query, limit = 10) {
    const raw = normalize(query);
    if (!raw) return [];
    for (const word of String(query).match(/[a-z0-9]+(?:[-_/][a-z0-9]+)*/gi) || []) {
      const exact = this.identifierLookup.get(identifier(word));
      if (exact) return [{ product: exact.product, score: 100,
        reasons: ["Identifier match"], matchedVariant: exact.variant }];
    }

    const rangeMatch = raw.match(/\b(?:between|from)\s+(\d+(?:\/\d+|\.\d+)?)\s+(?:and|to|-)\s+(\d+(?:\/\d+|\.\d+)?)\s*(in|ft|gpm|psi|rpm|degree)\b/);
    const range = rangeMatch ? {
      min: Math.min(number(rangeMatch[1]), number(rangeMatch[2])),
      max: Math.max(number(rangeMatch[1]), number(rangeMatch[2])), unit: rangeMatch[3],
    } : null;
    // Pre-correct the raw query so nearestFields sees corrected field labels
    const searchRaw = raw.replace(/\b[a-z]{4,}\b/g, (word) => {
      if (STOP.has(word) || UNIT_WORDS.has(word)) return word;
      const stemmed = stem(word);
      const corrected = this.correct(stemmed);
      return corrected !== stemmed ? corrected : word;
    });
    const measured = range ? [] : measurements(searchRaw);
    const constraints = [];
    for (const item of measured) {
      const fields = item.unit === "in" || item.unit === "bolt"
        ? nearestFields(searchRaw, item.at, this.fieldWords, item.unit, item.end) : [""];
      if (!fields.length) constraints.push({ ...item, field: "" });
      else for (const field of fields) constraints.push({ ...item, field });
    }
    if (!range && !measured.length) {
      for (const match of searchRaw.matchAll(/(?<![a-z0-9])\d+(?:\.\d+|\/\d+)?\b/g)) {
        for (const field of nearestFields(searchRaw, match.index, this.fieldWords)) {
          constraints.push({ value: number(match[0]), unit: "", field });
        }
      }
    }
    const boundFields = new Set(constraints.map((item) => item.field).filter(Boolean));
    const terms = [...new Set(tokens(searchRaw).filter((word) => !boundFields.has(canonicalField(word)))
      .map((word) => this.correct(word)))];
    if (!terms.length && !constraints.length && !range) return [];
    const results = [];
    for (const record of this.records) {
      let bestScore = -Infinity;
      let bestVariant = null;
      let matchingCandidates = 0;
      for (const candidate of record.variants.length ? record.variants : [record.candidate]) {
        const matched = terms.filter((term) => candidate.words.has(term));
        const required = terms.length;
        if (matched.length < required) continue;
        const anchorTerm = terms.find((term) => !/^(?:black|blue|red|green|yellow|white|gray|orange|brass|stainless)$/.test(term)) || terms[0];
        if (terms.length && !record.primaryTokens.has(anchorTerm)
          && !(candidate.variant && tokens(candidate.variant.name).includes(anchorTerm))) continue;
        if (!constraints.every((target) => matchesMeasurement(candidate, target))) continue;
        if (!matchesLinkedMeasurements(candidate, constraints)) continue;
        if (range && !measurements(`${candidate.name} ${candidate.specs.map(([key, value]) => `${key} ${value}`).join(" ")}`)
          .some((item) => item.unit === range.unit && item.value >= range.min && item.value <= range.max)) continue;
        matchingCandidates += 1;
        const primary = matched.filter((term) => record.primaryTokens.has(term)).length;
        const variant = matched.filter((term) => candidate.variant && tokens(candidate.variant.name).includes(term)).length;
        const name = matched.filter((term) => record.nameTokens.has(term)).length;
        const lead = matched.filter((term) => record.nameLeadTokens.has(term)).length;
        const category = matched.filter((term) => record.categoryTokens.has(term)).length;
        const head = matched.filter((term) => record.nameHead.at(-1) === term).length;
        const accessoryDescription = normalize(record.product.name).split(/\bfor\b/).slice(1).join(" ");
        const accessory = terms.some((term) => tokens(accessoryDescription).includes(term));
        const score = primary * 5 + variant * 3 + matched.length * 2 + constraints.length * 8
          + name * 5 + lead * 8 + category * 8 + head * 24 - (accessory ? 40 : 0)
          + (range ? 4 : 0) + (normalize(record.product.name).includes(terms.join(" ")) ? 5 : 0)
          + (normalize(record.product.name) === raw ? 50 : 0)
          + (raw.includes(normalize(record.product.name)) ? 12 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestVariant = constraints.length || range ? candidate.variant : null;
        }
      }
      if (bestScore > -Infinity) results.push({ product: record.product, score: bestScore,
        reasons: constraints.map((target) => `${target.value}${target.unit}`),
        matchedVariant: matchingCandidates === 1 ? bestVariant : null });
    }
    return results.sort((a, b) => b.score - a.score || String(a.product.name).localeCompare(String(b.product.name))).slice(0, limit);
  }

  searchRelaxed(query, limit = 6) {
    const raw = normalize(query);
    if (!raw || measurements(raw).length || /\d+(?:\.\d+|\/\d+)?/.test(raw)) return [];
    const words = [...new Set(tokens(raw).map((word) => this.correct(word)))];
    if (words.length < 2) return [];
    const primaryWords = words.filter((word) => (this.primaryVocabulary.get(word) || 0) > 0);
    if (primaryWords.length >= 2 && primaryWords.length < words.length) {
      const hits = this.search(primaryWords.join(" "), limit);
      if (hits.length) return hits;
    }
    const base = primaryWords.length >= 2 ? primaryWords : words;
    if (base.length >= 3) {
      const merged = new Map();
      for (let i = 0; i < base.length; i++) {
        const subset = base.filter((_, idx) => idx !== i);
        for (const hit of this.search(subset.join(" "), limit)) {
          const existing = merged.get(hit.product.id);
          if (!existing || hit.score > existing.score) merged.set(hit.product.id, hit);
        }
      }
      return [...merged.values()].sort((a, b) => b.score - a.score || String(a.product.name).localeCompare(String(b.product.name))).slice(0, limit);
    }
    return [];
  }
}

export { priceDisplay };
