import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { getInbox, getThread, sendMessage, getProfile, getMatches, markRead } from "../api";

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

const dayLabel = (s) => {
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T"));
  const today = new Date();
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
};

const EMOJIS = ["😀", "😄", "😉", "😊", "😍", "🤝", "👍", "🙏", "😴", "🍳", "🎉", "🏠", "💪", "🔥", "❤️", "😅"];

const Icons = {
  Search: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Plus: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  User: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Info: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  ),
  X: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Smile: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  ),
  Send: () => (
    <svg className="icon-inline" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
      <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
};

function Avatar({ name }) {
  const initials = (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  return <span className="chat-avatar" aria-hidden="true">{initials}</span>;
}

export default function Messages() {
  const { me } = useParams();
  const meId = Number(me);
  const [searchParams, setSearchParams] = useSearchParams();
  const active = searchParams.get("with") ? Number(searchParams.get("with")) : null;

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeName, setActiveName] = useState("");
  const [partnerProfile, setPartnerProfile] = useState(null);
  const [matchPct, setMatchPct] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [matches, setMatches] = useState([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const scrollerRef = useRef(null);
  const readUpToRef = useRef(0);

  const loadInbox = useCallback(async () => {
    try {
      const r = await getInbox(meId);
      setConversations(r.conversations);
    } catch (e) {
      setError(e.message);
    }
  }, [meId]);

  useEffect(() => {
    loadInbox();
    const iv = setInterval(loadInbox, 5000);
    return () => clearInterval(iv);
  }, [loadInbox]);

  // Load the open thread and poll every 3s while it stays open
  useEffect(() => {
    setMessages([]);
    setDraft("");
    readUpToRef.current = 0;
    if (!active) return;
    let stopped = false;
    const load = async () => {
      try {
        const r = await getThread(meId, active);
        if (stopped) return;
        setMessages(r.messages);
        // Mark the partner's newest message as read (fires the other side's ✓✓)
        const last = r.messages[r.messages.length - 1];
        if (last && last.sender_id !== meId && last.id > readUpToRef.current) {
          readUpToRef.current = last.id;
          markRead(meId, active, last.id).catch(() => {});
        }
      } catch {
        /* transient poll failure — next tick retries */
      }
    };
    load();
    const iv = setInterval(load, 3000);
    return () => { stopped = true; clearInterval(iv); };
  }, [active, meId]);

  // Partner name, profile and compatibility for the active thread
  useEffect(() => {
    setPartnerProfile(null);
    setMatchPct(null);
    if (!active) { setActiveName(""); return; }
    const convo = conversations.find((c) => c.partner_id === active);
    if (convo) setActiveName(convo.partner_name);
    getProfile(active).then(setPartnerProfile).catch(() => setActiveName(""));
    getMatches(meId)
      .then((r) => {
        const m = (r.matches || []).find((x) => x.id === active);
        if (m) setMatchPct(m.percent);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, meId]);

  // Keep the latest message in view
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, active]);

  const openThread = (id) => { setSearchParams({ with: id }); setNewOpen(false); };
  const closeThread = () => { setSearchParams({}); setInfoOpen(false); };

  const openNew = async () => {
    const next = !newOpen;
    setNewOpen(next);
    if (next && matches.length === 0) {
      try { setMatches((await getMatches(meId)).matches.filter((m) => m.percent >= 65)); } catch { /* keep closed on error */ }
    }
  };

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

  const activeConvo = conversations.find((c) => c.partner_id === active);
  const lastSeen = activeConvo && !activeConvo.last_from_me ? fmtTime(activeConvo.last_at) : null;
  const filtered = conversations.filter((c) =>
    c.partner_name.toLowerCase().includes(search.trim().toLowerCase()));

  // Group messages by day, inserting separators
  const grouped = [];
  for (const m of messages) {
    const day = dayLabel(m.created_at);
    if (!grouped.length || grouped[grouped.length - 1].day !== day) grouped.push({ day, items: [] });
    grouped[grouped.length - 1].items.push(m);
  }

  const displayName = partnerProfile ? partnerProfile.full_name : activeName;

  return (
    <div className="container chat-page">
      <Link to={`/profile/${meId}`} className="back-link">Back to profile</Link>
      <h1>Messages</h1>
      {error && <div className="error" style={{ marginBottom: "var(--space-4)" }}>{error}</div>}

      <div className={`chat card ${active ? "thread-open" : ""} ${infoOpen ? "info-open" : ""}`}>
        {/* Left — conversations */}
        <div className="chat-sidenav">
          <div className="chat-sidenav-head">
            <div className="chat-brand">
              <span className="chat-brand-logo" aria-hidden="true">SR</span>
              <span className="chat-brand-name">Roommate Chats</span>
            </div>
            <button className="icon-btn" onClick={openNew} title="New conversation">
              <Icons.Plus /> New
            </button>
          </div>
          <input
            className="chat-search"
            placeholder="Search conversations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {newOpen && (
            <div className="chat-new">
              <p className="chat-new-title">Start with a match</p>
              {matches.length ? (
                <ul className="chat-list">
                  {matches.map((m) => (
                    <li key={m.id} className="chat-list-item" onClick={() => openThread(m.id)}>
                      <div className="chat-list-top">
                        <span className="chat-list-name">{m.full_name}</span>
                        <span className="chat-list-pct">{m.percent}%</span>
                      </div>
                      <div className="chat-list-last">{m.preferred_location} · {m.occupation}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="chat-empty">No matches yet — check your profile's compatible roommates.</p>
              )}
            </div>
          )}

          <ul className="chat-list">
            {filtered.map((c) => (
              <li
                key={c.partner_id}
                className={`chat-list-item ${c.partner_id === active ? "active" : ""}`}
                onClick={() => openThread(c.partner_id)}
              >
                <div className="chat-list-row">
                  <div className="chat-list-id">
                    <Avatar name={c.partner_name} />
                    <div className="chat-list-text">
                      <div className="chat-list-top">
                        <span className="chat-list-name">{c.partner_name}</span>
                        <span className="chat-list-time">{fmtTime(c.last_at)}</span>
                      </div>
                      <div className={`chat-list-last ${c.unread ? "unread" : ""}`}>{c.last_content}</div>
                    </div>
                  </div>
                  {c.unread > 0 && <span className="chat-unread">{c.unread}</span>}
                </div>
              </li>
            ))}
          </ul>
          {!conversations.length && !newOpen && (
            <p className="chat-empty">No chats yet. Connect with a compatible roommate from your profile, or start one from “New”.</p>
          )}
        </div>

        {/* Center — thread */}
        {active && (
          <div className="chat-thread">
            <div className="chat-thread-header">
              <button className="chat-back" onClick={closeThread}>← Back</button>
              <Avatar name={displayName} />
              <div className="chat-thread-id">
                <span className="chat-thread-name">{displayName || "Chat"}</span>
                <span className="chat-thread-sub">
                  {lastSeen ? `Last seen ${lastSeen}` : matchPct != null ? `${matchPct}% compatible` : ""}
                </span>
              </div>
              <div className="chat-thread-actions">
                <Link className="icon-btn" to={`/profile/${active}`} title="View profile"><Icons.User /></Link>
                <button className={`icon-btn ${infoOpen ? "active" : ""}`} onClick={() => setInfoOpen(!infoOpen)} title="Conversation info"><Icons.Info /></button>
              </div>
            </div>

            <div className="chat-messages" ref={scrollerRef}>
              {grouped.length ? (
                grouped.map((g) => (
                  <React.Fragment key={g.day}>
                    <div className="chat-day">{g.day}</div>
                    {g.items.map((m) => {
                      const read = m.id <= (activeConvo?.partner_read_up_to || 0);
                      return (
                        <div key={m.id} className={`chat-msg ${m.sender_id === meId ? "mine" : "them"}`}>
                          <div className="chat-bubble">
                            {m.content}
                            {m.sender_id === meId && (
                              <span className={`chat-ticks ${read ? "read" : ""}`} title={read ? "Read" : "Sent"}>
                                {read ? "✓✓" : "✓"}
                              </span>
                            )}
                          </div>
                          <div className="chat-meta">{fmtTime(m.created_at)}</div>
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))
              ) : (
                <p className="chat-empty">{activeName ? `You connected with ${activeName}. Say hi.` : "No messages yet."}</p>
              )}
            </div>

            <div className={`chat-composer ${emojiOpen ? "emoji-open" : ""}`}>
              {emojiOpen && (
                <div className="chat-emoji-row">
                  {EMOJIS.map((e) => (
                    <button key={e} onClick={() => setDraft((d) => d + e)}>{e}</button>
                  ))}
                </div>
              )}
              <button className="icon-btn" onClick={() => setEmojiOpen(!emojiOpen)} title="Emoji"><Icons.Smile /></button>
              <textarea
                className="chat-input"
                value={draft}
                rows={1}
                placeholder="Message"
                maxLength={500}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); }
                }}
              />
              <button className="btn-primary" onClick={onSend} disabled={!draft.trim() || sending}>
                <Icons.Send />
              </button>
            </div>
          </div>
        )}

        {/* Right — partner info */}
        {active && infoOpen && partnerProfile && (
          <div className="chat-info">
            <div className="chat-info-head">
              <button className="icon-btn" onClick={() => setInfoOpen(false)} title="Close"><Icons.X /></button>
            </div>
            <div className="chat-info-body">
              <Avatar name={partnerProfile.full_name} />
              <p className="chat-info-name">{partnerProfile.full_name}</p>
              <div className="chat-info-badges">
                <span>{partnerProfile.age}</span>
                <span>{partnerProfile.gender}</span>
                <span>{partnerProfile.occupation}</span>
              </div>
              {matchPct != null && <div className="chat-info-match">{matchPct}% compatible</div>}
              <dl className="chat-info-rows">
                <div><dt>Budget</dt><dd>₹{Number(partnerProfile.budget).toLocaleString("en-IN")}/month</dd></div>
                <div><dt>Location</dt><dd>{partnerProfile.preferred_location}</dd></div>
                <div><dt>Food</dt><dd>{partnerProfile.food_preference}</dd></div>
                <div><dt>Sleep</dt><dd>{partnerProfile.sleeping_habits}</dd></div>
              </dl>
              <Link className="btn-secondary" to={`/profile/${active}`} style={{ width: "100%" }}>
                <Icons.User /> View full profile
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
