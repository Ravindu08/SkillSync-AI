import http from 'http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';
import { initSocketIO } from './sockets/index.js';

async function startServer() {
  await connectDB();

  const httpServer = http.createServer(app);
  initSocketIO(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`🚀 SkillSync AI server running on http://localhost:${env.PORT}`);
  });
}

startServer();
