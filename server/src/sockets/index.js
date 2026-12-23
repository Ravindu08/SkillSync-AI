import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Membership } from '../modules/organizations/membership.model.js';
import { Project } from '../modules/projects/project.model.js';
import { User } from '../modules/auth/user.model.js';

let io = null;
// Map<projectId, Map<socketId, { userId, name }>>
const projectPresence = new Map();

function broadcastPresence(projectId) {
  if (!io) return;
  const usersMap = projectPresence.get(projectId);
  const uniqueUsers = new Map();
  if (usersMap) {
    for (const u of usersMap.values()) {
      uniqueUsers.set(u.userId, u);
    }
  }
  io.to(`project:${projectId}`).emit('presence:update', {
    projectId,
    users: Array.from(uniqueUsers.values()),
  });
}

export function initSocketIO(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  // JWT Handshake Authentication
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
      const user = await User.findById(payload.sub).select('name email avatarUrl isActive').lean();
      if (!user || !user.isActive) {
        return next(new Error('User inactive or not found'));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      };
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    // Personal notification room
    socket.join(`user:${socket.user.id}`);

    socket.on('org:join', async ({ organizationId }) => {
      if (!organizationId) return;
      const membership = await Membership.findOne({
        organizationId,
        userId: socket.user.id,
      }).lean();
      if (!membership) return;

      socket.join(`org:${organizationId}`);
      socket.currentOrgId = organizationId;
    });

    socket.on('project:join', async ({ organizationId, projectId }) => {
      if (!organizationId || !projectId) return;
      const membership = await Membership.findOne({
        organizationId,
        userId: socket.user.id,
      }).lean();
      if (!membership) return;

      const project = await Project.findOne({
        _id: projectId,
        organizationId,
      }).lean();
      if (!project) return;

      socket.join(`project:${projectId}`);

      if (!projectPresence.has(projectId)) {
        projectPresence.set(projectId, new Map());
      }
      projectPresence.get(projectId).set(socket.id, {
        userId: socket.user.id,
        name: socket.user.name,
      });
      broadcastPresence(projectId);
    });

    socket.on('project:leave', ({ projectId }) => {
      if (!projectId) return;
      socket.leave(`project:${projectId}`);
      const map = projectPresence.get(projectId);
      if (map) {
        map.delete(socket.id);
        broadcastPresence(projectId);
      }
    });

    socket.on('comment:typing', ({ projectId, taskId, isTyping }) => {
      if (!projectId || !taskId) return;
      socket.to(`project:${projectId}`).emit('comment:typing', {
        taskId,
        userId: socket.user.id,
        name: socket.user.name,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on('disconnect', () => {
      for (const [projectId, map] of projectPresence.entries()) {
        if (map.has(socket.id)) {
          map.delete(socket.id);
          broadcastPresence(projectId);
        }
      }
    });
  });

  return io;
}

export function emitToUser(userId, event, payload) {
  if (io) {
    io.to(`user:${userId}`).emit(event, payload);
  }
}

export function emitToProject(projectId, event, payload) {
  if (io) {
    io.to(`project:${projectId}`).emit(event, payload);
  }
}

export function emitToOrg(orgId, event, payload) {
  if (io) {
    io.to(`org:${orgId}`).emit(event, payload);
  }
}
