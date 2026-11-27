import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bot, MessageSquare, RotateCcw, Send, Sparkles, X } from "lucide-react";

const INITIAL_MESSAGES = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Hi! I'm Sonny's AI Assistant. Ask me anything about Sonny's Direct parts (sizes, colors, SKUs, compatibility) or about Sonny's Enterprises, CarWash College, warranty, and OneWash membership!",
    tokenLabel: "Preset message · 0 tokens",
    products: [],
    suggestedFollowUps: [
      "Find a 45ft blue central vacuum hose",
      "Tell me about Sonny's warranty & CarWash College",
      "Need hydraulic motors or 15HP blower motors",
    ],
  },
];

export function ChatAssistant({ onNavigate, apiUrl = "/api/chat", productBaseUrl }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen, messages, loading]);

  const sendQuery = async (textToSend) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      content: query,
      tokenLabel: "Calculating input tokens…",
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
          history: nextHistory
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error("Chat request failed");
      const inputTokens = data.usage?.inputTokens;
      const outputTokens = data.usage?.outputTokens;
      const embeddingTokens = data.usage?.embeddingTokens;
      setMessages((prev) => [
        ...prev.map((message) =>
          message.id === userMsg.id
            ? {
                ...message,
                tokenLabel: Number.isFinite(inputTokens)
                  ? `Request input: ${inputTokens.toLocaleString()} tokens${embeddingTokens > 0 ? ` · Retrieval: ${embeddingTokens.toLocaleString()} tokens` : ""}`
                  : "Input usage unavailable",
              }
            : message
        ),
        {
          id: `bot-${Date.now()}`,
          role: "assistant",
          content:
            data.reply ||
            "I looked through Sonny's skill knowledge base—could you share a bit more detail or SKU?",
          tokenLabel: Number.isFinite(outputTokens)
            ? `Output: ${outputTokens.toLocaleString()} tokens`
            : "Output usage unavailable",
          products: Array.isArray(data.products) ? data.products : [],
          suggestedFollowUps: Array.isArray(data.suggestedFollowUps)
            ? data.suggestedFollowUps
            : [],
          activeSkills: Array.isArray(data.routing?.activeSkills)
            ? data.routing.activeSkills
            : [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev.map((message) =>
          message.id === userMsg.id
            ? { ...message, tokenLabel: "Input usage unavailable" }
            : message
        ),
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            "I couldn't reach the RAG assistant server just now. Make sure the backend is running or call Sonny's Support at 1-800-327-8723.",
          tokenLabel: "No model output",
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
          className="chat-widget-window"
          role="dialog"
          aria-label="Sonny's AI Support & Parts Assistant"
        >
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

          <div className="chat-messages" role="log" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble-row ${msg.role === "user" ? "is-user" : "is-bot"}`}
              >
                <div className={`chat-bubble ${msg.role === "user" ? "chat-bubble--user" : "chat-bubble--bot"}`}>
                  {msg.activeSkills?.length > 0 && (
                    <div className="chat-skill-badges" aria-label="Matched skills">
                      {msg.activeSkills.map((sk) => (
                        <span key={sk.id} className="chat-skill-pill" title={`Routed via ${sk.filename} (MD5: ${sk.md5?.slice(0, 8)})`}>
                          {sk.title}
                        </span>
                      ))}
                    </div>
                  )}
                  {msg.content}
                </div>
                <div className="chat-token-usage" aria-label={msg.tokenLabel}>
                  {msg.tokenLabel}
                </div>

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
                        {prod.imageUrl && <img src={prod.imageUrl} alt={prod.name} loading="lazy" />}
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
            ))}

            {loading && (
              <div className="chat-bubble-row is-bot">
                <div className="chat-bubble chat-bubble--bot chat-typing-dots" aria-label="Assistant is typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={endRef} />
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
