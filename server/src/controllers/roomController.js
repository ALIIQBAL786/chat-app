const mongoose = require('mongoose');
const Room = require('../models/Room');
const Message = require('../models/Message');
const User = require('../models/User');

// GET /api/rooms — list rooms the user belongs to
exports.list = async (req, res) => {
  try {
    const rooms = await Room.find({ members: req.user._id })
      .sort({ lastActivity: -1 })
      .populate('members', 'name avatar')
      .populate('lastMessage');
    res.json(rooms);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// POST /api/rooms/direct — get or create a direct room with another user
exports.getDirect = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: 'Invalid userId' });
    const other = await User.findById(userId);
    if (!other) return res.status(404).json({ message: 'User not found' });
    const me = req.user._id;

    let room = await Room.findOne({
      type: 'direct',
      members: { $all: [me, other._id], $size: 2 },
    }).populate('members', 'name avatar').populate('lastMessage');

    if (!room) {
      room = await Room.create({ type: 'direct', members: [me, other._id] });
      room = await room.populate('members', 'name avatar');
    }
    res.json(room);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// POST /api/rooms/group — create a group room
exports.createGroup = async (req, res) => {
  try {
    const { name, description, memberIds } = req.body;
    const me = req.user._id;
    const uniqueIds = [...new Set([me.toString(), ...(memberIds || [])])];
    const members = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));
    const room = await Room.create({
      type: 'group',
      name,
      description,
      members,
      admins: [me],
      createdBy: me,
    });
    const populated = await room.populate('members', 'name avatar');
    res.status(201).json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/rooms/:id
exports.getOne = async (req, res) => {
  try {
    const room = await Room.findOne({ _id: req.params.id, members: req.user._id })
      .populate('members', 'name avatar')
      .populate('lastMessage');
    if (!room) return res.status(404).json({ message: 'Room not found' });
    res.json(room);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// PATCH /api/rooms/:id — update name/description (admins only for groups)
exports.update = async (req, res) => {
  try {
    const room = await Room.findOne({ _id: req.params.id, members: req.user._id });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.type === 'group' && !room.admins.some((a) => a.equals(req.user._id)))
      return res.status(403).json({ message: 'Admins only' });
    const { name, description } = req.body;
    if (name !== undefined) room.name = name;
    if (description !== undefined) room.description = description;
    await room.save();
    res.json(room);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// POST /api/rooms/:id/members — add members (group admins only)
exports.addMembers = async (req, res) => {
  try {
    const room = await Room.findOne({ _id: req.params.id, members: req.user._id });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    if (room.type !== 'group') return res.status(400).json({ message: 'Only for group rooms' });
    if (!room.admins.some((a) => a.equals(req.user._id)))
      return res.status(403).json({ message: 'Admins only' });
    const { memberIds } = req.body;
    const toAdd = memberIds.filter((id) => !room.members.some((m) => m.equals(id)));
    room.members.push(...toAdd.map((id) => new mongoose.Types.ObjectId(id)));
    await room.save();
    const populated = await room.populate('members', 'name avatar');
    res.json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/rooms/:id/messages?before=<cursor>&limit=30
exports.getMessages = async (req, res) => {
  try {
    const room = await Room.findOne({ _id: req.params.id, members: req.user._id });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    const limit = Math.min(parseInt(req.query.limit) || 30, 100);
    const filter = { room: room._id };
    if (req.query.before) filter.createdAt = { $lt: new Date(req.query.before) };
    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'name avatar');
    res.json(messages.reverse());
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/users/search?q=name
exports.searchUsers = async (req, res) => {
  try {
    const q = req.query.q?.trim();
    if (!q || q.length < 2) return res.json([]);
    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ],
    }).limit(10).select('name email avatar');
    res.json(users);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
