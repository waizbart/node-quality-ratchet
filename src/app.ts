import express, { type Express } from 'express';
import { TodoRepository } from './lib/todos.js';
import { createTodosRouter } from './routes/todos.js';
import { errorHandler } from './middleware/errorHandler.js';

export interface AppOptions {
  repo?: TodoRepository;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const repo = options.repo ?? new TodoRepository();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', pending: repo.countPending() });
  });

  app.use('/todos', createTodosRouter(repo));

  app.use(errorHandler);

  return app;
}
