"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Loader2,
  RefreshCw,
} from "lucide-react";

/* V4 palette tokens (inline — Chatbot is a portal-rendered fixed overlay) */
const C = {
  ox:      "#032026",   // Oxblood
  cream:   "#FAF9F6",   // Warm Cream
  powder:  "#05D4B5",   // Powder Blue
  muted:   "#04BCA0",   // Muted Blue
  oxBg:    "#021519",   // Oxblood dark
  creamBg: "#FAF8F5",   // near-white warm surface
  border:  "rgba(3,32,38,0.12)",
};

const SUGGESTIONS = [
  "Pricing for Single Bed plans",
  "How do you clean the sheets?",
  "Tell me about the monthly swaps",
  "Can I cancel or pause anytime?",
];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Namaste! 🙏 I'm **Rushy**, your ClosetRush assistant. Ask me anything about our premium bedding plans, wash standards, or monthly swaps!",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unread, setUnread] = useState(true);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      if (unread) setUnread(false);
    }
  }, [messages, isOpen]);

  const toggleChat = () => {
    setIsOpen((v) => !v);
    if (!isOpen) setUnread(false);
  };

  const handleSendMessage = async (text) => {
    const trimmedText = text.trim();
    if (!trimmedText || isLoading) return;

    const updatedMessages = [...messages, { role: "user", content: trimmedText }];
    setMessages(updatedMessages);
    setInputValue("");
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
      });

      if (!res.ok) throw new Error("Failed to receive response from assistant.");
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setMessages((prev) => [...prev, { role: "assistant", content: data.response }]);
    } catch (err) {
      console.error("Chat error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSendMessage(inputValue);
  };

  const renderMessageContent = (text) => {
    if (!text) return "";

    let escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    escaped = escaped.replace(
      /\*\*(.*?)\*\*/g,
      `<strong style="font-weight:800;color:${C.ox}">$1</strong>`
    );
    escaped = escaped.replace(
      /`(.*?)`/g,
      `<code style="background:rgba(3,32,38,0.07);padding:0.1rem 0.3rem;font-size:0.75rem;border:1px solid ${C.border};font-family:monospace;color:${C.ox}">$1</code>`
    );

    const lines = escaped.split("\n");
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        return (
          <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "0.375rem", marginBlock: "0.25rem", marginLeft: "0.25rem" }}>
            <span style={{ color: C.ox, fontWeight: 700, fontSize: "0.75rem", marginTop: "0.35rem", lineHeight: 1 }}>•</span>
            <span
              style={{ fontSize: "0.8125rem", color: "#1a0a0b", lineHeight: 1.65 }}
              dangerouslySetInnerHTML={{ __html: trimmed.substring(2) }}
            />
          </div>
        );
      }
      return (
        <p
          key={idx}
          style={{ fontSize: "0.8125rem", color: "#1a0a0b", lineHeight: 1.65, marginBottom: "0.5rem" }}
          dangerouslySetInnerHTML={{ __html: line }}
        />
      );
    });
  };

  return (
    <div style={{ position: "fixed", bottom: "1.5rem", right: "1.5rem", zIndex: 50 }}>

      {/* ── Trigger button ── */}
      {!isOpen && (
        <button
          onClick={toggleChat}
          aria-label="Open support chat"
          style={{
            position: "relative",
            width: 56,
            height: 56,
            background: C.ox,
            color: C.cream,
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 8px 24px rgba(3,32,38,0.35)",
            transition: "background 200ms ease, transform 200ms ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = C.oxBg;
            e.currentTarget.style.transform = "translateY(-2px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = C.ox;
            e.currentTarget.style.transform = "none";
          }}
        >
          {unread && (
            <span
              style={{
                position: "absolute",
                top: -5,
                right: -5,
                width: 18,
                height: 18,
                background: C.powder,
                color: C.ox,
                fontSize: 9,
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
              }}
            >
              1
            </span>
          )}
          <MessageSquare size={22} />
        </button>
      )}

      {/* ── Chat window ── */}
      {isOpen && (
        <div
          style={{
            width: "min(90vw, 380px)",
            height: "min(90vh, 600px)",
            background: C.creamBg,
            border: `1px solid ${C.border}`,
            boxShadow: "0 24px 64px rgba(3,32,38,0.22)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              background: C.ox,
              color: C.cream,
              padding: "1rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid rgba(250,249,246,0.12)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div
                style={{
                  position: "relative",
                  width: 40,
                  height: 40,
                  background: "rgba(5,212,181,0.12)",
                  border: `1px solid rgba(5,212,181,0.3)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: C.powder,
                }}
              >
                <Sparkles size={18} style={{ fill: C.powder, opacity: 0.9 }} />
                {/* Online indicator — Powder Blue instead of emerald */}
                <span
                  style={{
                    position: "absolute",
                    bottom: 0,
                    right: 0,
                    width: 10,
                    height: 10,
                    background: C.powder,
                    border: `2px solid ${C.ox}`,
                    borderRadius: "50%",
                  }}
                />
              </div>
              <div>
                <h4
                  style={{
                    fontFamily: "'General Sans', sans-serif",
                    fontWeight: 800,
                    fontSize: "0.875rem",
                    letterSpacing: "-0.01em",
                    lineHeight: 1,
                    marginBottom: "0.25rem",
                    color: C.cream,
                  }}
                >
                  Rushy
                </h4>
                <p
                  style={{
                    fontSize: "0.625rem",
                    color: "rgba(5,212,181,0.7)",
                    fontWeight: 600,
                    margin: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.25rem",
                  }}
                >
                  Sleep Assistant
                  <span style={{ color: C.muted }}>· Online</span>
                </p>
              </div>
            </div>
            <button
              onClick={toggleChat}
              aria-label="Close chat"
              style={{
                background: "transparent",
                border: "none",
                color: "rgba(250,249,246,0.5)",
                cursor: "pointer",
                padding: "0.375rem",
                display: "flex",
                transition: "color 150ms ease",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = C.cream; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "rgba(250,249,246,0.5)"; }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "1rem",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            {messages.map((msg, index) => {
              const isAssistant = msg.role === "assistant";
              return (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    justifyContent: isAssistant ? "flex-start" : "flex-end",
                  }}
                >
                  <div
                    style={{
                      maxWidth: "85%",
                      padding: "0.75rem 0.875rem",
                      background: isAssistant ? "#FAF9F6" : C.ox,
                      color: isAssistant ? C.ox : C.cream,
                      border: isAssistant ? `1px solid ${C.border}` : "none",
                      boxShadow: isAssistant ? "0 1px 4px rgba(3,32,38,0.08)" : "0 2px 8px rgba(3,32,38,0.2)",
                    }}
                  >
                    {isAssistant ? (
                      renderMessageContent(msg.content)
                    ) : (
                      <p style={{ fontSize: "0.8125rem", lineHeight: 1.65, margin: 0 }}>
                        {msg.content}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div
                  style={{
                    padding: "0.75rem 0.875rem",
                    background: "#FAF9F6",
                    border: `1px solid ${C.border}`,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    color: "rgba(3,32,38,0.5)",
                  }}
                >
                  <Loader2 size={14} style={{ animation: "spin 1s linear infinite", color: C.ox }} />
                  <span style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                    Rushy is writing…
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div
                style={{
                  background: "#FFF5F5",
                  border: "1px solid rgba(220,38,38,0.2)",
                  padding: "0.75rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <p style={{ fontSize: "0.75rem", color: "#991B1B", fontWeight: 600, margin: 0 }}>{error}</p>
                <button
                  onClick={() => handleSendMessage(messages[messages.length - 1].content)}
                  style={{
                    background: "none",
                    border: "none",
                    color: C.ox,
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    alignSelf: "flex-end",
                    textDecoration: "underline",
                    padding: 0,
                  }}
                >
                  <RefreshCw size={12} /> Retry
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick suggestions */}
          {messages.length <= 2 && !isLoading && (
            <div
              style={{
                padding: "0.5rem 1rem",
                borderTop: `1px solid ${C.border}`,
                background: "rgba(250,249,246,0.5)",
                display: "flex",
                flexWrap: "wrap",
                gap: "0.375rem",
              }}
            >
              {SUGGESTIONS.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(suggestion)}
                  style={{
                    padding: "0.25rem 0.625rem",
                    fontSize: "0.625rem",
                    fontWeight: 700,
                    color: "rgba(3,32,38,0.6)",
                    background: "#fff",
                    border: `1px solid ${C.border}`,
                    cursor: "pointer",
                    letterSpacing: "0.02em",
                    transition: "border-color 150ms, color 150ms",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = C.ox;
                    e.currentTarget.style.color = C.ox;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = C.border;
                    e.currentTarget.style.color = "rgba(3,32,38,0.6)";
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            style={{
              padding: "0.75rem",
              borderTop: `1px solid ${C.border}`,
              background: "#fff",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Rushy a question…"
              disabled={isLoading}
              style={{
                flex: 1,
                padding: "0.625rem 0.875rem",
                background: C.creamBg,
                border: `1px solid ${C.border}`,
                outline: "none",
                fontSize: "0.8125rem",
                color: C.ox,
                fontFamily: "'General Sans', sans-serif",
                opacity: isLoading ? 0.6 : 1,
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = C.ox; e.currentTarget.style.background = "#fff"; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.creamBg; }}
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              style={{
                width: 40,
                height: 40,
                background: C.ox,
                color: C.cream,
                border: "none",
                cursor: inputValue.trim() && !isLoading ? "pointer" : "default",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                opacity: !inputValue.trim() || isLoading ? 0.45 : 1,
                transition: "opacity 150ms",
                flexShrink: 0,
              }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <style>{`@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
