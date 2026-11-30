import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bot, MessageSquare, RotateCcw, Send, Sparkles, X } from "lucide-react";

const BOT_QUESTION_RE = /^(?:are you|would you like|would you prefer|do you need|do you want|did you want|can i help|could you|what (?:size|type|color|model|specification)|which (?:size|one|type)|let me know|share your)/i;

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

export function ChatAssistant({ onNavigate, apiUrl = "/api/chat", productBaseUrl }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [panelSize, setPanelSize] = useState(null);
  const [isResizing, setIsResizing] = useState(false);
  const windowRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const latestBotRef = useRef(null);
  const inputRef = useRef(null);
  const dragCleanupRef = useRef(null);

  useEffect(() => () => dragCleanupRef.current?.(), []);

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
                    {msg.products.map((prod) => (
                      <a
                        key={prod.id}
                        href={productBaseUrl ? new URL(prod.route, productBaseUrl).href : prod.route}
                        className="chat-product-card"
                        onClick={(e) => {
                          e.preventDefault();
                          handleProductClick(productBaseUrl ? new URL(prod.route, productBaseUrl).href : prod.route);
                        }}
                      >
                        {prod.imageUrl && (
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                        <div className="chat-product-card__meta">
                          <strong>{prod.name}</strong>
                          <span className="chat-product-card__sub">
                            {prod.brand ? `${prod.brand} • ` : ""}SKU: {prod.sku}
                          </span>
                          {prod.matchNote && (
                            <span className="chat-product-card__tag">{prod.matchNote}</span>
                          )}
                          <div className="chat-product-card__foot">
                            <span className="chat-product-card__price">{prod.priceDisplay}</span>
                            <span className="chat-product-card__link">
                              View Part <ArrowUpRight size={13} />
                            </span>
                          </div>
                        </div>
                      </a>
                    ))}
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
