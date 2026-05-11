import { randomUUID } from 'node:crypto';

export interface Todo {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface TodoUpdate {
  title?: string;
  done?: boolean;
}

export class TodoNotFoundError extends Error {
  constructor(id: string) {
    super(`Todo not found: ${id}`);
    this.name = 'TodoNotFoundError';
  }
}

export class InvalidTodoTitleError extends Error {
  constructor(reason: string) {
    super(`Invalid todo title: ${reason}`);
    this.name = 'InvalidTodoTitleError';
  }
}

const MIN_TITLE_LENGTH = 1;
const MAX_TITLE_LENGTH = 200;

function validateTitle(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new InvalidTodoTitleError('title must be a string');
  }
  const title = raw.trim();
  if (title.length < MIN_TITLE_LENGTH) {
    throw new InvalidTodoTitleError('title cannot be empty');
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new InvalidTodoTitleError(`title exceeds ${MAX_TITLE_LENGTH} characters`);
  }
  return title;
}

export class TodoRepository {
  private readonly items = new Map<string, Todo>();

  create(rawTitle: unknown): Todo {
    const title = validateTitle(rawTitle);
    const todo: Todo = {
      id: randomUUID(),
      title,
      done: false,
      createdAt: new Date().toISOString(),
    };
    this.items.set(todo.id, todo);
    return todo;
  }

  list(): Todo[] {
    return Array.from(this.items.values());
  }

  get(id: string): Todo {
    const todo = this.items.get(id);
    if (!todo) {
      throw new TodoNotFoundError(id);
    }
    return todo;
  }

  update(id: string, patch: TodoUpdate): Todo {
    const current = this.get(id);
    const next: Todo = { ...current };
    if (patch.title !== undefined) {
      next.title = validateTitle(patch.title);
    }
    if (patch.done !== undefined) {
      if (typeof patch.done !== 'boolean') {
        throw new InvalidTodoTitleError('done must be a boolean');
      }
      next.done = patch.done;
    }
    this.items.set(id, next);
    return next;
  }

  delete(id: string): void {
    if (!this.items.delete(id)) {
      throw new TodoNotFoundError(id);
    }
  }

  countPending(): number {
    let count = 0;
    for (const todo of this.items.values()) {
      if (!todo.done) {
        count += 1;
      }
    }
    return count;
  }
}
