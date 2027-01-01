import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupDocs(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('EverywhereDeli API')
    .setDescription(
      'Versioned EverywhereDeli backend API. Authenticate with a JWT access token in the Authorization header as Bearer <access_token>.',
    )
    .setVersion('v1')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'JWT access token. Example header: Authorization: Bearer <access_token>',
      },
      'BearerAuth',
    )
    .addTag('Authentication', 'JWT login, refresh, logout, and current user')
    .addTag('Users', 'User accounts and roles')
    .addTag('Customers', 'Customer records')
    .addTag('Shops', 'Partner shops / OS senders')
    .addTag('Products', 'Product catalog')
    .addTag('Orders', 'Delivery jobs / orders')
    .addTag('Payments', 'Customer order payments')
    .addTag('Deliveries', 'Delivery assignment and provider payments')
    .addTag('Returns', 'Return requests and refunds')
    .addTag('Health', 'Liveness and database connectivity')
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, documentFactory, {
    useGlobalPrefix: true,
    jsonDocumentUrl: 'schema',
    swaggerOptions: {
      persistAuthorization: false,
      displayRequestDuration: true,
    },
    customSiteTitle: 'EverywhereDeli API',
  });
}
