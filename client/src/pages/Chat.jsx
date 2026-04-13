import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import * as roomApi from '../api/rooms';

// ── helpers ──────────────────────────────────────────────────────────────────

function initials(name = '') {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

const COLORS = ['#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#06b6d4','#f43f5e'];
function avatarColor(id = '') {
  let n = 0; for (const c of id) n += c.charCodeAt(0);
  return COLORS[n % COLORS.length];
}

function Avatar({ user, size = 36, online }) {
  const s = {
    width: size, height: size, borderRadius: '50%',
    background: avatarColor(user?._id || ''),
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: size * 0.38, fontWeight: 700, color: '#fff',
    position: 'relative', flexShrink: 0,
  };
  return (
    <div style={s}>
      {initials(user?.name)}
      {online !== undefined && (
        <span style={{
          position: 'absolute', bottom: 0, right: 0,
          width: size * 0.28, height: size * 0.28, borderRadius: '50%',
          background: online ? '#22c55e' : '#475569',
          border: '2px solid #1e293b',
        }} />
      )}
    </div>
  );
}

function getRoomName(room, me) {
  if (room.type === 'group') return room.name || 'Group';
  const other = room.members?.find(m => m._id !== me._id);
  return other?.name || 'Direct';
}

function getRoomOther(room, me) {
  return room.members?.find(m => m._id !== me._id);
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDay(iso) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const y = new Date(today); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString();
}

// ── NewDirectModal ─────────────────────────────────────────────────────────

function NewDirectModal({ onClose, onOpen }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await roomApi.searchUsers(q);
        setResults(data);
      } finally { setLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div style={modal.overlay} onClick={onClose}>
      <div style={modal.box} onClick={e => e.stopPropagation()}>
        <h3 style={{ color: '#e2e8f0', margin: '0 0 1rem' }}>New Direct Message</h3>
        <input
          style={modal.input}
          placeholder="Search by name or email…"
          value={q}
          onChange={e => setQ(e.target.value)}
          autoFocus
        />
        {loading && <p style={{ color: '#64748b' }}>Searching…</p>}
        <div style={{ marginTop: 8 }}>
          {results.map(u => (
            <div key={u._id} style={modal.row} onClick={() => onOpen(u)}>
              <Avatar user={u} size={32} />
              <div style={{ marginLeft: 10 }}>
                <div style={{ color: '#e2e8f0', fontWeight: 500 }}>{u.name}</div>
                <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{u.email}</div>
              </div>
            </div>
          ))}
          {!loading && q.length >= 2 && results.length === 0 && (
            <p style={{ color: '#64748b' }}>No users found</p>
          )}
        </div>
      </div>
    </div>
  );
}

const modal = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  box: { background: '#1e293b', borderRadius: 12, padding: '1.5rem', width: 360, boxShadow: '0 8px 32px rgba(0,0,0,0.5)' },
  input: { width: '100%', background: '#0f172a', border: '1px solid #334155', borderRadius: 8, padding: '0.6rem 0.8rem', color: '#e2e8f0', fontSize: '0.95rem', outline: 'none', boxSizing: 'border-box' },
  row: { display: 'flex', alignItems: 'center', padding: '0.6rem 0.5rem', borderRadius: 8, cursor: 'pointer', transition: 'background 0.15s' },
};

// ── NewGroupModal ─────────────────────────────────────────────────────────

function NewGroupModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await roomApi.searchUsers(q);
      setResults(data.filter(u => !selected.find(s => s._id === u._id)));
    }, 300);
    return () => clearTimeout(t);
  }, [q, selected]);

  const create = async () => {
    if (!name.trim() || selected.length === 0) return;
    setLoading(true);
    try {
      const { data } = await roomApi.createGroup({ name, memberIds: selected.map(u => u._id) });
      onCreated(data);
    } finally { setLoading(false); }
  };

  return (
    <div style={modal.overlay} onClick={onClose}>
      <div style={modal.box} onClick={e => e.stopPropagation()}>
        <h3 style={{ color: '#e2e8f0', margin: '0 0 1rem' }}>New Group</h3>
        <input style={{ ...modal.input, marginBottom: 10 }} placeholder="Group name" value={name} onChange={e => setName(e.target.value)} autoFocus />
        <input style={modal.input} placeholder="Add members…" value={q} onChange={e => setQ(e.target.value)} />
        {results.map(u => (
          <div key={u._id} style={modal.row} onClick={() => { setSelected(s => [...s, u]); setQ(''); setResults([]); }}>
            <Avatar user={u} size={28} />
            <span style={{ color: '#e2e8f0', marginLeft: 8 }}>{u.name}</span>
          </div>
        ))}
        {selected.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {selected.map(u => (
              <span key={u._id} style={{ background: '#334155', color: '#e2e8f0', borderRadius: 20, padding: '2px 10px', fontSize: '0.85rem', cursor: 'pointer' }}
                onClick={() => setSelected(s => s.filter(x => x._id !== u._id))}>
                {u.name} ×
              </span>
            ))}
          </div>
        )}
        <button style={{ ...modal.input, background: '#6366f1', border: 'none', cursor: 'pointer', marginTop: 14, fontWeight: 600 }}
          onClick={create} disabled={loading || !name.trim() || selected.length === 0}>
          {loading ? 'Creating…' : 'Create Group'}
        </button>
      </div>
    </div>
  );
}

// ── Main Chat Component ────────────────────────────────────────────────────

export default function Chat() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();

  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [typingUsers, setTypingUsers] = useState({}); // roomId -> [{userId, name}]
  const [showDirect, setShowDirect] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimer = useRef(null);
  const isTypingRef = useRef(false);

  // load rooms
  useEffect(() => {
    roomApi.getRooms().then(({ data }) => setRooms(data));
  }, []);

  // scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // socket events
  useEffect(() => {
    if (!socket) return;

    socket.on('new_message', (msg) => {
      setMessages(prev => {
        if (msg.room === activeRoom?._id || msg.room?._id === activeRoom?._id) {
          return [...prev, msg];
        }
        return prev;
      });
      // update room lastMessage
      setRooms(prev => prev.map(r =>
        r._id === (msg.room?._id || msg.room)
          ? { ...r, lastMessage: msg, lastActivity: msg.createdAt }
          : r
      ).sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity)));
    });

    socket.on('user_online', ({ userId }) => setOnlineUsers(s => new Set([...s, userId])));
    socket.on('user_offline', ({ userId }) => setOnlineUsers(s => { const n = new Set(s); n.delete(userId); return n; }));

    socket.on('typing', ({ roomId, userId: tid, name, typing }) => {
      setTypingUsers(prev => {
        const list = (prev[roomId] || []).filter(u => u.userId !== tid);
        return { ...prev, [roomId]: typing ? [...list, { userId: tid, name }] : list };
      });
    });

    socket.on('messages_read', ({ roomId }) => {
      // could update read receipts here
    });

    return () => {
      socket.off('new_message');
      socket.off('user_online');
      socket.off('user_offline');
      socket.off('typing');
      socket.off('messages_read');
    };
  }, [socket, activeRoom]);

  // load messages for active room
  const openRoom = useCallback(async (room) => {
    setActiveRoom(room);
    setMessages([]);
    setLoadingMsgs(true);
    try {
      const { data } = await roomApi.getMessages(room._id);
      setMessages(data);
      socket?.emit('mark_read', { roomId: room._id });
    } finally {
      setLoadingMsgs(false);
    }
  }, [socket]);

  const sendMessage = () => {
    if (!input.trim() || !activeRoom || !socket) return;
    socket.emit('send_message', { roomId: activeRoom._id, content: input.trim() });
    setInput('');
    // stop typing
    if (isTypingRef.current) {
      socket.emit('typing_stop', { roomId: activeRoom._id });
      isTypingRef.current = false;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (!activeRoom || !socket) return;
    if (!isTypingRef.current) {
      socket.emit('typing_start', { roomId: activeRoom._id });
      isTypingRef.current = true;
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('typing_stop', { roomId: activeRoom._id });
      isTypingRef.current = false;
    }, 2000);
  };

  const openDirect = async (u) => {
    setShowDirect(false);
    const { data } = await roomApi.getDirect(u._id);
    setRooms(prev => {
      const exists = prev.find(r => r._id === data._id);
      return exists ? prev : [data, ...prev];
    });
    openRoom(data);
  };

  const groupCreated = (room) => {
    setShowGroup(false);
    setRooms(prev => [room, ...prev]);
    openRoom(room);
  };

  const activeTyping = activeRoom ? (typingUsers[activeRoom._id] || []).filter(t => t.userId !== user._id) : [];

  // group messages by day
  const grouped = [];
  let lastDay = null;
  for (const m of messages) {
    const day = formatDay(m.createdAt);
    if (day !== lastDay) { grouped.push({ type: 'divider', day }); lastDay = day; }
    grouped.push({ type: 'msg', msg: m });
  }

  return (
    <div style={s.shell}>
      {/* ── Sidebar ── */}
      <div style={s.sidebar}>
        <div style={s.sidebarHeader}>
          <span style={{ color: '#6366f1', fontWeight: 700, fontSize: '1.1rem' }}>Chat</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button style={s.iconBtn} title="New Direct" onClick={() => setShowDirect(true)}>✉</button>
            <button style={s.iconBtn} title="New Group" onClick={() => setShowGroup(true)}>+</button>
          </div>
        </div>

        <div style={s.roomList}>
          {rooms.map(room => {
            const other = room.type === 'direct' ? getRoomOther(room, user) : null;
            const online = other ? onlineUsers.has(other._id) : false;
            const name = getRoomName(room, user);
            const active = activeRoom?._id === room._id;
            const lastMsg = room.lastMessage?.content || '';
            return (
              <div key={room._id} style={{ ...s.roomRow, background: active ? '#334155' : 'transparent' }}
                onClick={() => openRoom(room)}>
                <Avatar user={other || { name, _id: room._id }} size={40} online={room.type === 'direct' ? online : undefined} />
                <div style={{ marginLeft: 10, flex: 1, overflow: 'hidden' }}>
                  <div style={{ color: '#e2e8f0', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
                  <div style={{ color: '#64748b', fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {lastMsg}
                  </div>
                </div>
              </div>
            );
          })}
          {rooms.length === 0 && <p style={{ color: '#475569', padding: '1rem', fontSize: '0.85rem' }}>No conversations yet.</p>}
        </div>

        {/* Me */}
        <div style={s.me}>
          <Avatar user={user} size={34} online />
          <div style={{ marginLeft: 10, flex: 1 }}>
            <div style={{ color: '#e2e8f0', fontSize: '0.9rem', fontWeight: 500 }}>{user.name}</div>
          </div>
          <button style={s.logoutBtn} onClick={logout} title="Logout">⏏</button>
        </div>
      </div>

      {/* ── Chat Window ── */}
      <div style={s.main}>
        {activeRoom ? (
          <>
            {/* Header */}
            <div style={s.chatHeader}>
              {(() => {
                const other = activeRoom.type === 'direct' ? getRoomOther(activeRoom, user) : null;
                const online = other ? onlineUsers.has(other._id) : false;
                return (
                  <>
                    <Avatar user={other || { name: activeRoom.name, _id: activeRoom._id }} size={36}
                      online={activeRoom.type === 'direct' ? online : undefined} />
                    <div style={{ marginLeft: 10 }}>
                      <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{getRoomName(activeRoom, user)}</div>
                      {activeRoom.type === 'direct' && (
                        <div style={{ color: online ? '#22c55e' : '#64748b', fontSize: '0.8rem' }}>
                          {online ? 'Online' : 'Offline'}
                        </div>
                      )}
                      {activeRoom.type === 'group' && (
                        <div style={{ color: '#64748b', fontSize: '0.8rem' }}>
                          {activeRoom.members?.length} members
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Messages */}
            <div style={s.messages}>
              {loadingMsgs && <p style={{ color: '#64748b', textAlign: 'center' }}>Loading…</p>}
              {grouped.map((item, i) => {
                if (item.type === 'divider') {
                  return (
                    <div key={`d${i}`} style={s.divider}>
                      <span style={s.dividerLabel}>{item.day}</span>
                    </div>
                  );
                }
                const { msg } = item;
                const mine = msg.sender?._id === user._id;
                if (msg.type === 'system') {
                  return <div key={msg._id} style={s.system}>{msg.content}</div>;
                }
                return (
                  <div key={msg._id} style={{ ...s.msgRow, justifyContent: mine ? 'flex-end' : 'flex-start' }}>
                    {!mine && <Avatar user={msg.sender} size={30} />}
                    <div style={{ maxWidth: '65%', marginLeft: mine ? 0 : 8, marginRight: mine ? 0 : 0 }}>
                      {!mine && <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: 2 }}>{msg.sender?.name}</div>}
                      <div style={{ ...s.bubble, background: mine ? '#6366f1' : '#334155', borderRadius: mine ? '16px 16px 4px 16px' : '16px 16px 16px 4px' }}>
                        {msg.content}
                      </div>
                      <div style={{ color: '#475569', fontSize: '0.7rem', textAlign: mine ? 'right' : 'left', marginTop: 2 }}>
                        {formatTime(msg.createdAt)}
                      </div>
                    </div>
                    {mine && <Avatar user={user} size={30} />}
                  </div>
                );
              })}

              {activeTyping.length > 0 && (
                <div style={{ ...s.msgRow, justifyContent: 'flex-start' }}>
                  <div style={s.typing}>
                    <span>{activeTyping.map(t => t.name).join(', ')} {activeTyping.length === 1 ? 'is' : 'are'} typing</span>
                    <span style={s.dots}><span>.</span><span>.</span><span>.</span></span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div style={s.inputBar}>
              <textarea
                style={s.textarea}
                rows={1}
                placeholder="Type a message…"
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
              />
              <button style={s.sendBtn} onClick={sendMessage} disabled={!input.trim()}>
                ➤
              </button>
            </div>
          </>
        ) : (
          <div style={s.empty}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</div>
            <p style={{ color: '#64748b' }}>Select a conversation or start a new one</p>
          </div>
        )}
      </div>

      {showDirect && <NewDirectModal onClose={() => setShowDirect(false)} onOpen={openDirect} />}
      {showGroup && <NewGroupModal onClose={() => setShowGroup(false)} onCreated={groupCreated} />}
    </div>
  );
}

const s = {
  shell: { display: 'flex', height: '100vh', background: '#0f172a', color: '#e2e8f0', fontFamily: 'system-ui, sans-serif', overflow: 'hidden' },
  sidebar: { width: 280, background: '#1e293b', display: 'flex', flexDirection: 'column', borderRight: '1px solid #334155' },
  sidebarHeader: { padding: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #334155' },
  iconBtn: { background: '#334155', border: 'none', color: '#e2e8f0', borderRadius: 6, padding: '0.3rem 0.6rem', cursor: 'pointer', fontSize: '1rem' },
  roomList: { flex: 1, overflowY: 'auto', padding: '0.5rem' },
  roomRow: { display: 'flex', alignItems: 'center', padding: '0.6rem 0.5rem', borderRadius: 8, cursor: 'pointer', transition: 'background 0.15s' },
  me: { padding: '0.75rem 1rem', borderTop: '1px solid #334155', display: 'flex', alignItems: 'center' },
  logoutBtn: { background: 'none', border: 'none', color: '#64748b', fontSize: '1.1rem', cursor: 'pointer' },
  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  chatHeader: { padding: '0.75rem 1rem', borderBottom: '1px solid #334155', display: 'flex', alignItems: 'center', background: '#1e293b' },
  messages: { flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: 4 },
  msgRow: { display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 2 },
  bubble: { padding: '0.55rem 0.9rem', color: '#e2e8f0', fontSize: '0.95rem', lineHeight: 1.4, wordBreak: 'break-word', whiteSpace: 'pre-wrap' },
  system: { textAlign: 'center', color: '#475569', fontSize: '0.8rem', margin: '0.25rem 0' },
  divider: { display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0.75rem 0' },
  dividerLabel: { background: '#334155', color: '#64748b', fontSize: '0.75rem', padding: '2px 10px', borderRadius: 10 },
  typing: { background: '#334155', borderRadius: 12, padding: '0.4rem 0.8rem', color: '#94a3b8', fontSize: '0.85rem', display: 'flex', gap: 4 },
  dots: { display: 'inline-flex', gap: 1 },
  inputBar: { padding: '0.75rem 1rem', borderTop: '1px solid #334155', display: 'flex', gap: 8, background: '#1e293b', alignItems: 'flex-end' },
  textarea: { flex: 1, background: '#0f172a', border: '1px solid #334155', borderRadius: 10, padding: '0.65rem 0.9rem', color: '#e2e8f0', fontSize: '0.95rem', outline: 'none', resize: 'none', maxHeight: 120, lineHeight: 1.4 },
  sendBtn: { background: '#6366f1', border: 'none', color: '#fff', borderRadius: 10, padding: '0.65rem 1rem', cursor: 'pointer', fontSize: '1.1rem' },
  empty: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
};
