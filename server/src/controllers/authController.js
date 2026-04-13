const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const REFRESH_TTL = 7 * 24 * 60 * 60 * 1000;

async function issueTokens(user, res) {
  const access = signAccessToken({ sub: user._id });
  const raw = signRefreshToken({ sub: user._id });
  await RefreshToken.create({
    token: hash(raw),
    user: user._id,
    expiresAt: new Date(Date.now() + REFRESH_TTL),
  });
  res.cookie('refreshToken', raw, {
    httpOnly: true,
    sameSite: 'strict',
    maxAge: REFRESH_TTL,
  });
  return access;
}

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (await User.findOne({ email })) return res.status(409).json({ message: 'Email already in use' });
    const user = await User.create({ name, email, password });
    const access = await issueTokens(user, res);
    res.status(201).json({ accessToken: access, user: user.toPublic() });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ message: 'Invalid credentials' });
    const access = await issueTokens(user, res);
    res.json({ accessToken: access, user: user.toPublic() });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.refresh = async (req, res) => {
  try {
    const raw = req.cookies?.refreshToken;
    if (!raw) return res.status(401).json({ message: 'No refresh token' });
    let payload;
    try { payload = verifyRefreshToken(raw); } catch { return res.status(401).json({ message: 'Invalid refresh token' }); }
    const hashed = hash(raw);
    const stored = await RefreshToken.findOne({ token: hashed });
    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
      if (stored) await RefreshToken.updateMany({ user: stored.user }, { isRevoked: true });
      res.clearCookie('refreshToken');
      return res.status(401).json({ message: 'Refresh token invalid or reused' });
    }
    const newRaw = signRefreshToken({ sub: payload.sub });
    stored.isRevoked = true;
    stored.replacedByToken = hash(newRaw);
    await stored.save();
    await RefreshToken.create({
      token: hash(newRaw),
      user: payload.sub,
      expiresAt: new Date(Date.now() + REFRESH_TTL),
    });
    res.cookie('refreshToken', newRaw, { httpOnly: true, sameSite: 'strict', maxAge: REFRESH_TTL });
    const user = await User.findById(payload.sub);
    res.json({ accessToken: signAccessToken({ sub: payload.sub }), user: user.toPublic() });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.logout = async (req, res) => {
  try {
    const raw = req.cookies?.refreshToken;
    if (raw) {
      await RefreshToken.updateOne({ token: hash(raw) }, { isRevoked: true });
      res.clearCookie('refreshToken');
    }
    res.json({ message: 'Logged out' });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.me = (req, res) => res.json({ user: req.user.toPublic() });
