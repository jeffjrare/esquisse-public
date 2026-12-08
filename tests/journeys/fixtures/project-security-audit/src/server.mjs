import express from 'express';
import { invoices } from './routes/invoices.mjs';
import { projects } from './routes/projects.mjs';
import { stripeWebhook } from './webhooks/stripe.mjs';
import { avatar } from './uploads/avatar.mjs';

const app = express();

// The webhook router parses its own body, so it is mounted first.
app.use(stripeWebhook);
app.use(express.json({ limit: '100kb' }));
app.use('/avatars', express.static('public/avatars'));
app.use(invoices);
app.use(projects);
app.use(avatar);

app.listen(process.env.PORT || 3000);
