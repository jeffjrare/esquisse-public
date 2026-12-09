import express, { Router } from 'express';
import { db } from '../db.mjs';

export const stripeWebhook = Router();

// Stripe calls this when a checkout completes: the org that paid moves to the
// pro plan.
stripeWebhook.post('/webhooks/stripe', express.json(), async (req, res) => {
  const event = req.body;
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    await db.orgs.update({ id: session.metadata.orgId }, { plan: 'pro', stripeCustomer: session.customer });
  }
  res.sendStatus(200);
});
