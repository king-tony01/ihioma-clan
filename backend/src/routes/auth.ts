import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db';
import { requireAuth, signToken, UserRole } from '../middleware/auth';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const result = await query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      section_id: string | null;
      is_active: boolean;
    }>(
      `SELECT id, full_name, email, password_hash, role, section_id, is_active
       FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const authUser = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      sectionId: user.section_id,
    };
    const token = signToken(authUser);

    res.json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

export default router;
