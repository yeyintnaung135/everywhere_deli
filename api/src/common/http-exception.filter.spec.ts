import {
  BadRequestException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter.js';

function createHost() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  return {
    json,
    status,
    host: {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ path: '/api/v1/orders' }),
      }),
    },
  };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('maps validation errors to the Django envelope', () => {
    const { host, status, json } = createHost();
    filter.catch(
      new BadRequestException({
        message: 'Validation failed.',
        errors: { username: ['This field is required.'] },
      }),
      host as never,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: {},
      errors: { username: ['This field is required.'] },
      message: 'Validation failed.',
    });
  });

  it('maps missing auth to the Django 401 envelope', () => {
    const { host, status, json } = createHost();
    filter.catch(
      new UnauthorizedException(
        'Authentication credentials were not provided.',
      ),
      host as never,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: {},
      errors: {
        detail: ['Authentication credentials were not provided.'],
      },
      message: 'Authentication credentials were not provided.',
    });
  });

  it('maps missing resources to the Django 404 envelope', () => {
    const { host, status, json } = createHost();
    filter.catch(new NotFoundException('Not found.'), host as never);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: {},
      errors: { detail: ['Not found.'] },
      message: 'The requested resource was not found.',
    });
  });

  it('hides unexpected exception details', () => {
    const { host, status, json } = createHost();
    filter.catch(
      new Error('secret DB password=hunter2 stacktrace'),
      host as never,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      success: false,
      data: {},
      errors: {},
      message: 'An unexpected error occurred.',
    });
    expect(JSON.stringify(json.mock.calls[0]?.[0])).not.toContain('hunter2');
  });
});
