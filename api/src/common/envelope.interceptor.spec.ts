import { StreamableFile } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { EnvelopeInterceptor } from './envelope.interceptor.js';

function run(path: string, body: unknown) {
  const interceptor = new EnvelopeInterceptor();
  return firstValueFrom(
    interceptor.intercept(
      {
        switchToHttp: () => ({
          getRequest: () => ({ path }),
        }),
      } as never,
      { handle: () => of(body) },
    ),
  );
}

describe('EnvelopeInterceptor', () => {
  it('wraps plain payloads in the success envelope', async () => {
    await expect(run('/api/v1/health', { status: 'ok' })).resolves.toEqual({
      success: true,
      data: { status: 'ok' },
    });
  });

  it('wraps paginated payloads with meta', async () => {
    await expect(
      run('/api/v1/customers', {
        data: [{ id: 1 }],
        meta: { count: 1, page: 1, page_size: 20 },
      }),
    ).resolves.toEqual({
      success: true,
      data: [{ id: 1 }],
      meta: { count: 1, page: 1, page_size: 20 },
    });
  });

  it('leaves docs responses unwrapped', async () => {
    await expect(run('/api/v1/schema', { openapi: '3.0.0' })).resolves.toEqual({
      openapi: '3.0.0',
    });
  });

  it('leaves binary responses unwrapped', async () => {
    const file = new StreamableFile(Buffer.from('xlsx'));
    await expect(run('/api/v1/orders/export', file)).resolves.toBe(file);
  });
});
