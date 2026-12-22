import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class SiengeAnexoIntegration {
  private readonly logger = new Logger(SiengeAnexoIntegration.name);

  constructor(
    private readonly http: HttpService,
    private readonly crypto: CryptoService,
  ) {}

  private basicAuth(config: any): string {
    const senha = this.crypto.decrypt(config.password);
    return 'Basic ' + Buffer.from(`${config.username}:${senha}`).toString('base64');
  }

  async buscarAnexos(config: any, billId: number): Promise<any[]> {
    try {
      const { data } = await firstValueFrom(
        this.http.get(`${config.host.replace(/\/$/, '')}/bills/${billId}/attachments`, {
          headers: { Authorization: this.basicAuth(config) },
        }),
      );
      return Array.isArray(data) ? data : (data?.results ?? []);
    } catch (err: any) {
      this.logger.error(`Sienge buscarAnexos billId=${billId}`, err.response?.data || err.message);
      throw new BadRequestException(`Falha ao buscar anexos Sienge (billId=${billId}).`);
    }
  }

  async baixarAnexo(config: any, billId: number, attachmentId: number): Promise<Buffer> {
    try {
      const { data } = await firstValueFrom(
        this.http.get(`${config.host.replace(/\/$/, '')}/bills/${billId}/attachments/${attachmentId}`, {
          headers: { Authorization: this.basicAuth(config) },
          responseType: 'arraybuffer',
        }),
      );
      return Buffer.from(data);
    } catch (err: any) {
      this.logger.error(`Sienge baixarAnexo billId=${billId} attachmentId=${attachmentId}`, err.response?.data || err.message);
      throw new BadRequestException('Falha no download do anexo Sienge.');
    }
  }

  async enviarAnexo(config: any, billId: number, payload: {
    fileName: string;
    fileContentBase64: string;
  }): Promise<any> {
    try {
      const { data } = await firstValueFrom(
        this.http.post(
          `${config.host.replace(/\/$/, '')}/bills/${billId}/attachments`,
          payload,
          { headers: { Authorization: this.basicAuth(config), 'Content-Type': 'application/json' } },
        ),
      );
      return data;
    } catch (err: any) {
      this.logger.error(`Sienge enviarAnexo billId=${billId}`, err.response?.data || err.message);
      throw new BadRequestException('Falha no envio do anexo ao Sienge.');
    }
  }
}
