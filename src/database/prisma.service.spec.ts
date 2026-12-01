import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  adapter: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
  client: vi.fn(),
}));

vi.mock('@prisma/adapter-pg', () => ({
  PrismaPg: class {
    constructor(options: unknown) {
      mocks.adapter(options);
    }
  },
}));

vi.mock('../generated/prisma/client.js', () => ({
  PrismaClient: class {
    constructor(options: unknown) {
      mocks.client(options);
    }

    $connect() {
      return mocks.connect();
    }

    $disconnect() {
      return mocks.disconnect();
    }
  },
}));

import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    vi.clearAllMocks();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('requires a database URL', () => {
    delete process.env.DATABASE_URL;

    expect(() => new PrismaService()).toThrow(
      'DATABASE_URL no está definida. Copia .env.example a .env.',
    );
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it('configures the PostgreSQL adapter and delegates lifecycle hooks', async () => {
    process.env.DATABASE_URL = 'postgresql://test:secret@localhost/test';
    const service = new PrismaService();

    expect(mocks.adapter).toHaveBeenCalledWith({
      connectionString: process.env.DATABASE_URL,
    });
    expect(mocks.client).toHaveBeenCalledWith({
      adapter: expect.any(Object),
    });

    await service.onModuleInit();
    await service.onModuleDestroy();
    expect(mocks.connect).toHaveBeenCalledOnce();
    expect(mocks.disconnect).toHaveBeenCalledOnce();
  });
});
