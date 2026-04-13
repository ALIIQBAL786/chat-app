const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  type:        { type: String, enum: ['direct', 'group'], required: true },
  name:        { type: String, trim: true, maxlength: 80 },   // group rooms only
  description: { type: String, trim: true, maxlength: 300 },
  members:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  admins:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // group admins
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
  lastActivity:{ type: Date, default: Date.now },
}, { timestamps: true });

roomSchema.index({ members: 1, lastActivity: -1 });

module.exports = mongoose.model('Room', roomSchema);
