import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

describe('app routes', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp();
  });

  describe('GET /health', () => {
    it('returns ok with pending count', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', pending: 0 });
    });
  });

  describe('GET /todos', () => {
    it('returns empty list initially', async () => {
      const res = await request(app).get('/todos');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('POST /todos', () => {
    it('creates a todo and returns 201', async () => {
      const res = await request(app).post('/todos').send({ title: 'hello' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ title: 'hello', done: false });
      expect(res.body.id).toBeDefined();
    });

    it('returns 400 with InvalidTodoTitleError on empty title', async () => {
      const res = await request(app).post('/todos').send({ title: '' });
      expect(res.status).toBe(400);
      expect(res.body.error.name).toBe('InvalidTodoTitleError');
    });

    it('returns 400 on missing title', async () => {
      const res = await request(app).post('/todos').send({});
      expect(res.status).toBe(400);
    });
  });

  describe('GET /todos/:id', () => {
    it('returns 404 with TodoNotFoundError for unknown id', async () => {
      const res = await request(app).get('/todos/nope');
      expect(res.status).toBe(404);
      expect(res.body.error.name).toBe('TodoNotFoundError');
    });

    it('returns the created todo', async () => {
      const created = await request(app).post('/todos').send({ title: 'x' });
      const res = await request(app).get(`/todos/${created.body.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(created.body);
    });
  });

  describe('PATCH /todos/:id', () => {
    it('updates done flag', async () => {
      const created = await request(app).post('/todos').send({ title: 'x' });
      const res = await request(app).patch(`/todos/${created.body.id}`).send({ done: true });
      expect(res.status).toBe(200);
      expect(res.body.done).toBe(true);
    });

    it('returns 404 for unknown id', async () => {
      const res = await request(app).patch('/todos/nope').send({ done: true });
      expect(res.status).toBe(404);
    });

    it('returns 400 on invalid title', async () => {
      const created = await request(app).post('/todos').send({ title: 'x' });
      const res = await request(app).patch(`/todos/${created.body.id}`).send({ title: '' });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /todos/:id', () => {
    it('deletes existing todo and returns 204', async () => {
      const created = await request(app).post('/todos').send({ title: 'x' });
      const res = await request(app).delete(`/todos/${created.body.id}`);
      expect(res.status).toBe(204);
      const after = await request(app).get(`/todos/${created.body.id}`);
      expect(after.status).toBe(404);
    });

    it('returns 404 for unknown id', async () => {
      const res = await request(app).delete('/todos/nope');
      expect(res.status).toBe(404);
    });
  });
});
