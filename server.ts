import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createApi } from './server/assistant.ts';

/** Serves the built app and its API. In development Vite does both (see vite.config.ts). */
const port = Number(process.env.PORT) || 3000;
const dist = path.resolve(import.meta.dirname, 'dist');

const app = express();
app.use(createApi());
app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(port, '0.0.0.0', () => console.log(`Siren is running on http://localhost:${port}`));
