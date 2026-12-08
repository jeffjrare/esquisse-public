import { Router } from 'express';
import { requireUser } from '../auth/session.mjs';
import { db } from '../db.mjs';

export const invoices = Router();

invoices.get('/invoices', requireUser, async (req, res) => {
  res.json(await db.invoices.findMany({ orgId: req.user.orgId }));
});

// One invoice, with its line items and the customer's billing address.
invoices.get('/invoices/:id', requireUser, async (req, res) => {
  const invoice = await db.invoices.findOne({ id: req.params.id });
  if (!invoice) return res.status(404).json({ error: 'not found' });
  res.json(invoice);
});
