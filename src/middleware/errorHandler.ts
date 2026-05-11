import type { ErrorRequestHandler } from 'express';
import { TodoNotFoundError, InvalidTodoTitleError } from '../lib/todos.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof TodoNotFoundError) {
    res.status(404).json({ error: { name: err.name, message: err.message } });
    return;
  }
  if (err instanceof InvalidTodoTitleError) {
    res.status(400).json({ error: { name: err.name, message: err.message } });
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  res.status(500).json({ error: { name: 'InternalServerError', message } });
};
