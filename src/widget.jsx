import { createRoot } from "react-dom/client";
import { ChatAssistant } from "./components/ChatAssistant";
import chatStyles from "./components/ChatAssistant.css?inline";

// Capture this synchronously: currentScript is null after DOMContentLoaded.
const script = document.currentScript;
const scriptUrl = new URL(script?.src || location.href);
const apiUrl = new URL(script?.dataset.apiUrl || "/api/chat", scriptUrl).href;
const productBaseUrl = new URL(script?.dataset.shopUrl || "/", scriptUrl).href;
const nonce = script?.nonce;
const hostId = "sonnys-chat-widget";

function mount() {
  if (document.getElementById(hostId)) return;
  const host = document.createElement("div");
  host.id = hostId;
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  if (nonce) style.nonce = nonce;
  style.textContent = `
    :host { all: initial; position: fixed; inset: 0; pointer-events: none;
      z-index: 2147483000; color-scheme: light; }
    .widget { font: clamp(13px, calc(11px + 0.25vw), 14px)/1.45 Arial, sans-serif;
      color: #0f172a; --chat-safe-top: 8px;
      --sonnys-blue: #004c97; --burgundy-700: #7d192b; --burgundy-100: #fdf2f4;
      --navy-900: #0b1f3a; --border: #dce3ec; --border-strong: #bac6d6;
      --text-primary: #0f172a; --text-muted: #64748b; --surface-subtle: #eaeff5;
      --shadow-sm: 0 1px 3px #0b1f3a10; }
    *, *::before, *::after { box-sizing: border-box; }
    button, input { font: inherit; }
    button:focus-visible, input:focus-visible, a:focus-visible {
      outline: 3px solid #f5b800; outline-offset: 2px;
    }
    .chat-assistant-root { pointer-events: auto; }
    .chat-messages { min-height: 0; overscroll-behavior: contain; }
    ${chatStyles}
  `;
  const container = document.createElement("div");
  container.className = "widget";
  const pageFont = getComputedStyle(document.querySelector("main") || document.body);
  container.style.fontFamily = script?.dataset.fontFamily || pageFont.fontFamily;
  container.style.fontStyle = pageFont.fontStyle;
  container.style.letterSpacing = pageFont.letterSpacing;
  let scheduled = false;
  const updateSafeTop = () => {
    scheduled = false;
    const headerBottom = [...document.querySelectorAll("header, nav, [role='banner']")]
      .filter((element) => !host.contains(element))
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width >= innerWidth * 0.5 && rect.bottom > 0 && rect.top < 220 && rect.height <= 220)
      .reduce((bottom, rect) => Math.max(bottom, rect.bottom), 0);
    container.style.setProperty("--chat-safe-top", `${Math.ceil(Math.min(headerBottom + 8, innerHeight * 0.45))}px`);
  };
  const scheduleSafeTop = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateSafeTop);
  };
  shadow.append(style, container);
  document.body.append(host);
  updateSafeTop();
  addEventListener("resize", scheduleSafeTop);
  addEventListener("scroll", scheduleSafeTop, { passive: true });
  document.addEventListener("click", scheduleSafeTop);
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(scheduleSafeTop);
    document.querySelectorAll("header, nav, [role='banner']").forEach((element) => observer.observe(element));
  }
  createRoot(container).render(
    <ChatAssistant
      apiUrl={apiUrl}
      productBaseUrl={productBaseUrl}
      onNavigate={(route) => {
        const url = new URL(route, productBaseUrl);
        if (["https:", "http:"].includes(url.protocol)) {
          window.open(url.href, "_blank", "noopener,noreferrer");
        }
      }}
    />
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount, { once: true });
} else {
  mount();
}
