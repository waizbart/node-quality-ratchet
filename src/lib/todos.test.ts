import { describe, it, expect, beforeEach } from 'vitest';
import { TodoRepository, TodoNotFoundError, InvalidTodoTitleError } from './todos.js';

describe('TodoRepository', () => {
  let repo: TodoRepository;

  beforeEach(() => {
    repo = new TodoRepository();
  });

  describe('create', () => {
    it('creates a todo with trimmed title, not done, with id and createdAt', () => {
      const todo = repo.create('  buy milk  ');
      expect(todo.title).toBe('buy milk');
      expect(todo.done).toBe(false);
      expect(todo.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(typeof todo.createdAt).toBe('string');
      expect(new Date(todo.createdAt).toString()).not.toBe('Invalid Date');
    });

    it('rejects non-string title', () => {
      expect(() => repo.create(123)).toThrow(InvalidTodoTitleError);
      expect(() => repo.create(null)).toThrow(InvalidTodoTitleError);
      expect(() => repo.create(undefined)).toThrow(InvalidTodoTitleError);
    });

    it('rejects empty title (boundary: 0 chars after trim)', () => {
      expect(() => repo.create('')).toThrow(InvalidTodoTitleError);
      expect(() => repo.create('   ')).toThrow(InvalidTodoTitleError);
    });

    it('accepts title with exactly 1 char (boundary: MIN)', () => {
      const todo = repo.create('a');
      expect(todo.title).toBe('a');
    });

    it('accepts title with exactly 200 chars (boundary: MAX)', () => {
      const title = 'x'.repeat(200);
      const todo = repo.create(title);
      expect(todo.title.length).toBe(200);
    });

    it('rejects title with 201 chars (boundary: MAX+1)', () => {
      const title = 'x'.repeat(201);
      expect(() => repo.create(title)).toThrow(InvalidTodoTitleError);
    });

    it('assigns unique ids to each todo', () => {
      const a = repo.create('a');
      const b = repo.create('b');
      expect(a.id).not.toBe(b.id);
    });
  });

  describe('list', () => {
    it('returns empty array when no todos exist', () => {
      expect(repo.list()).toEqual([]);
    });

    it('returns exactly 1 todo when 1 exists', () => {
      const created = repo.create('only');
      const list = repo.list();
      expect(list).toHaveLength(1);
      expect(list[0]).toEqual(created);
    });

    it('returns all todos when N exist (preserving each item)', () => {
      const a = repo.create('a');
      const b = repo.create('b');
      const c = repo.create('c');
      const list = repo.list();
      expect(list).toHaveLength(3);
      expect(list).toEqual(expect.arrayContaining([a, b, c]));
    });
  });

  describe('get', () => {
    it('returns the matching todo', () => {
      const created = repo.create('x');
      expect(repo.get(created.id)).toEqual(created);
    });

    it('throws TodoNotFoundError for unknown id', () => {
      expect(() => repo.get('nope')).toThrow(TodoNotFoundError);
    });

    it('throws TodoNotFoundError after delete', () => {
      const created = repo.create('x');
      repo.delete(created.id);
      expect(() => repo.get(created.id)).toThrow(TodoNotFoundError);
    });
  });

  describe('update', () => {
    it('updates title only when title is provided', () => {
      const created = repo.create('old');
      const updated = repo.update(created.id, { title: 'new' });
      expect(updated.title).toBe('new');
      expect(updated.done).toBe(false);
      expect(updated.id).toBe(created.id);
      expect(updated.createdAt).toBe(created.createdAt);
    });

    it('updates done only when done is provided', () => {
      const created = repo.create('x');
      const updated = repo.update(created.id, { done: true });
      expect(updated.title).toBe('x');
      expect(updated.done).toBe(true);
    });

    it('updates both title and done when both provided', () => {
      const created = repo.create('old');
      const updated = repo.update(created.id, { title: 'new', done: true });
      expect(updated.title).toBe('new');
      expect(updated.done).toBe(true);
    });

    it('toggles done from false to true', () => {
      const created = repo.create('x');
      expect(created.done).toBe(false);
      const after = repo.update(created.id, { done: true });
      expect(after.done).toBe(true);
    });

    it('toggles done from true back to false', () => {
      const created = repo.create('x');
      repo.update(created.id, { done: true });
      const after = repo.update(created.id, { done: false });
      expect(after.done).toBe(false);
    });

    it('persists update so subsequent get returns the new state', () => {
      const created = repo.create('old');
      repo.update(created.id, { title: 'new', done: true });
      const fetched = repo.get(created.id);
      expect(fetched.title).toBe('new');
      expect(fetched.done).toBe(true);
    });

    it('rejects empty title on update (boundary)', () => {
      const created = repo.create('x');
      expect(() => repo.update(created.id, { title: '' })).toThrow(InvalidTodoTitleError);
    });

    it('rejects title > 200 chars on update (boundary)', () => {
      const created = repo.create('x');
      expect(() => repo.update(created.id, { title: 'y'.repeat(201) })).toThrow(
        InvalidTodoTitleError,
      );
    });

    it('rejects non-boolean done', () => {
      const created = repo.create('x');
      expect(() => repo.update(created.id, { done: 'yes' as unknown as boolean })).toThrow(
        InvalidTodoTitleError,
      );
    });

    it('throws TodoNotFoundError for unknown id', () => {
      expect(() => repo.update('nope', { title: 'x' })).toThrow(TodoNotFoundError);
    });

    it('does not mutate the original todo (immutable update)', () => {
      const created = repo.create('old');
      const originalSnapshot = { ...created };
      repo.update(created.id, { title: 'new', done: true });
      expect(created).toEqual(originalSnapshot);
    });
  });

  describe('delete', () => {
    it('removes the todo', () => {
      const created = repo.create('x');
      repo.delete(created.id);
      expect(repo.list()).toEqual([]);
    });

    it('throws TodoNotFoundError for unknown id', () => {
      expect(() => repo.delete('nope')).toThrow(TodoNotFoundError);
    });

    it('throws TodoNotFoundError when deleting twice', () => {
      const created = repo.create('x');
      repo.delete(created.id);
      expect(() => repo.delete(created.id)).toThrow(TodoNotFoundError);
    });
  });

  describe('countPending', () => {
    it('returns 0 for empty repo (boundary)', () => {
      expect(repo.countPending()).toBe(0);
    });

    it('returns 1 when one pending todo exists (boundary)', () => {
      repo.create('x');
      expect(repo.countPending()).toBe(1);
    });

    it('returns 0 when only completed todos exist', () => {
      const a = repo.create('a');
      repo.update(a.id, { done: true });
      expect(repo.countPending()).toBe(0);
    });

    it('counts only pending among mixed', () => {
      const a = repo.create('a');
      repo.create('b');
      const c = repo.create('c');
      repo.update(a.id, { done: true });
      repo.update(c.id, { done: true });
      expect(repo.countPending()).toBe(1);
    });

    it('decreases when a pending todo is marked done', () => {
      const a = repo.create('a');
      repo.create('b');
      expect(repo.countPending()).toBe(2);
      repo.update(a.id, { done: true });
      expect(repo.countPending()).toBe(1);
    });

    it('increases when a done todo is reverted to pending', () => {
      const a = repo.create('a');
      repo.update(a.id, { done: true });
      expect(repo.countPending()).toBe(0);
      repo.update(a.id, { done: false });
      expect(repo.countPending()).toBe(1);
    });
  });
});
