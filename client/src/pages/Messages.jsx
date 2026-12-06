import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { getInbox, getThread, sendMessage, getProfile } from "../api";

// SQLite CURRENT_TIMESTAMP is "YYYY-MM-DD HH:MM:SS" — normalize for Date
const fmtTime = (s) => {
  if (!s) return "";
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T"));
  if (isNaN(d)) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
};

export default function Messages() {
  const { me } = useParams();
  const meId = Number(me);
  const [searchParams, setSearchParams] = useSearchParams();
  const active = searchParams.get("with") ? Number(searchParams.get("with")) : null;

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeName, setActiveName] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scrollerRef = useRef(null);

  const loadInbox = useCallback(async () => {
    try {
      const r = await getInbox(meId);
      setConversations(r.conversations);
    } catch (e) {
      setError(e.message);
    }
  }, [meId]);

  useEffect(() => { loadInbox(); }, [loadInbox]);

  // Load the open thread and poll every 3s while it stays open
  useEffect(() => {
    setMessages([]);
    setDraft("");
    if (!active) return;
    let stopped = false;
    const load = async () => {
      try {
        const r = await getThread(meId, active);
        if (!stopped) setMessages(r.messages);
      } catch {
        /* transient poll failure — next tick retries */
      }
    };
    load();
    const iv = setInterval(load, 3000);
    return () => { stopped = true; clearInterval(iv); };
  }, [active, meId]);

  // Name of the active partner: from the inbox when known, otherwise fetch the profile
  useEffect(() => {
    if (!active) { setActiveName(""); return; }
    const convo = conversations.find((c) => c.partner_id === active);
    if (convo) { setActiveName(convo.partner_name); return; }
    getProfile(active)
      .then((p) => setActiveName(p.full_name))
      .catch(() => setActiveName(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Keep the latest message in view
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, active]);

  const openThread = (id) => setSearchParams({ with: id });
  const closeThread = () => setSearchParams({});

  const onSend = async () => {
    const content = draft.trim();
    if (!content || !active || sending) return;
    setSending(true);
    setError("");
    try {
      await sendMessage({ sender_id: meId, recipient_id: active, content });
      setDraft("");
      const r = await getThread(meId, active);
      setMessages(r.messages);
      loadInbox();
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="container chat-page">
      <a href={`/profile/${meId}`} className="back-link">Back to profile</a>
      <h1>Messages</h1>
      {error && <div className="error" style={{ marginBottom: "var(--space-4)" }}>{error}</div>}

      <div className={`chat card ${active ? "thread-open" : ""}`}>
        <div className="chat-sidenav">
          {conversations.length ? (
            <ul className="chat-list">
              {conversations.map((c) => (
                <li
                  key={c.partner_id}
                  className={`chat-list-item ${c.partner_id === active ? "active" : ""}`}
                  onClick={() => openThread(c.partner_id)}
                >
                  <div className="chat-list-top">
                    <span className="chat-list-name">{c.partner_name}</span>
                    <span className="chat-list-time">{fmtTime(c.last_at)}</span>
                  </div>
                  <div className="chat-list-last">{c.last_content}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="chat-empty">
              No chats yet. Connect with a compatible roommate from your profile.
            </p>
          )}
        </div>

        {active && (
          <div className="chat-thread">
            <div className="chat-thread-header">
              <button className="chat-back" onClick={closeThread}>Back to chats</button>
              <span className="chat-thread-name">{activeName || "Chat"}</span>
            </div>

            <div className="chat-messages" ref={scrollerRef}>
              {messages.length ? (
                messages.map((m) => (
                  <div key={m.id} className={`chat-msg ${m.sender_id === meId ? "mine" : "them"}`}>
                    <div className="chat-bubble">{m.content}</div>
                    <div className="chat-meta">{fmtTime(m.created_at)}</div>
                  </div>
                ))
              ) : (
                <p className="chat-empty">{activeName ? `You connected with ${activeName}. Say hi.` : "No messages yet."}</p>
              )}
            </div>

            <div className="chat-composer">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onSend()}
                placeholder="Message"
                maxLength={500}
              />
              <button className="btn-primary" onClick={onSend} disabled={!draft.trim() || sending}>
                Send
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
