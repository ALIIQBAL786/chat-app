const Room = require('../models/Room');
const Message = require('../models/Message');

// POST /api/rooms/:id/messages — REST fallback (main path is socket)
exports.send = async (req, res) => {
  try {
    const room = await Room.findOne({ _id: req.params.id, members: req.user._id });
    if (!room) return res.status(404).json({ message: 'Room not found' });
    const msg = await Message.create({
      room: room._id,
      sender: req.user._id,
      content: req.body.content,
    });
    room.lastMessage = msg._id;
    room.lastActivity = new Date();
    await room.save();
    const populated = await msg.populate('sender', 'name avatar');
    res.status(201).json(populated);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// DELETE /api/messages/:id
exports.remove = async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    if (!msg.sender?.equals(req.user._id))
      return res.status(403).json({ message: 'Not your message' });
    await msg.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
