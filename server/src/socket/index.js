const User = require('../models/User');
const Room = require('../models/Room');
const Message = require('../models/Message');
const { verifyAccessToken } = require('../utils/jwt');

// userId (string) -> Set<socketId>
const onlineUsers = new Map();

function addSocket(userId, socketId) {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socketId);
}

function removeSocket(userId, socketId) {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return;
  sockets.delete(socketId);
  if (sockets.size === 0) onlineUsers.delete(userId);
}

function isOnline(userId) {
  return onlineUsers.has(userId.toString());
}

module.exports = (io) => {
  // ── Auth middleware ──────────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Auth failed'));
    }
  });

  // ── Connection ───────────────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    addSocket(userId, socket.id);

    // auto-join all the user's rooms
    const rooms = await Room.find({ members: socket.user._id }).select('_id');
    rooms.forEach((r) => socket.join(r._id.toString()));

    // broadcast online status to everyone in shared rooms
    socket.to([...rooms.map((r) => r._id.toString())]).emit('user_online', { userId });

    // ── join_room ──────────────────────────────────────────────────────────────
    socket.on('join_room', async (roomId) => {
      const room = await Room.findOne({ _id: roomId, members: socket.user._id });
      if (room) socket.join(roomId);
    });

    // ── send_message ───────────────────────────────────────────────────────────
    socket.on('send_message', async ({ roomId, content }, ack) => {
      try {
        if (!content?.trim()) return;
        const room = await Room.findOne({ _id: roomId, members: socket.user._id });
        if (!room) return;

        const msg = await Message.create({
          room: room._id,
          sender: socket.user._id,
          content: content.trim(),
          readBy: [socket.user._id],
        });

        room.lastMessage = msg._id;
        room.lastActivity = new Date();
        await room.save();

        const populated = await msg.populate('sender', 'name avatar');
        io.to(roomId).emit('new_message', populated);
        if (ack) ack({ ok: true, message: populated });
      } catch (e) {
        if (ack) ack({ ok: false, error: e.message });
      }
    });

    // ── typing_start ───────────────────────────────────────────────────────────
    socket.on('typing_start', ({ roomId }) => {
      socket.to(roomId).emit('typing', {
        roomId,
        userId,
        name: socket.user.name,
        typing: true,
      });
    });

    // ── typing_stop ────────────────────────────────────────────────────────────
    socket.on('typing_stop', ({ roomId }) => {
      socket.to(roomId).emit('typing', {
        roomId,
        userId,
        name: socket.user.name,
        typing: false,
      });
    });

    // ── mark_read ──────────────────────────────────────────────────────────────
    socket.on('mark_read', async ({ roomId }) => {
      try {
        const room = await Room.findOne({ _id: roomId, members: socket.user._id });
        if (!room) return;
        await Message.updateMany(
          { room: roomId, readBy: { $ne: socket.user._id } },
          { $addToSet: { readBy: socket.user._id } }
        );
        io.to(roomId).emit('messages_read', { roomId, userId });
      } catch { /* ignore */ }
    });

    // ── disconnect ─────────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      removeSocket(userId, socket.id);
      if (!isOnline(userId)) {
        const rooms2 = await Room.find({ members: socket.user._id }).select('_id');
        socket.to([...rooms2.map((r) => r._id.toString())]).emit('user_offline', { userId });
      }
    });
  });

  // expose for REST routes that want to know online status
  io.isOnline = isOnline;
  io.onlineUsers = onlineUsers;
};
