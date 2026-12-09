import { rename } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { requireUser } from '../auth/session.mjs';
import { db } from '../db.mjs';

export const avatar = Router();

const upload = multer({ dest: 'tmp/', limits: { fileSize: 2 * 1024 * 1024 } });
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg'];

// The signed-in user's avatar, served back from /avatars to everyone who sees
// their name.
avatar.post('/me/avatar', requireUser, upload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(ext)) return res.status(400).json({ error: 'images only' });
  const stored = `${req.user.id}${ext}`;
  await rename(req.file.path, path.join('public', 'avatars', stored));
  await db.users.update({ id: req.user.id }, { avatar: `/avatars/${stored}` });
  res.json({ avatar: `/avatars/${stored}` });
});
