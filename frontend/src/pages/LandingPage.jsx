import {
  ArrowRight,
  Building2,
  Check,
  Droplets,
  FlaskConical,
  Gauge,
  GraduationCap,
  Headphones,
  Megaphone,
  ShoppingBag,
  Sliders,
  Tag,
  Wind,
  Wrench,
} from "lucide-react";
import { LANDING_DATA } from "../data/catalog";
import { Carousel } from "../components/Carousel";

const TILE_ICONS = {
  DEVELOPMENT: Building2,
  COLLEGE: GraduationCap,
  EQUIPMENT: Wrench,
  SERVICES: Headphones,
  VACUUMS: Wind,
  CONTROLS: Sliders,
  MARKETING: Megaphone,
  SIGNAGE: Tag,
  CHEMISTRY: FlaskConical,
  BACKROOM: Gauge,
  WATER: Droplets,
  PARTS: ShoppingBag,
};

const TILE_SUBTITLES = {
  DEVELOPMENT: "Site selection, layouts & ROI planning",
  COLLEGE: "Hands-on tunnel & management labs",
  EQUIPMENT: "High-throughput conveyor wash bays",
  SERVICES: "Regional installation & field techs",
  VACUUMS: "Central plazas & Magnum arches",
  CONTROLS: "Smart POS & bay automation",
  MARKETING: "Customer retention & fleet promos",
  SIGNAGE: "LED arches & high-impact menu boards",
  CHEMISTRY: "Concentrates engineered to shine",
  BACKROOM: "Pumps, manifolds & chemical delivery",
  WATER: "Reclaim & nanobubble water reuse",
  PARTS: "15,000+ OEM SKUs ready to ship",
};

export function LandingPage() {
  const {
    noticeBanner,
    heroSlides,
    bestSelling,
    investorSeminar,
    oneWashTiles,
    innovations,
    ceramicX3Banner,
  } = LANDING_DATA;

  return (
    <div className="landing-page">
      {/* Top Notice Banner */}
      <div className="notice-banner" role="region" aria-label="Store Notice">
        <div className="container notice-banner__inner">
          <strong>{noticeBanner.heading}</strong>
          <span>{noticeBanner.text}</span>
        </div>
      </div>

      {/* Original Hero Banner Carousel (Clean full-bleed images, no text overlap) */}
      <div className="container" style={{ paddingBlockStart: "1rem" }}>
        <Carousel
          ariaLabel="Homepage Promotions"
          className="banner-image-carousel"
          overlayControls
          showMarkers
          autoScroll
          autoScrollIntervalMs={4800}
          slideCount={heroSlides.length}
        >
          {heroSlides.map((slide, idx) => (
            <a
              key={slide.id}
              href={slide.href}
              target={slide.external ? "_blank" : undefined}
              rel={slide.external ? "noopener noreferrer" : undefined}
              className="banner-image-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${heroSlides.length}: ${slide.alt}`}
            >
              <img src={slide.imageUrl} alt={slide.alt} />
            </a>
          ))}
        </Carousel>
      </div>

      {/* Best-Selling Car Wash Equipment Supplier */}
      <section className="container landing-section">
        <h1 className="landing-heading">{bestSelling.heading}</h1>
        <div className="best-selling-grid">
          <div className="best-selling-col">
            <div className="best-selling-bar">
              <strong>Shop</strong> <span>Car Wash Supplies</span>
            </div>
            <div className="best-selling-links">
              {bestSelling.shopLinks.map((lnk) => (
                <a key={lnk.text} href={lnk.href}>
                  {lnk.text}
                </a>
              ))}
            </div>
          </div>

          <div className="best-selling-col">
            <div className="best-selling-bar">
              <strong>Explore</strong> <span>The Car Wash Business</span>
            </div>
            <div className="best-selling-links">
              {bestSelling.exploreLinks.map((lnk) => (
                <a
                  key={lnk.text}
                  href={lnk.href}
                  target={lnk.external ? "_blank" : undefined}
                  rel={lnk.external ? "noopener noreferrer" : undefined}
                >
                  {lnk.text}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CarWash Investor Seminar Split Banner */}
      <section className="container landing-section">
        <div className="seminar-card">
          <div className="seminar-card__media">
            <img src={investorSeminar.imageUrl} alt="CarWash Investor Seminar" loading="lazy" />
            <div className="seminar-card__overlay">
              <span>CarWash</span>
              <strong>INVESTOR SEMINAR</strong>
            </div>
          </div>
          <div className="seminar-card__content">
            <span className="seminar-eyebrow">{investorSeminar.badge}</span>
            <h2>{investorSeminar.heading}</h2>
            <p>{investorSeminar.description}</p>
            <ul className="seminar-bullets">
              {investorSeminar.bullets.map((b) => (
                <li key={b}>
                  <Check size={15} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <a
              href={investorSeminar.ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-pill-yellow"
            >
              LEARN MORE <ArrowRight size={15} style={{ marginInlineStart: 6 }} />
            </a>
          </div>
        </div>
      </section>

      {/* Make CarWashing Easy — 12 OneWash Tiles */}
      <section className="container landing-section">
        <div style={{ textAlign: "center", maxInlineSize: 820, marginInline: "auto", marginBlockEnd: "1.5rem" }}>
          <h2 className="landing-heading" style={{ marginBlockEnd: "0.65rem" }}>
            Make <span style={{ color: "#64748b", fontWeight: 500 }}>CarWashing</span> Easy
          </h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.94rem" }}>
            To deliver top value, you need new parts, new car wash equipment, better chemistry, superior technology,
            and training — all from one partner. Select any solution below or click <strong>Parts</strong> to open the
            refurbished Shop.
          </p>
        </div>

        <div className="onewash-grid">
          {oneWashTiles.map((tile, idx) => {
            const Icon = TILE_ICONS[tile.name] || Wrench;
            return (
              <a
                key={tile.name}
                href={tile.href}
                target={tile.external ? "_blank" : undefined}
                rel={tile.external ? "noopener noreferrer" : undefined}
                className="onewash-tile"
                style={{ "--tile-accent": tile.color, "--tile-idx": idx }}
              >
                <div className="onewash-tile__head">{tile.name}</div>
                <div className="onewash-tile__body">
                  <span className="onewash-tile__icon" aria-hidden="true">
                    <Icon size={26} strokeWidth={2.2} />
                  </span>
                  <strong>{tile.tagline}</strong>
                  <span className="onewash-tile__sub">{TILE_SUBTITLES[tile.name] || ""}</span>
                  <span className="onewash-tile__cta">
                    {tile.name === "PARTS" ? "OPEN SHOP →" : "LEARN MORE →"}
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* New Car Wash Innovations Carousel */}
      <section id="innovations" className="container landing-section">
        <Carousel
          ariaLabel="New Car Wash Innovations"
          title="New Car Wash Innovations"
          subtitle="Latest tunnel equipment and controls engineered by Sonny's — gently auto-scrolling (pauses on hover)."
          autoScroll
          autoScrollIntervalMs={3800}
          slideCount={innovations.length}
        >
          {innovations.map((item) => (
            <article key={item.id} className="product-card product-slide">
              <a href={item.href} className="product-card__media">
                <img src={item.imageUrl} alt={item.title} loading="lazy" />
              </a>
              <div className="product-card__content">
                <div className="product-card__meta">
                  <strong>{item.brand}</strong>
                  <span>{item.sku}</span>
                </div>
                <h3 className="product-card__title">
                  <a href={item.href}>{item.title}</a>
                </h3>
                <p className="product-card__desc">{item.description}</p>
                <div className="product-card__footer">
                  <div className="product-card__price">{item.price}</div>
                  <div className="product-card__actions">
                    <a href={item.href} className="btn btn-primary" style={{ inlineSize: "100%" }}>
                      {item.ctaText}
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </Carousel>
      </section>

      {/* Ceramic X3 Promo Banner */}
      <section className="container landing-section">
        <a
          href={ceramicX3Banner.href}
          target="_blank"
          rel="noopener noreferrer"
          className="ceramic-banner"
        >
          <img src={ceramicX3Banner.imageUrl} alt={ceramicX3Banner.alt} loading="lazy" />
        </a>
      </section>
    </div>
  );
}
