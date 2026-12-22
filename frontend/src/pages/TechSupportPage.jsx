import { useState } from "react";
import { PhoneCall } from "lucide-react";

export function TechSupportPage({ onShowToast }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [desc, setDesc] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    onShowToast("Support ticket submitted! Case #SC-2026-104 created.");
    setName("");
    setEmail("");
    setDesc("");
  };

  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="/shop">Shop</a> <span>›</span> <span>Technical Support</span>
      </nav>

      <h1 className="section-title" style={{ marginBlockEnd: "1rem" }}>
        Technical Support
      </h1>

      <div className="urgent-banner">
        <div>
          <strong style={{ fontSize: "1.05rem", color: "var(--navy-900)" }}>
            Tunnel Down or Urgent Part Fitment Question?
          </strong>
          <div style={{ fontSize: "0.9rem", marginBlockStart: "0.25rem" }}>
            Equipment Support: <strong>1-800-327-8723 (Option 4)</strong> • Controls Support:{" "}
            <strong>Option 5 → Option 1</strong>
          </div>
        </div>
        <a href="tel:18003278723" className="btn btn-primary">
          <PhoneCall size={17} />
          Call 1-800-327-8723 Now
        </a>
      </div>

      <div className="summary-card" style={{ maxInlineSize: 720 }}>
        <h2 style={{ marginTop: 0, fontSize: "1.15rem", color: "var(--navy-900)" }}>
          Submit a Support Ticket
        </h2>
        <form
          className="feedback-form"
          style={{ background: "#fff", border: 0, padding: 0 }}
          onSubmit={handleSubmit}
        >
          <div className="form-field">
            <label htmlFor="sup-name">Contact Name</label>
            <input
              id="sup-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="sup-email">Email</label>
            <input
              id="sup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="sup-desc">Equipment / Part Details</label>
            <textarea
              id="sup-desc"
              rows={4}
              required
              placeholder="Include part SKU or conveyor/equipment model..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary" style={{ alignSelf: "flex-start" }}>
            Submit Ticket
          </button>
        </form>
      </div>
    </>
  );
}
