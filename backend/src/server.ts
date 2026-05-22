import 'dotenv/config';
import app from './app';
import { prisma } from './lib/prisma';

const PORT = parseInt(process.env.PORT ?? '5000');

async function main() {
  // Verify DB connection on startup
  await prisma.$connect();
  console.log('✅ Database connected');

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`   Environment: ${process.env.NODE_ENV ?? 'development'}`);
  });
}

main().catch(async (err) => {
  console.error('❌ Failed to start server:', err);
  await prisma.$disconnect();
  process.exit(1);
});
