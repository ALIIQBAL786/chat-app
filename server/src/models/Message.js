const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  room:    { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  sender:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // null = system
  content: { type: String, required: true, trim: true, maxlength: 4000 },
  type:    { type: String, enum: ['text', 'system'], default: 'text' },
  readBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });

messageSchema.index({ room: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
