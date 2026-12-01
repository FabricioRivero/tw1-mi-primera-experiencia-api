import { describe, expect, it } from 'vitest';
import { PERMISSIONS_KEY, Permissions } from './permissions.decorator.js';

describe('Permissions decorator', () => {
  it('stores the required permissions as handler metadata', () => {
    class TestController {
      handler(this: void) {}
    }
    const handler = TestController.prototype.handler;

    Permissions('oferta:leer', 'oferta:actualizar')(
      TestController.prototype,
      'handler',
      Object.getOwnPropertyDescriptor(TestController.prototype, 'handler')!,
    );

    expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([
      'oferta:leer',
      'oferta:actualizar',
    ]);
  });
});
