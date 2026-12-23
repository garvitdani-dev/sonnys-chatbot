import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { CartDrawer } from "./components/CartDrawer";
import { LocationModal } from "./components/LocationModal";
import { FloatingLocationWidget } from "./components/FloatingLocationWidget";
import { LandingPage } from "./pages/LandingPage";
import { ShopHome } from "./pages/ShopHome";
import { CategoryPage } from "./pages/CategoryPage";
import { ProductsPage } from "./pages/ProductsPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { CartPage } from "./pages/CartPage";
import { TrackOrderPage } from "./pages/TrackOrderPage";
import { TechSupportPage } from "./pages/TechSupportPage";
import { SUBCATEGORIES_BY_CATEGORY } from "./data/catalog";
import { DEFAULT_LOCATION } from "./data/locations";

const STORAGE_CART_KEY = "sonnys_react_cart_v1";
const STORAGE_COMMUNITY_KEY = "sonnys_react_community_v1";
const STORAGE_ORDERS_KEY = "sonnys_react_orders_v1";
const STORAGE_CONSENT_KEY = "sonnys_react_consent_v1";
const STORAGE_LOCATIONS_KEY = "sonnys_react_locations_by_proto_v1";

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function parsePrototypeBase(rawPath) {
  const match = String(rawPath || "/").match(/^\/(prototype-?[123])(\/.*)?$/i);
  if (!match) {
    return { variant: "slash", basePrefix: "", path: rawPath || "/" };
  }
  const num = match[1].slice(-1);
  const canonicalPrefix = `/prototype-${num}`;
  return {
    variant: `prototype-${num}`,
    basePrefix: canonicalPrefix,
    path: match[2] || "/",
  };
}

function parseLocation() {
  if (location.hash && location.hash.startsWith("#/")) {
    const [pathPart, queryPart] = location.hash.slice(1).split("?");
    const base = parsePrototypeBase(pathPart || "/");
    return { ...base, params: new URLSearchParams(queryPart || "") };
  }
  const base = parsePrototypeBase(location.pathname || "/");
  return {
    ...base,
    params: new URLSearchParams(location.search || ""),
  };
}

export function App() {
  const [route, setRoute] = useState(parseLocation);
  const basePrefixRef = useRef(route.basePrefix);
  basePrefixRef.current = route.basePrefix;

  const [cart, setCart] = useState(() => loadJson(STORAGE_CART_KEY, []));
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [locationsByVariant, setLocationsByVariant] = useState(() =>
    loadJson(STORAGE_LOCATIONS_KEY, {
      slash: DEFAULT_LOCATION,
      "prototype-1": DEFAULT_LOCATION,
      "prototype-2": DEFAULT_LOCATION,
      "prototype-3": DEFAULT_LOCATION,
    })
  );
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationProductContext, setLocationProductContext] = useState("");
  const [community, setCommunity] = useState(() => loadJson(STORAGE_COMMUNITY_KEY, {}));
  const [consentSaved, setConsentSaved] = useState(() => loadJson(STORAGE_CONSENT_KEY, false));
  const [orders, setOrders] = useState(() =>
    loadJson(STORAGE_ORDERS_KEY, {
      "SD-2026-8492": {
        id: "SD-2026-8492",
        status: "Shipped via UPS Ground",
        eta: "Arriving Tomorrow by 5:00 PM",
        warehouse: "Indianapolis Distribution Center",
        items: [
          { name: "Air Hose Kit for Conveyor Shock", sku: "10004339", qty: 2, price: 30.73 },
        ],
      },
    })
  );

  // Shop / Products filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedSubcategory, setSelectedSubcategory] = useState(null);
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedSpecs, setSelectedSpecs] = useState([]);
  const [selectedAvailability, setSelectedAvailability] = useState([]);
  const [clearanceOnly, setClearanceOnly] = useState(false);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(3500);
  const [sort, setSort] = useState("featured");

  const [toast, setToast] = useState(null);
  const visualDialogRef = useRef(null);
  const toastTimerRef = useRef(null);

  const syncFiltersFromParams = useCallback((parsed) => {
    if (parsed.path.startsWith("/category/")) {
      const cat = decodeURIComponent(parsed.path.replace("/category/", ""));
      setSelectedCategories([cat]);
      setSelectedSubcategory(null);
      return;
    }

    if (parsed.path === "/products" || parsed.path === "/catalog" || parsed.path === "/shop") {
      if (parsed.params.has("category")) {
        const cat = parsed.params.get("category");
        setSelectedCategories(cat ? [cat] : []);
        if (parsed.params.has("equipment")) {
          const eqName = parsed.params.get("equipment");
          const list = SUBCATEGORIES_BY_CATEGORY[cat] || [];
          const found = list.find((e) => e.name === eqName) || { name: eqName, matchSub: eqName };
          setSelectedSubcategory(found);
        } else {
          setSelectedSubcategory(null);
        }
      }
      if (parsed.params.has("brand")) {
        setSelectedBrands([parsed.params.get("brand")]);
      }
      if (parsed.params.has("search")) {
        setSearchQuery(parsed.params.get("search") || "");
      }
      if (parsed.params.get("clearance") === "1") {
        setClearanceOnly(true);
      }
    }
  }, []);

  const navigate = useCallback(
    (to) => {
      if (!to) return;
      if (to.startsWith("#")) {
        location.hash = to;
        return;
      }
      if (to.startsWith("http")) {
        window.open(to, "_blank", "noopener,noreferrer");
        return;
      }
      const url = new URL(to, window.location.origin);
      const explicitProto = /^\/(prototype-?[123])(\/.*)?$/i.test(url.pathname);
      const activePrefix = basePrefixRef.current;
      let targetPathname = url.pathname;
      if (!explicitProto && activePrefix) {
        targetPathname = url.pathname === "/" ? activePrefix : `${activePrefix}${url.pathname}`;
      }
      const parsedBase = parsePrototypeBase(targetPathname);
      const canonicalFullPath = parsedBase.basePrefix
        ? parsedBase.path === "/"
          ? parsedBase.basePrefix
          : `${parsedBase.basePrefix}${parsedBase.path}`
        : parsedBase.path;

      window.history.pushState({}, "", canonicalFullPath + url.search + url.hash);
      const parsed = { ...parsedBase, params: url.searchParams };
      setRoute(parsed);
      syncFiltersFromParams(parsed);

      if (url.hash && url.hash.length > 1) {
        const target = document.getElementById(url.hash.slice(1));
        if (target) {
          target.scrollIntoView({ behavior: "smooth" });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [syncFiltersFromParams]
  );

  useEffect(() => {
    const onPopOrHash = () => {
      const parsed = parseLocation();
      setRoute(parsed);
      syncFiltersFromParams(parsed);
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    const onDocClick = (e) => {
      const anchor = e.target.closest("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        anchor.target === "_blank" ||
        href.startsWith("http") ||
        href.startsWith("tel:") ||
        href.startsWith("mailto:")
      ) {
        return;
      }
      if (href.startsWith("/")) {
        e.preventDefault();
        navigate(href);
      }
    };

    window.addEventListener("popstate", onPopOrHash);
    window.addEventListener("hashchange", onPopOrHash);
    document.addEventListener("click", onDocClick);
    syncFiltersFromParams(parseLocation());

    return () => {
      window.removeEventListener("popstate", onPopOrHash);
      window.removeEventListener("hashchange", onPopOrHash);
      document.removeEventListener("click", onDocClick);
    };
  }, [navigate, syncFiltersFromParams]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(STORAGE_COMMUNITY_KEY, JSON.stringify(community));
  }, [community]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LOCATIONS_KEY, JSON.stringify(locationsByVariant));
  }, [locationsByVariant]);

  const activeLocation = locationsByVariant[route.variant] || DEFAULT_LOCATION;

  const setActiveLocation = useCallback(
    (nextLoc) => {
      setLocationsByVariant((prev) => ({
        ...prev,
        [route.variant]: nextLoc,
      }));
    },
    [route.variant]
  );

  const openLocationModal = useCallback((productName = "") => {
    setLocationProductContext(typeof productName === "string" ? productName : "");
    setLocationModalOpen(true);
  }, []);

  const showToast = (message, actionText = "", actionHref = "") => {
    setToast({ message, actionText, actionHref });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  };

  const handleAddToCart = (product, qty = 1, variant = null) => {
    const unitPrice = variant?.price ?? product.price;
    const variantLabel = variant?.label || "";
    const resolvedSku = variant?.sku || product.sku;
    const key = `${product.id}__${variantLabel}`;

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + qty } : item));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          sku: resolvedSku,
          name: product.name,
          imageUrl: product.imageUrl,
          price: unitPrice,
          variantLabel,
          deliveryEstimate: product.deliveryEstimate,
          qty,
        },
      ];
    });
    setCartDrawerOpen(true);
  };

  const handleToggleHelpful = (productId, reviewId) => {
    setCommunity((prev) => {
      const entry = prev[productId] || { reviews: [], qa: [], helpfulVotes: {} };
      return {
        ...prev,
        [productId]: {
          ...entry,
          helpfulVotes: {
            ...entry.helpfulVotes,
            [reviewId]: !entry.helpfulVotes?.[reviewId],
          },
        },
      };
    });
  };

  const handleSubmitCommunity = (productId, payload) => {
    setCommunity((prev) => {
      const entry = prev[productId] || { reviews: [], qa: [], helpfulVotes: {} };
      if (payload.type === "review") {
        return {
          ...prev,
          [productId]: {
            ...entry,
            reviews: [
              {
                id: `rev-${Date.now()}`,
                author: payload.author,
                role: "Customer • Just Posted",
                date: "Today",
                title: payload.body.slice(0, 52) + (payload.body.length > 52 ? "…" : ""),
                body: payload.body,
                helpful: 0,
              },
              ...entry.reviews,
            ],
          },
        };
      }
      return {
        ...prev,
        [productId]: {
          ...entry,
          qa: [
            {
              id: `qa-${Date.now()}`,
              author: payload.author,
              date: "Today",
              question: payload.body,
              answer:
                "Thank you! Your question has been routed to Sonny's Technical Support (typical response < 2 business hours).",
              answeredBy: "Sonny's Support Queue",
            },
            ...entry.qa,
          ],
        },
      };
    });
    showToast(payload.type === "review" ? "Field note posted!" : "Technical question submitted!");
  };

  const handlePlaceDemoOrder = () => {
    const orderId = `SD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrders((prev) => ({
      ...prev,
      [orderId]: {
        id: orderId,
        status: "Order Confirmed — Preparing for Dispatch",
        eta: "Estimated delivery in 2–3 business days",
        warehouse: "Indianapolis Distribution Center",
        items: cart.map((i) => ({ name: i.name, sku: i.sku, qty: i.qty, price: i.price })),
      },
    }));
    setCart([]);
    setCartDrawerOpen(false);
    navigate(`/track-order?order=${encodeURIComponent(orderId)}`);
  };

  // Clear & navigate helpers
  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategories([]);
    setSelectedSubcategory(null);
    setSelectedBrands([]);
    setSelectedSpecs([]);
    setSelectedAvailability([]);
    setClearanceOnly(false);
    setMinPrice(0);
    setMaxPrice(3500);
  };

  const goToCategoryOrProducts = (cat) => {
    setSelectedSubcategory(null);
    setSelectedCategories([cat]);
    if (SUBCATEGORIES_BY_CATEGORY[cat]?.length) {
      navigate(`/category/${encodeURIComponent(cat)}`);
    } else {
      navigate(`/products?category=${encodeURIComponent(cat)}`);
    }
  };

  const goToEquipmentProducts = (cat, equipment) => {
    setSelectedCategories([cat]);
    setSelectedSubcategory(equipment);
    navigate(
      `/products?category=${encodeURIComponent(cat)}&equipment=${encodeURIComponent(equipment.name)}`
    );
  };

  const isProductsPage = route.path === "/products" || route.path === "/catalog";
  const isCategoryPage = route.path.startsWith("/category/");
  const isShopPage = route.path === "/shop";
  const isKnownSubRoute =
    isShopPage ||
    isCategoryPage ||
    isProductsPage ||
    route.path.startsWith("/product/") ||
    ["/cart", "/track-order", "/tech-support"].includes(route.path);
  const isLandingView = route.path === "/" || !isKnownSubRoute;

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedCategories.length > 0 ||
    Boolean(selectedSubcategory) ||
    selectedBrands.length > 0 ||
    selectedSpecs.length > 0 ||
    selectedAvailability.length > 0 ||
    clearanceOnly ||
    minPrice > 0 ||
    maxPrice < 3500;

  // Directory Sidebar Props (for /shop and /category/:name — thin department nav)
  const directorySidebarProps = {
    onSelectCategory: (cat) => goToCategoryOrProducts(cat),
    onShopAllParts: () => {
      clearAllFilters();
      navigate("/products");
    },
    onShopClearance: () => {
      clearAllFilters();
      setClearanceOnly(true);
      navigate("/products?clearance=1");
    },
    onSearchJump: (q) => {
      clearAllFilters();
      setSearchQuery(q);
      navigate(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
    },
  };

  // Faceted Filter Sidebar Props (for /products — dynamic price, specs, brands, availability)
  const facetSidebarProps = {
    searchQuery,
    selectedCategories,
    selectedBrands,
    selectedSpecs,
    selectedAvailability,
    minPrice,
    maxPrice,
    clearanceOnly,
    hasActiveFilters,
    onSearchChange: setSearchQuery,
    onToggleCategory: (cat) => {
      setSelectedSubcategory(null);
      setSelectedCategories((prev) =>
        prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
      );
    },
    onToggleBrand: (brand) =>
      setSelectedBrands((prev) =>
        prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
      ),
    onToggleSpec: (spec) =>
      setSelectedSpecs((prev) =>
        prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
      ),
    onToggleAvailability: (status) =>
      setSelectedAvailability((prev) =>
        prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
      ),
    onMinPriceChange: setMinPrice,
    onMaxPriceChange: setMaxPrice,
    onToggleClearance: setClearanceOnly,
    onClearAll: () => {
      clearAllFilters();
      navigate("/products");
    },
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <Header
        variant={route.variant}
        currentRoute={route.path}
        cartCount={cartCount}
        searchQuery={searchQuery}
        location={activeLocation}
        onSelectLocation={setActiveLocation}
        onOpenLocationModal={() => openLocationModal("")}
        onShowToast={(msg) => showToast(msg)}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          navigate(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
        }}
        onOpenVisualSearch={() => visualDialogRef.current?.showModal()}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        onNavigate={navigate}
      />

      <main
        id="main-content"
        className={
          isLandingView
            ? "main-content-full"
            : route.path.startsWith("/product/")
            ? "main-content main-content--pdp"
            : "container main-content"
        }
        tabIndex={-1}
      >
        {isLandingView && <LandingPage />}

        {isShopPage && (
          <ShopHome
            sidebarProps={directorySidebarProps}
            location={activeLocation}
            onOpenLocationModal={() => openLocationModal("")}
            onSelectCategory={goToCategoryOrProducts}
            onSelectBrand={(brand) => {
              clearAllFilters();
              setSelectedBrands([brand]);
              navigate(`/products?brand=${encodeURIComponent(brand)}`);
            }}
            onShopAllParts={() => {
              clearAllFilters();
              navigate("/products");
            }}
            onAddToCart={handleAddToCart}
          />
        )}

        {isCategoryPage && (
          <CategoryPage
            categoryName={decodeURIComponent(route.path.replace("/category/", ""))}
            sidebarProps={directorySidebarProps}
            onBackToShop={() => {
              clearAllFilters();
              navigate("/shop");
            }}
            onShopAllCategory={(cat) => {
              setSelectedCategories([cat]);
              setSelectedSubcategory(null);
              navigate(`/products?category=${encodeURIComponent(cat)}`);
            }}
            onSelectEquipment={goToEquipmentProducts}
          />
        )}

        {isProductsPage && (
          <ProductsPage
            location={activeLocation}
            searchQuery={searchQuery}
            selectedCategories={selectedCategories}
            selectedSubcategory={selectedSubcategory}
            selectedBrands={selectedBrands}
            selectedSpecs={selectedSpecs}
            selectedAvailability={selectedAvailability}
            clearanceOnly={clearanceOnly}
            minPrice={minPrice}
            maxPrice={maxPrice}
            sort={sort}
            sidebarProps={facetSidebarProps}
            onToggleCategory={facetSidebarProps.onToggleCategory}
            onClearSubcategory={() => setSelectedSubcategory(null)}
            onToggleBrand={facetSidebarProps.onToggleBrand}
            onToggleSpec={facetSidebarProps.onToggleSpec}
            onToggleAvailability={facetSidebarProps.onToggleAvailability}
            onToggleClearance={setClearanceOnly}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            onSortChange={setSort}
            onClearSearch={() => setSearchQuery("")}
            onClearAll={facetSidebarProps.onClearAll}
            onAddToCart={handleAddToCart}
          />
        )}

        {route.path.startsWith("/product/") && (
          <ProductDetailPage
            variant={route.variant}
            productId={decodeURIComponent(route.path.replace("/product/", ""))}
            location={activeLocation}
            communityState={community}
            onToggleHelpful={handleToggleHelpful}
            onSubmitCommunity={handleSubmitCommunity}
            onAddToCart={handleAddToCart}
          />
        )}

        {route.path === "/cart" && (
          <div style={{ paddingBlock: "0.75rem 2.5rem" }}>
            <CartPage
              cart={cart}
              onUpdateQty={(idx, nextQty) =>
                setCart((prev) => prev.map((item, i) => (i === idx ? { ...item, qty: nextQty } : item)))
              }
              onRemoveItem={(idx) => setCart((prev) => prev.filter((_, i) => i !== idx))}
              onPlaceDemoOrder={handlePlaceDemoOrder}
            />
          </div>
        )}

        {route.path === "/track-order" && (
          <div style={{ paddingBlock: "0.75rem 2.5rem" }}>
            <TrackOrderPage orders={orders} initialOrderId={route.params.get("order") || ""} />
          </div>
        )}

        {route.path === "/tech-support" && (
          <div style={{ paddingBlock: "0.75rem 2.5rem" }}>
            <TechSupportPage onShowToast={(msg) => showToast(msg)} />
          </div>
        )}
      </main>

      <Footer />

      <CartDrawer
        isOpen={cartDrawerOpen}
        cart={cart}
        onClose={() => setCartDrawerOpen(false)}
        onUpdateQty={(idx, nextQty) =>
          setCart((prev) => prev.map((item, i) => (i === idx ? { ...item, qty: nextQty } : item)))
        }
        onRemoveItem={(idx) => setCart((prev) => prev.filter((_, i) => i !== idx))}
        onPlaceDemoOrder={handlePlaceDemoOrder}
        onNavigate={navigate}
      />

      {route.variant === "prototype-1" && (
        <LocationModal
          isOpen={locationModalOpen}
          location={activeLocation}
          productContextName={locationProductContext}
          onSelectLocation={setActiveLocation}
          onClose={() => setLocationModalOpen(false)}
          onShowToast={(msg) => showToast(msg)}
        />
      )}

      {route.variant === "prototype-2" && (
        <FloatingLocationWidget
          location={activeLocation}
          onSelectLocation={setActiveLocation}
          onShowToast={(msg) => showToast(msg)}
        />
      )}

      {!consentSaved && (
        <aside className="cookie-bar" aria-label="Cookie preferences">
          <span>We use essential cookies to remember your cart and filter settings.</span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minBlockSize: 32, padding: "0.25rem 0.75rem", fontSize: "0.78rem" }}
            onClick={() => {
              localStorage.setItem(STORAGE_CONSENT_KEY, "true");
              setConsentSaved(true);
            }}
          >
            Accept
          </button>
        </aside>
      )}

      <dialog
        ref={visualDialogRef}
        className="app-dialog"
        closedby="any"
        aria-labelledby="visual-search-title"
      >
        <div className="dialog-body">
          <div className="dialog-header">
            <h2 id="visual-search-title" style={{ margin: 0, fontSize: "1.2rem" }}>
              Visual Part Search
            </h2>
            <button
              type="button"
              className="btn btn-outline"
              style={{ minBlockSize: 36 }}
              onClick={() => visualDialogRef.current?.close()}
            >
              Close
            </button>
          </div>
          <p style={{ marginBlockStart: 0, color: "var(--text-secondary)", fontSize: "0.92rem" }}>
            Identify replacement car wash parts by selecting a sample part photo:
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: "0.75rem",
              marginBlock: "1rem",
            }}
          >
            {[
              {
                id: "10004339",
                label: "Conveyor Shock Hose",
                img: "https://cdn11.bigcommerce.com/s-c41e51jmii/images/stencil/650x650/products/47573/106810/10004339__18308.1647649635.jpg?c=1",
              },
              {
                id: "40011176",
                label: "Danfoss Hyd. Motor",
                img: "https://cdn11.bigcommerce.com/s-c41e51jmii/images/stencil/650x650/products/41679/139887/40011176__22822.1731948125.jpg?c=1",
              },
              {
                id: "Central_Vac_Hose_45_50ft",
                label: "Central Vac Hose",
                img: "https://cdn11.bigcommerce.com/s-c41e51jmii/images/stencil/650x650/products/48225/125638/Central_Vac_Hose_45_50ft__60919.1696314147.jpg?c=1",
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className="btn btn-outline"
                style={{ flexDirection: "column", padding: "0.75rem" }}
                onClick={() => {
                  visualDialogRef.current?.close();
                  navigate(`/product/${encodeURIComponent(item.id)}`);
                }}
              >
                <img src={item.img} alt={item.label} style={{ blockSize: 64, objectFit: "contain" }} />
                <span style={{ fontSize: "0.78rem" }}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </dialog>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <div style={{ flex: 1, fontSize: "0.9rem", fontWeight: 600 }}>{toast.message}</div>
          {toast.actionText && (
            <a
              href={toast.actionHref}
              className="btn btn-primary"
              style={{ minBlockSize: 34, padding: "0.3rem 0.75rem", fontSize: "0.82rem" }}
            >
              {toast.actionText}
            </a>
          )}
        </div>
      )}
    </>
  );
}
