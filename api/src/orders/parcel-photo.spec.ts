import { validateParcelPhotoFile } from './parcel-photo.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

function file(
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  return {
    fieldname: 'parcel_photo',
    originalname: 'parcel.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: JPEG.length,
    buffer: JPEG,
    destination: '',
    filename: '',
    path: '',
    stream: undefined as never,
    ...overrides,
  };
}

describe('validateParcelPhotoFile', () => {
  it('accepts a JPEG parcel photo', () => {
    expect(validateParcelPhotoFile(file()).originalname).toBe('parcel.jpg');
  });

  it('rejects a missing file', () => {
    expect(() => validateParcelPhotoFile(undefined)).toThrow();
  });

  it('rejects a non-image upload', () => {
    expect(() =>
      validateParcelPhotoFile(
        file({
          originalname: 'notes.pdf',
          mimetype: 'application/pdf',
          buffer: Buffer.from('%PDF-1.4 fake'),
        }),
      ),
    ).toThrow();
  });

  it('rejects a JPEG name with non-image bytes', () => {
    expect(() =>
      validateParcelPhotoFile(
        file({
          buffer: Buffer.from('fake-image-bytes'),
          size: 16,
        }),
      ),
    ).toThrow();
  });
});
