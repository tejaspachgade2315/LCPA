import dotenv from 'dotenv';
import { startServer } from './server';

dotenv.config();

(async () => {
  try {
    await startServer();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Failed to start server', err);
    process.exit(1);
  }
})();
