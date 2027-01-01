import { Controller, Get, Header } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/decorators.js';

@ApiExcludeController()
@Public()
@Controller('redoc')
export class DocsController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  redoc(): string {
    return `<!DOCTYPE html>
<html>
  <head>
    <title>EverywhereDeli API</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>body { margin: 0; padding: 0; }</style>
  </head>
  <body>
    <redoc spec-url="/api/v1/schema/"></redoc>
    <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
  </body>
</html>`;
  }
}
