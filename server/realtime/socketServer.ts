import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import type { ChatMessage } from '../../src/domain/collabryTypes';

export interface ActiveCollaborator {
  socketId: string;
  userId: string;
  fullName: string;
  activeView: string;
  connectedAt: string;
}

export function attachRealtimeGateway(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        // Allow same-origin and AI Studio preview origins; never wildcard with credentials
        if (!origin || origin.includes('localhost') || origin.includes('.run.app') || origin.includes('aistudio')) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not permitted by realtime gateway'));
      },
      methods: ['GET', 'POST'],
    },
  });

  const presenceMap = new Map<string, ActiveCollaborator>();
  const seenMessageIds = new Set<string>();
  const roomMessages = new Map<string, ChatMessage[]>();
  const codingDocuments = new Map<string, { content: string; version: number; updatedBy: string }>();

  const broadcastPresence = () => {
    io.emit('presence:list', Array.from(presenceMap.values()));
  };

  io.on('connection', (socket) => {
    socket.on('presence:join', (payload: { userId?: string; fullName?: string; activeView?: string }) => {
      if (!payload?.userId || !payload?.fullName) return;
      presenceMap.set(socket.id, {
        socketId: socket.id,
        userId: String(payload.userId).slice(0, 128),
        fullName: String(payload.fullName).slice(0, 100),
        activeView: String(payload.activeView || 'home').slice(0, 48),
        connectedAt: new Date().toISOString(),
      });
      broadcastPresence();
    });

    socket.on('chat:join', (roomId: string) => {
      if (typeof roomId !== 'string' || roomId.length > 128) return;
      socket.join(`chat:${roomId}`);
      const history = roomMessages.get(roomId) || [];
      if (history.length > 0) {
        socket.emit('chat:history', { roomId, messages: history.slice(-50) });
      }
    });

    socket.on(
      'chat:send',
      (
        payload: {
          clientMessageId: string;
          roomType: 'PERSONAL' | 'PROJECT_GROUP';
          roomId: string;
          senderId: string;
          senderName: string;
          body: string;
          isAnnouncement?: boolean;
        },
        ack?: (res: { ok: boolean; duplicate?: boolean; message?: ChatMessage }) => void,
      ) => {
        if (!payload?.clientMessageId || !payload?.roomId || !payload?.body?.trim()) {
          ack?.({ ok: false });
          return;
        }
        if (seenMessageIds.has(payload.clientMessageId)) {
          ack?.({ ok: true, duplicate: true });
          return;
        }
        seenMessageIds.add(payload.clientMessageId);
        if (seenMessageIds.size > 5000) {
          const oldest = seenMessageIds.values().next().value;
          if (oldest) seenMessageIds.delete(oldest);
        }

        const msg: ChatMessage = {
          id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          clientMessageId: payload.clientMessageId.slice(0, 128),
          roomType: payload.roomType === 'PERSONAL' ? 'PERSONAL' : 'PROJECT_GROUP',
          roomId: payload.roomId.slice(0, 128),
          senderId: payload.senderId.slice(0, 128),
          senderName: payload.senderName.slice(0, 100),
          body: payload.body.trim().slice(0, 2000),
          isAnnouncement: Boolean(payload.isAnnouncement),
          createdAt: new Date().toISOString(),
        };

        const existing = roomMessages.get(msg.roomId) || [];
        roomMessages.set(msg.roomId, [...existing.slice(-99), msg]);

        io.to(`chat:${msg.roomId}`).emit('chat:message', msg);
        ack?.({ ok: true, message: msg });
      },
    );

    socket.on('chat:typing', (payload: { roomId: string; userName: string; isTyping: boolean }) => {
      if (!payload?.roomId) return;
      socket.to(`chat:${payload.roomId}`).emit('chat:typing', {
        roomId: payload.roomId,
        userName: String(payload.userName || '').slice(0, 80),
        isTyping: Boolean(payload.isTyping),
      });
    });

    socket.on('workspace:join', (projectId: string) => {
      if (typeof projectId !== 'string' || projectId.length > 128) return;
      socket.join(`workspace:${projectId}`);
    });

    socket.on('workspace:task-updated', (payload: { projectId: string; taskId: string; status: string; actorName: string }) => {
      if (!payload?.projectId || !payload?.taskId) return;
      socket.to(`workspace:${payload.projectId}`).emit('workspace:task-updated', {
        projectId: payload.projectId.slice(0, 128),
        taskId: payload.taskId.slice(0, 128),
        status: String(payload.status).slice(0, 32),
        actorName: String(payload.actorName || '').slice(0, 80),
        updatedAt: new Date().toISOString(),
      });
    });

    socket.on('code:join', (projectId: string) => {
      if (typeof projectId !== 'string' || projectId.length > 128) return;
      socket.join(`code:${projectId}`);
      const existing = codingDocuments.get(projectId);
      if (existing) {
        socket.emit('code:sync', { projectId, ...existing });
      }
    });

    socket.on('code:update', (payload: { projectId: string; content: string; version: number; updatedBy: string }) => {
      if (!payload?.projectId || typeof payload.content !== 'string') return;
      const bounded = payload.content.slice(0, 50000);
      const next = {
        content: bounded,
        version: Number(payload.version) || 1,
        updatedBy: String(payload.updatedBy || 'Collaborator').slice(0, 80),
      };
      codingDocuments.set(payload.projectId, next);
      socket.to(`code:${payload.projectId}`).emit('code:sync', { projectId: payload.projectId, ...next });
    });

    socket.on('disconnect', () => {
      if (presenceMap.delete(socket.id)) {
        broadcastPresence();
      }
    });
  });

  return io;
}
