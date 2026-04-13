const mongoose = require('mongoose');
const s = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  user:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true },
  replacedByToken: { type: String, default: null },
  isRevoked: { type: Boolean, default: false },
}, { timestamps: true });
s.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('RefreshToken', s);
