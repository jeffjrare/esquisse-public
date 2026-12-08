import { Router } from 'express';
import { requireUser } from '../auth/session.mjs';
import { db } from '../db.mjs';

export const projects = Router();

// The org's projects. Both queries are scoped to the caller's org, so a project
// id from another org finds nothing and answers 404.
projects.get('/projects', requireUser, async (req, res) => {
  res.json(await db.projects.findMany({ orgId: req.user.orgId }));
});

projects.get('/projects/:id', requireUser, async (req, res) => {
  const project = await db.projects.findOne({ id: req.params.id, orgId: req.user.orgId });
  if (!project) return res.status(404).json({ error: 'not found' });
  res.json(project);
});
