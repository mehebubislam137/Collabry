import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Hash,
  Info,
  Megaphone,
  MessageSquare,
  Phone,
  Send,
  Video,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import {
  Avatar,
  Badge,
  Checkbox,
  EmptyState,
  SearchInput,
} from '../components/ui';

export function CommunicationView() {
  const {
    currentUser,
    profiles,
    projects,
    messages,
    calls,
    blocks,
    typingPeer,
    sendChatMessage,
    emitTyping,
    logCallSession,
  } = useCollabry();

  const myProjects = useMemo(
    () => projects.filter((p) => p.members.some((m) => m.userId === currentUser.id)),
    [projects, currentUser.id],
  );

  const blockedIds = useMemo(
    () =>
      new Set(
        blocks
          .filter((b) => b.blockerId === currentUser.id || b.blockedId === currentUser.id)
          .map((b) => (b.blockerId === currentUser.id ? b.blockedId : b.blockerId)),
      ),
    [blocks, currentUser.id],
  );

  const dmPeers = useMemo(
    () => profiles.filter((p) => p.id !== currentUser.id && !blockedIds.has(p.id)),
    [profiles, currentUser.id, blockedIds],
  );

  // Default to the first DM peer if available so the board's 1:1 layout shines immediately, or first project channel
  const [roomType, setRoomType] = useState<'PROJECT_GROUP' | 'PERSONAL'>(
    dmPeers.length > 0 ? 'PERSONAL' : 'PROJECT_GROUP',
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    dmPeers[0]?.id || myProjects[0]?.id || '',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [isAnnouncement, setIsAnnouncement] = useState(false);

  const filteredDmPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dmPeers;
    return dmPeers.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.headline.toLowerCase().includes(q),
    );
  }, [dmPeers, searchQuery]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return myProjects;
    return myProjects.filter((p) => p.title.toLowerCase().includes(q));
  }, [myProjects, searchQuery]);

  const activePeer = useMemo(
    () => (roomType === 'PERSONAL' ? profiles.find((p) => p.id === selectedRoomId) || null : null),
    [roomType, selectedRoomId, profiles],
  );

  const activeTitle = useMemo(() => {
    if (roomType === 'PROJECT_GROUP') {
      return projects.find((p) => p.id === selectedRoomId)?.title || 'Project channel';
    }
    return activePeer?.fullName || 'Direct message';
  }, [roomType, selectedRoomId, projects, activePeer]);

  const roomMessages = useMemo(
    () => messages.filter((m) => m.roomType === roomType && m.roomId === selectedRoomId),
    [messages, roomType, selectedRoomId],
  );

  const getLastMessageForRoom = (type: 'PROJECT_GROUP' | 'PERSONAL', id: string) => {
    const list = messages.filter((m) => m.roomType === type && m.roomId === id);
    return list.length > 0 ? list[list.length - 1] : null;
  };

  const formatShortTime = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !selectedRoomId) return;
    sendChatMessage(
      roomType,
      selectedRoomId,
      draft.trim(),
      roomType === 'PROJECT_GROUP' ? isAnnouncement : false,
    );
    emitTyping(selectedRoomId, false);
    setDraft('');
    setIsAnnouncement(false);
  };

  return (
    <div className="space-y-4">
      {/* Unified Split-Pane Card matching Purple Design System Board */}
      <div className="rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] overflow-hidden grid lg:grid-cols-12 min-h-[600px]">
        {/* Left Thread Rail */}
        <div className="lg:col-span-4 min-w-0 border-b lg:border-b-0 lg:border-r border-[var(--border)] flex flex-col">
          <div className="p-4 space-y-3 border-b border-[var(--border)]">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-[18px] font-semibold tracking-tight text-[var(--foreground)]">
                Messages
              </h1>
              <Badge tone="primary">{messages.length} total</Badge>
            </div>
            <SearchInput
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder="Search messages..."
              aria-label="Search messages and channels"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border)]">
            {/* Direct Messages */}
            <div className="p-2 space-y-1">
              <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Direct messages
              </p>
              {filteredDmPeers.map((peer) => {
                const active = roomType === 'PERSONAL' && selectedRoomId === peer.id;
                const lastMsg = getLastMessageForRoom('PERSONAL', peer.id);
                return (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => {
                      setRoomType('PERSONAL');
                      setSelectedRoomId(peer.id);
                    }}
                    className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-[10px] text-left transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--foreground)]'
                        : 'hover:bg-[var(--card-subtle)] text-[var(--foreground)]'
                    }`}
                  >
                    <Avatar name={peer.fullName} src={peer.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[13px] truncate ${
                            active ? 'font-semibold text-[var(--accent-foreground)]' : 'font-medium'
                          }`}
                        >
                          {peer.fullName}
                        </span>
                        {lastMsg && (
                          <span className="font-mono text-[11px] text-[var(--muted-foreground)] shrink-0 tabular-nums">
                            {formatShortTime(lastMsg.createdAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                          {lastMsg ? lastMsg.body : peer.headline}
                        </p>
                        {lastMsg && lastMsg.senderId !== currentUser.id && !active && (
                          <span className="w-2 h-2 rounded-full bg-[var(--primary)] shrink-0" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Project Group Channels (strictly separated from Personal DMs) */}
            <div className="p-2 space-y-1">
              <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                Project group channels
              </p>
              {filteredProjects.map((project) => {
                const active = roomType === 'PROJECT_GROUP' && selectedRoomId === project.id;
                const lastMsg = getLastMessageForRoom('PROJECT_GROUP', project.id);
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      setRoomType('PROJECT_GROUP');
                      setSelectedRoomId(project.id);
                    }}
                    className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-[10px] text-left transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--foreground)]'
                        : 'hover:bg-[var(--card-subtle)] text-[var(--foreground)]'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-full bg-[var(--accent)] border border-[var(--border)] flex items-center justify-center shrink-0">
                      <Hash className="w-4 h-4 text-[var(--primary-text)]" strokeWidth={2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[13px] truncate ${
                            active ? 'font-semibold text-[var(--accent-foreground)]' : 'font-medium'
                          }`}
                        >
                          {project.title}
                        </span>
                        {lastMsg && (
                          <span className="font-mono text-[11px] text-[var(--muted-foreground)] shrink-0 tabular-nums">
                            {formatShortTime(lastMsg.createdAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)] truncate mt-0.5">
                        {lastMsg ? lastMsg.body : 'Team project channel'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Recent call log */}
            {calls.length > 0 && (
              <div className="p-3 space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                  Recent call sessions
                </p>
                {calls.slice(0, 3).map((call) => (
                  <div
                    key={call.id}
                    className="text-[12px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-[var(--foreground)]">{call.scopeTitle}</span>
                    <Badge tone="neutral">{call.mediaMode}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Active Conversation Pane */}
        <div className="lg:col-span-8 min-w-0 flex flex-col">
          {/* Active Peer / Channel Top Bar */}
          <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {roomType === 'PERSONAL' && activePeer ? (
                <Avatar name={activePeer.fullName} src={activePeer.avatarUrl} size="sm" />
              ) : (
                <span className="w-9 h-9 rounded-full bg-[var(--accent)] border border-[var(--border)] flex items-center justify-center shrink-0">
                  <Hash className="w-4 h-4 text-[var(--primary-text)]" strokeWidth={2} />
                </span>
              )}
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-[var(--foreground)] truncate">
                  {roomType === 'PROJECT_GROUP' ? `# ${activeTitle}` : activeTitle}
                </h2>
                <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                  {roomType === 'PROJECT_GROUP'
                    ? 'Project group channel — active members only'
                    : 'Direct message'}
                </p>
              </div>
            </div>

            {/* Circular Audio / Video Call Actions matching Board */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!selectedRoomId}
                onClick={() => logCallSession(roomType, activeTitle, 'AUDIO')}
                aria-label={`Start audio call with ${activeTitle}`}
                className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <Phone className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                disabled={!selectedRoomId}
                onClick={() => logCallSession(roomType, activeTitle, 'VIDEO')}
                aria-label={`Start video call with ${activeTitle}`}
                className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <Video className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Compact honest LiveKit & Socket.IO status strip */}
          <div className="px-5 py-2 border-b border-[var(--border)] bg-[var(--card-subtle)] flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
            <Info className="w-3.5 h-3.5 text-[var(--primary-text)] shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              Real-time text via Socket.IO · Live WebRTC audio/video requires LiveKit credentials (call buttons log session records locally).
            </span>
          </div>

          {/* Chat Bubbles Stream */}
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
            {roomMessages.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="w-5 h-5" strokeWidth={1.75} />}
                title="No messages yet"
                description="Send the first message below to start collaborating."
              />
            ) : (
              roomMessages.map((msg) => {
                const mine = msg.senderId === currentUser.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    {msg.isAnnouncement ? (
                      <div className="max-w-[82%] rounded-[14px] border border-[var(--primary)] bg-[var(--accent)] text-[var(--foreground)] px-4 py-3 space-y-1.5">
                        <div className="flex items-center gap-2 text-[12px]">
                          <Badge tone="primary">
                            <Megaphone className="w-3 h-3" strokeWidth={1.75} />
                            Announcement
                          </Badge>
                          <span className="font-medium">{msg.senderName}</span>
                        </div>
                        <p className="text-[13px] leading-relaxed">{msg.body}</p>
                      </div>
                    ) : (
                      <div
                        className={`max-w-[78%] px-4 py-2.5 text-[13px] leading-relaxed ${
                          mine
                            ? 'rounded-[16px] rounded-br-[4px] bg-[var(--primary)] text-white'
                            : 'rounded-[16px] rounded-bl-[4px] bg-[var(--card-subtle)] border border-[var(--border)] text-[var(--foreground)]'
                        }`}
                      >
                        {!mine && roomType === 'PROJECT_GROUP' && (
                          <p className="text-[11px] font-semibold text-[var(--primary-text)] mb-0.5">
                            {msg.senderName}
                          </p>
                        )}
                        <p>{msg.body}</p>
                      </div>
                    )}
                    <div className="flex items-center gap-1 mt-1 px-1 text-[11px] font-mono text-[var(--muted-foreground)] tabular-nums">
                      <span>{formatShortTime(msg.createdAt)}</span>
                      {mine && (
                        <CheckCheck
                          className="w-3.5 h-3.5 text-[var(--primary-text)]"
                          strokeWidth={2}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {typingPeer && (
              <p className="text-[12px] text-[var(--muted-foreground)]">
                {typingPeer} is typing...
              </p>
            )}
          </div>

          {/* Rounded Pill Message Composer matching Board */}
          <form onSubmit={handleSend} className="p-4 border-t border-[var(--border)] space-y-2.5">
            {roomType === 'PROJECT_GROUP' && (
              <Checkbox
                checked={isAnnouncement}
                onChange={(e) => setIsAnnouncement(e.target.checked)}
                label="Mark as channel announcement"
              />
            )}
            <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] pl-4 pr-1.5 py-1.5 focus-within:border-[var(--primary)]">
              <input
                id="chat-compose"
                type="text"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (selectedRoomId) emitTyping(selectedRoomId, e.target.value.length > 0);
                }}
                placeholder="Type a message..."
                aria-label={`Message ${activeTitle}`}
                className="flex-1 bg-transparent text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="w-9 h-9 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
              >
                <Send className="w-4 h-4" strokeWidth={1.85} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
