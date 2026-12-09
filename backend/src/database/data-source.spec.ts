import { buildTypeOrmOptions } from './data-source';

describe('Database Configuration (buildTypeOrmOptions)', () => {
  it('configures Neon-friendly SSL and connection pool limits for concurrent tab requests', () => {
    const options = buildTypeOrmOptions(
      'postgresql://user:pass@ep-host.neon.tech/quizora?sslmode=require',
      'true',
      true,
    ) as {
      ssl: { rejectUnauthorized: boolean };
      extra: {
        max: number;
        idleTimeoutMillis: number;
        connectionTimeoutMillis: number;
      };
    };

    expect(options.ssl).toEqual({ rejectUnauthorized: false });
    expect(options.extra).toEqual({
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  });
});
