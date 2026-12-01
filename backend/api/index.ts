// Vercel serverless entry for the QAP Express API.
// Vercel invokes this file's default export per request; the Express app is
// built in src/index.ts (which only calls app.listen when NOT on Vercel).
import app from '../src/index';

export default app;
