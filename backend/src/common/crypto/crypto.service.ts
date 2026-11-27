import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class CryptoService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly ivLength = 12;
  private readonly authTagLength = 16;

  constructor() {
    if (!process.env.CRYPTO_KEY) {
      throw new Error('CRYPTO_KEY environment variable is not defined.');
    }

    const keyBuffer = Buffer.from(process.env.CRYPTO_KEY, 'hex');

    if (keyBuffer.length !== 32) {
      throw new BadRequestException(
        'CRYPTO_KEY deve ser um hex de 32 bytes (64 caracteres hexadecimais).',
      );
    }
  }

  encrypt(value: string): string {
    if (typeof value !== 'string') {
      throw new BadRequestException('Valor a ser criptografado deve ser uma string.');
    }

    const iv = crypto.randomBytes(this.ivLength);
    const keyBuffer = Buffer.from(process.env.CRYPTO_KEY, 'hex');
    const cipher = crypto.createCipheriv(this.algorithm, keyBuffer, iv);

    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return [
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext.toString('base64'),
    ].join(':');
  }

  decrypt(encryptedValue: string): string {
    if (typeof encryptedValue !== 'string' || encryptedValue.trim() === '') {
      return '';
    }

    const parts = encryptedValue.split(':');
    if (parts.length !== 3) {
      throw new BadRequestException('Formato de valor criptografado inválido.');
    }

    const iv = Buffer.from(parts[0], 'base64');
    const authTag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');

    if (iv.length !== this.ivLength) {
      throw new BadRequestException('Tamanho de IV inválido.');
    }

    if (authTag.length !== this.authTagLength) {
      throw new BadRequestException('Tamanho de authTag inválido.');
    }

    const keyBuffer = Buffer.from(process.env.CRYPTO_KEY, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, keyBuffer, iv);
    decipher.setAuthTag(authTag);

    let decrypted;
    try {
      decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
    } catch {
      throw new BadRequestException('Falha na descriptografia: dados corrompidos ou chave inválida.');
    }

    return decrypted.toString('utf8');
  }
}
