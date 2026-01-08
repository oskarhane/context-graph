import { startServer } from './server.ts';
import { initializeSchema } from '../db/schema.ts';

// Initialize database schema on startup
await initializeSchema();

// Start API server
startServer();
