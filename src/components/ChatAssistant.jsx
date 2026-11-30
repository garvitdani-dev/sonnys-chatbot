import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bot, Check, MessageSquare, RotateCcw, Send, ShoppingCart, Sparkles, X } from "lucide-react";

const BOT_QUESTION_RE = /^(?:are you|would you like|would you prefer|do you need|do you want|did you want|can i help|could you|what (?:size|type|color|model|specification)|which (?:size|one|type)|let me know|share your)/i;

function readCookie(name) {
  if (typeof document === "undefined" || !document.cookie) return "";
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try { return decodeURIComponent(trimmed.slice(prefix.length)); }
      catch { return trimmed.slice(prefix.length); }
    }
  }
  return "";
}

function getOrCreateFallbackToken() {
  if (typeof window === "undefined") return "guest-ssr";
  const key = "sonnys_chat_guest_token";
  try {
    let token = window.sessionStorage.getItem(key);
    if (!token) {
      token = `guest-${window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
      window.sessionStorage.setItem(key, token);
    }
    return token;
  } catch {
    return `guest-${Date.now()}`;
  }
}

function isBigCommerceStorefront() {
  if (typeof window === "undefined") return false;
  return Boolean(window.__SONNYS_STOREFRONT_CART__) || /(?:^|\.)sonnysdirect\.com$/i.test(window.location.hostname);
}

function readStorefrontTokens() {
  const sfCsrfToken = readCookie("SF-CSRF-TOKEN");
  const xsrfToken = readCookie("XSRF-TOKEN");
  const guestToken = sfCsrfToken || xsrfToken || getOrCreateFallbackToken();
  return { sfCsrfToken, xsrfToken, guestToken };
}

function buildStorefrontHeaders({ sfCsrfToken, xsrfToken }) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Requested-With": "stencil-utils",
  };
  if (xsrfToken) headers["X-Xsrf-Token"] = xsrfToken;
  if (sfCsrfToken) headers["X-SF-CSRF-Token"] = sfCsrfToken;
  return headers;
}

function countCartItems(cart) {
  const groups = cart?.lineItems || {};
  return ["physicalItems", "digitalItems", "customItems", "giftCertificates"].reduce(
    (sum, group) => sum + (Array.isArray(groups[group]) ? groups[group].reduce((acc, item) => acc + (Number(item?.quantity) || 0), 0) : 0),
    0
  );
}

function notifyStorefrontCartUpdated(cart) {
  if (typeof window === "undefined") return;
  const totalQuantity = countCartItems(cart);
  try {
    if (window.jQuery) {
      window.jQuery(document.body).trigger("cart-quantity-update", totalQuantity);
    }
    document.querySelectorAll(".cart-quantity, .countPill").forEach((el) => {
      el.textContent = String(totalQuantity);
      if (totalQuantity > 0) el.classList.add("countPill--positive");
    });
    window.dispatchEvent(new CustomEvent("sonnys:cart-updated", { detail: { cartId: cart?.id || null, totalQuantity } }));
  } catch {
    // Non-fatal UI badge sync
  }
}

function formatReplyText(text) {
  return String(text || "")
    .replace(/\[\s*(?:view\s+(?:product|part|item|details?)|product\s*(?:page|link)|click\s+here|here|link)\s*\]\s*\(\s*https?:\/\/[^)\s]+\s*\)/gi, "")
    .replace(/\[([^\]]+)\]\(\s*https?:\/\/[^)\s]+\s*\)/gi, "$1")
    .replace(/(?:\s*(?:view|see|open|visit|link|url|at)\s*[:\-]?\s*)?https?:\/\/\S+/gi, "")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/\*/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\.\s*\./g, ".")
    .trim();
}

const INITIAL_MESSAGES = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Hi! I'm Sonny's AI Assistant. Ask me anything about Sonny's Direct parts (sizes, colors, SKUs, compatibility) or about Sonny's Enterprises, CarWash College, warranty, and OneWash membership!",
    products: [],
    suggestedFollowUps: [
      "Find Cyclonic Central Vacuum System, 3.5HP",
      "Show me brushes for my car wash",
      "Find a hydraulic motor with a 1-inch shaft",
    ],
  },
];

function formatTokenUsage(usage) {
  if (!usage || !Number.isFinite(usage.inputTokens)) return "";
  const input = usage.inputTokens.toLocaleString();
  const cache = (Number.isFinite(usage.cacheTokens) ? usage.cacheTokens : 0).toLocaleString();
  const output = (Number.isFinite(usage.outputTokens) ? usage.outputTokens : 0).toLocaleString();
  return `Input: ${input} · Cache: ${cache} · Output: ${output} tokens`;
}

export function ChatAssistant({ onNavigate, onAddToCart, apiUrl = "/api/chat", cartApiUrl, productBaseUrl }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [panelSize, setPanelSize] = useState(null);
  const [isResizing, setIsResizing] = useState(false);
  const [qtyByCard, setQtyByCard] = useState({});
  const [cartStatusByCard, setCartStatusByCard] = useState({});
  const windowRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const latestBotRef = useRef(null);
  const inputRef = useRef(null);
  const dragCleanupRef = useRef(null);
  const storefrontCartIdRef = useRef(null);
  const resolvedCartApiUrl = cartApiUrl || apiUrl.replace(/\/chat(?:\?.*)?$/, "/cart/add");

  useEffect(() => () => dragCleanupRef.current?.(), []);

  const fetchActiveStorefrontCart = useCallback(async () => {
    if (!isBigCommerceStorefront()) return null;
    try {
      const tokens = readStorefrontTokens();
      const res = await fetch("/api/storefront/carts", {
        method: "GET",
        credentials: "include",
        headers: buildStorefrontHeaders(tokens),
      });
      if (!res.ok) return null;
      const carts = await res.json();
      const activeCart = Array.isArray(carts) ? carts[0] : carts?.data?.[0] || carts;
      if (activeCart?.id) {
        storefrontCartIdRef.current = activeCart.id;
        return activeCart.id;
      }
      storefrontCartIdRef.current = null;
      return null;
    } catch {
      return null;
    }
  }, []);

  // Initialize storefront guest session & CSRF tokens when opening the chatbot.
  useEffect(() => {
    if (isOpen && isBigCommerceStorefront()) {
      fetchActiveStorefrontCart();
    }
  }, [isOpen, fetchActiveStorefrontCart]);

  const getCardQty = (cardKey) => Math.min(99, Math.max(1, qtyByCard[cardKey] || 1));

  const updateCardQty = (cardKey, next) => {
    const clamped = Math.min(99, Math.max(1, Number(next) || 1));
    setQtyByCard((prev) => ({ ...prev, [cardKey]: clamped }));
  };

  const handleCardAddToCart = async (prod, cardKey) => {
    const quantity = getCardQty(cardKey);
    setCartStatusByCard((prev) => ({ ...prev, [cardKey]: { status: "adding", message: "" } }));
    const tokens = readStorefrontTokens();
    const backendHeaders = { "Content-Type": "application/json" };
    if (tokens.sfCsrfToken) backendHeaders["X-SF-CSRF-Token"] = tokens.sfCsrfToken;
    if (tokens.xsrfToken) backendHeaders["X-Xsrf-Token"] = tokens.xsrfToken;
    backendHeaders["X-Guest-Token"] = tokens.guestToken;

    try {
      if (onAddToCart) {
        onAddToCart(prod, quantity);
        fetch(resolvedCartApiUrl, {
          method: "POST",
          headers: backendHeaders,
          body: JSON.stringify({
            productId: prod.productId || prod.id,
            variantId: prod.variantId ?? null,
            sku: prod.sku,
            quantity,
            guestToken: tokens.guestToken,
          }),
        }).catch(() => {});
        setCartStatusByCard((prev) => ({
          ...prev,
          [cardKey]: { status: "added", message: `Added ${quantity} to cart` },
        }));
        return;
      }

      if (isBigCommerceStorefront()) {
        const activeCartId = (await fetchActiveStorefrontCart()) || storefrontCartIdRef.current;
        const freshTokens = readStorefrontTokens();
        const endpoint = activeCartId
          ? `/api/storefront/carts/${encodeURIComponent(activeCartId)}/items`
          : "/api/storefront/carts";
        const lineItem = {
          quantity,
          productId: Number(prod.productId || prod.id),
        };
        if (prod.variantId) lineItem.variantId = Number(prod.variantId);

        const bcRes = await fetch(endpoint, {
          method: "POST",
          credentials: "include",
          headers: buildStorefrontHeaders(freshTokens),
          body: JSON.stringify({ lineItems: [lineItem] }),
        });

        const bcData = await bcRes.json().catch(() => ({}));
        if (!bcRes.ok) {
          throw new Error(bcData?.title || bcData?.detail || "Could not add item to store cart");
        }
        if (bcData?.id) storefrontCartIdRef.current = bcData.id;
        notifyStorefrontCartUpdated(bcData);

        fetch(resolvedCartApiUrl, {
          method: "POST",
          headers: backendHeaders,
          body: JSON.stringify({
            productId: prod.productId || prod.id,
            variantId: prod.variantId ?? null,
            sku: prod.sku,
            quantity,
            cartId: bcData?.id || "",
            guestToken: freshTokens.guestToken,
            sfCsrfToken: freshTokens.sfCsrfToken,
            xsrfToken: freshTokens.xsrfToken,
          }),
        }).catch(() => {});

        setCartStatusByCard((prev) => ({
          ...prev,
          [cardKey]: {
            status: "added",
            message: `Added ${quantity} to cart`,
            cartUrl: "/cart.php",
          },
        }));
        return;
      }

      const apiRes = await fetch(resolvedCartApiUrl, {
        method: "POST",
        headers: backendHeaders,
        body: JSON.stringify({
          productId: prod.productId || prod.id,
          variantId: prod.variantId ?? null,
          sku: prod.sku,
          quantity,
          guestToken: tokens.guestToken,
          sfCsrfToken: tokens.sfCsrfToken,
          xsrfToken: tokens.xsrfToken,
        }),
      });
      const apiData = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        throw new Error(apiData?.error || "Could not add item to cart");
      }
      setCartStatusByCard((prev) => ({
        ...prev,
        [cardKey]: {
          status: "added",
          message: `Added ${quantity} (${apiData.totalQuantity} in cart)`,
        },
      }));
    } catch (error) {
      setCartStatusByCard((prev) => ({
        ...prev,
        [cardKey]: {
          status: "error",
          message: error.message || "Please open product page to add",
        },
      }));
    }
  };

  const startResize = (axes, e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const panel = windowRef.current;
    if (!panel) return;
    e.preventDefault();
    dragCleanupRef.current?.();
    const rect = panel.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = rect.width;
    const startHeight = rect.height;
    setIsResizing(true);

    const onMove = (moveEvent) => {
      const maxWidth = Math.max(340, window.innerWidth - 28);
      const maxHeight = Math.max(380, window.innerHeight - 96);
      setPanelSize({
        width: axes.includes("left")
          ? Math.round(Math.min(maxWidth, Math.max(320, startWidth + (startX - moveEvent.clientX))))
          : Math.round(startWidth),
        height: axes.includes("top")
          ? Math.round(Math.min(maxHeight, Math.max(360, startHeight + (startY - moveEvent.clientY))))
          : Math.round(startHeight),
      });
    };

    const stopDrag = () => {
      setIsResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("pointercancel", stopDrag);
      dragCleanupRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("pointercancel", stopDrag);
    dragCleanupRef.current = stopDrag;
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = messagesContainerRef.current;
    if (container) {
      const lastMsg = messages[messages.length - 1];
      if (loading) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      } else if (messages.length > 1 && lastMsg?.role === "assistant" && latestBotRef.current) {
        const top =
          latestBotRef.current.getBoundingClientRect().top -
          container.getBoundingClientRect().top +
          container.scrollTop -
          10;
        container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }
    const timer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(timer);
  }, [isOpen, messages, loading]);

  const sendQuery = async (textToSend) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      content: query,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          message: query,
          history: messages
            .filter((m) => m.id !== "welcome")
            .map((m) => ({
              role: m.role,
              content: m.content,
              productIds: m.role === "assistant" ? (m.products || []).map((product) => product.id) : undefined,
            })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error("Chat request failed");
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: "assistant",
          content:
            formatReplyText(data.reply) ||
            "I couldn't find a close match. What type or specification do you need?",
          tokenLabel: formatTokenUsage(data.usage),
          products: Array.isArray(data.products) ? data.products : [],
          suggestedFollowUps: Array.isArray(data.suggestedFollowUps)
            ? data.suggestedFollowUps.filter((q) => typeof q === "string" && q.trim() && !BOT_QUESTION_RE.test(q.trim()))
            : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            "I'm having trouble connecting right now. Please try again shortly or call Sonny's Support at 1-800-327-8723.",
          products: [],
          suggestedFollowUps: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleProductClick = (route) => {
    onNavigate(route);
    if (window.innerWidth <= 768) {
      setIsOpen(false);
    }
  };

  return (
    <div className="chat-assistant-root">
      {isOpen && (
        <section
          ref={windowRef}
          className={`chat-widget-window${isResizing ? " is-resizing" : ""}`}
          style={panelSize ? { inlineSize: `${panelSize.width}px`, blockSize: `${panelSize.height}px` } : undefined}
          role="dialog"
          aria-label="Sonny's AI Support & Parts Assistant"
        >
          <div
            className="chat-resize-handle chat-resize-handle--corner"
            title="Drag to resize window (double-click to reset)"
            aria-label="Resize chat window corner"
            onPointerDown={(e) => startResize(["left", "top"], e)}
            onDoubleClick={() => setPanelSize(null)}
          />
          <div
            className="chat-resize-handle chat-resize-handle--top"
            aria-label="Resize chat window height"
            onPointerDown={(e) => startResize(["top"], e)}
          />
          <div
            className="chat-resize-handle chat-resize-handle--left"
            aria-label="Resize chat window width"
            onPointerDown={(e) => startResize(["left"], e)}
          />
          <header className="chat-widget-header">
            <div className="chat-widget-header__info">
              <div className="chat-avatar-badge">
                <Bot size={20} color="#ffffff" />
              </div>
              <div>
                <div className="chat-widget-title">
                  Sonny&apos;s AI Assistant <Sparkles size={13} color="#f6d444" />
                </div>
                <div className="chat-widget-status">
                  <span className="chat-status-dot" /> Online
                </div>
              </div>
            </div>

            <div className="chat-widget-header__actions">
              <button
                type="button"
                className="chat-icon-btn"
                title="Reset conversation"
                aria-label="Reset conversation"
                disabled={loading}
                onClick={() => setMessages(INITIAL_MESSAGES)}
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="chat-icon-btn"
                title="Minimize chat"
                aria-label="Close AI Assistant"
                onClick={() => setIsOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
          </header>

          <div ref={messagesContainerRef} className="chat-messages" role="log" aria-live="polite">
            {messages.map((msg, idx) => {
              const isLastMessage = idx === messages.length - 1;
              return (
                <div
                  key={msg.id}
                  ref={isLastMessage && msg.role === "assistant" ? latestBotRef : null}
                  className={`chat-bubble-row ${msg.role === "user" ? "is-user" : "is-bot"}`}
                >
                  <div className={`chat-bubble ${msg.role === "user" ? "chat-bubble--user" : "chat-bubble--bot"}`}>
                    {msg.content}
                  </div>
                  {isLastMessage && msg.role === "assistant" && msg.tokenLabel && (
                    <div className="chat-token-usage" aria-label={msg.tokenLabel}>
                      {msg.tokenLabel}
                    </div>
                  )}

                {msg.products?.length > 0 && (
                  <div className="chat-products-list" aria-label="Recommended products">
                    {msg.products.map((prod) => {
                      const productHref = productBaseUrl ? new URL(prod.route, productBaseUrl).href : prod.route;
                      const cardKey = `${msg.id}:${prod.id}:${prod.variantId || "base"}`;
                      const qty = getCardQty(cardKey);
                      const cartState = cartStatusByCard[cardKey];
                      return (
                        <div key={cardKey} className="chat-product-card">
                          <div className="chat-product-card__body">
                            {prod.imageUrl && (
                              <a
                                href={productHref}
                                className="chat-product-card__media"
                                aria-label={`View ${prod.name}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleProductClick(productHref);
                                }}
                              >
                                <img
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  loading="lazy"
                                  onError={(e) => {
                                    if (e.currentTarget.parentElement) e.currentTarget.parentElement.style.display = "none";
                                  }}
                                />
                              </a>
                            )}
                            <div className="chat-product-card__meta">
                              <a
                                href={productHref}
                                className="chat-product-card__title-link"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleProductClick(productHref);
                                }}
                              >
                                <strong>{prod.name}</strong>
                              </a>
                              <span className="chat-product-card__sub">
                                {prod.brand ? `${prod.brand} • ` : ""}SKU: {prod.sku}
                              </span>
                              {prod.matchNote && (
                                <span className="chat-product-card__tag">{prod.matchNote}</span>
                              )}
                              <div className="chat-product-card__foot">
                                <span className="chat-product-card__price">{prod.priceDisplay}</span>
                                <a
                                  href={productHref}
                                  className="chat-product-card__link"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleProductClick(productHref);
                                  }}
                                >
                                  View Part <ArrowUpRight size={13} />
                                </a>
                              </div>
                            </div>
                          </div>

                          <div className="chat-product-card__footer">
                            {prod.requiresOptionSelection ? (
                              <div className="chat-product-card__actions">
                                <a
                                  href={productHref}
                                  className="chat-add-btn chat-add-btn--options"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleProductClick(productHref);
                                  }}
                                >
                                  Select Options <ArrowUpRight size={14} />
                                </a>
                              </div>
                            ) : (
                              <div className="chat-product-card__actions">
                                <div className="chat-qty-stepper" aria-label={`Quantity for ${prod.name}`}>
                                  <button
                                    type="button"
                                    disabled={qty <= 1 || cartState?.status === "adding"}
                                    aria-label={`Decrease quantity for ${prod.name}`}
                                    onClick={() => updateCardQty(cardKey, qty - 1)}
                                  >
                                    −
                                  </button>
                                  <span>{qty}</span>
                                  <button
                                    type="button"
                                    disabled={qty >= 99 || cartState?.status === "adding"}
                                    aria-label={`Increase quantity for ${prod.name}`}
                                    onClick={() => updateCardQty(cardKey, qty + 1)}
                                  >
                                    +
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  className={`chat-add-btn${cartState?.status === "added" ? " is-added" : ""}`}
                                  disabled={cartState?.status === "adding"}
                                  onClick={() => handleCardAddToCart(prod, cardKey)}
                                >
                                  {cartState?.status === "adding" ? (
                                    "Adding..."
                                  ) : cartState?.status === "added" ? (
                                    <>
                                      <Check size={14} /> Added
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingCart size={14} /> Add to Cart
                                    </>
                                  )}
                                </button>
                              </div>
                            )}

                            {cartState?.message && (
                              <div className={`chat-cart-feedback${cartState.status === "error" ? " is-error" : ""}`}>
                                <span>{cartState.message}</span>
                                {cartState.cartUrl && (
                                  <a
                                    href={productBaseUrl ? new URL(cartState.cartUrl, productBaseUrl).href : cartState.cartUrl}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      handleProductClick(productBaseUrl ? new URL(cartState.cartUrl, productBaseUrl).href : cartState.cartUrl);
                                    }}
                                  >
                                    View Cart <ArrowUpRight size={12} />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {msg.suggestedFollowUps?.length > 0 && !loading && (
                  <div className="chat-followups">
                    {msg.suggestedFollowUps.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="chat-followup-pill"
                        onClick={() => sendQuery(q)}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              );
            })}

            {loading && (
              <div className="chat-bubble-row is-bot">
                <div className="chat-bubble chat-bubble--bot chat-typing-dots" aria-label="Assistant is typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          <form
            className="chat-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask about parts, size, color, or Sonny's..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              aria-label="Ask Sonny's AI Assistant"
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`chat-launcher-btn ${isOpen ? "is-open" : ""}`}
        aria-label={isOpen ? "Close Sonny's AI Assistant" : "Open Sonny's AI Assistant"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((o) => !o)}
      >
        {isOpen ? <X size={22} /> : <MessageSquare size={22} />}
        <span className="chat-launcher-label">Ask Sonny&apos;s AI</span>
      </button>
    </div>
  );
}
