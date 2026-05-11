import { Router } from 'express';
import type { TodoRepository } from '../lib/todos.js';

export function createTodosRouter(repo: TodoRepository): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(repo.list());
  });

  router.post('/', (req, res, next) => {
    try {
      const body = req.body as { title?: unknown };
      const todo = repo.create(body.title);
      res.status(201).json(todo);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', (req, res, next) => {
    try {
      res.json(repo.get(req.params.id));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', (req, res, next) => {
    try {
      const body = req.body as { title?: string; done?: boolean };
      const todo = repo.update(req.params.id, body);
      res.json(todo);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      repo.delete(req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
