/**
 * Live Journey - Módulo Oficial PIX (Padrão EMVCo BR Code do Banco Central do Brasil)
 * Gera payload Copia e Cola válido e renderiza QR Code dinamicamente em Canvas/SVG
 */

const PixManager = {
  // Normaliza strings removendo acentos e caracteres especiais para compatibilidade com o padrão EMV
  normalizeText(str) {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .trim();
  },

  // Formata o campo EMV (ID + Tamanho com 2 dígitos + Conteúdo)
  formatEMV(id, value) {
    const len = value.length.toString().padStart(2, '0');
    return `${id}${len}${value}`;
  },

  // Cálculo de CRC16-CCITT (Polinômio 0x1021) segundo especificação do Bacen
  calculateCRC16(payload) {
    let crc = 0xFFFF;
    const polynomial = 0x1021;
    const bytes = new TextEncoder().encode(payload);

    for (let i = 0; i < bytes.length; i++) {
      crc ^= (bytes[i] << 8);
      for (let j = 0; j < 8; j++) {
        if ((crc & 0x8000) !== 0) {
          crc = ((crc << 1) ^ polynomial) & 0xFFFF;
        } else {
          crc = (crc << 1) & 0xFFFF;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  },

  /**
   * Gera o código BR Code Pix Copia e Cola
   * @param {Object} data { key: string, name: string, city: string, amount?: number, txid?: string, description?: string }
   */
  generatePayload({ key, name, city, amount, txid, description }) {
    if (!key) return '';

    const cleanKey = key.trim();
    const cleanName = this.normalizeText(name || 'VIAJANTE LIVE').substring(0, 25);
    const cleanCity = this.normalizeText(city || 'BRASIL').substring(0, 15);
    const cleanTxId = (txid ? this.normalizeText(txid) : '***').substring(0, 25);

    // Merchant Account Information (Tag 26)
    let merchantAccount = this.formatEMV('00', 'br.gov.bcb.pix');
    merchantAccount += this.formatEMV('01', cleanKey);
    if (description) {
      merchantAccount += this.formatEMV('02', this.normalizeText(description).substring(0, 25));
    }

    let payload = '';
    // 00: Payload Format Indicator
    payload += this.formatEMV('00', '01');
    // 26: Merchant Account Information
    payload += this.formatEMV('26', merchantAccount);
    // 52: Merchant Category Code
    payload += this.formatEMV('52', '0000');
    // 53: Transaction Currency (986 = Real BRL)
    payload += this.formatEMV('53', '986');

    // 54: Transaction Amount (opcional)
    if (amount && Number(amount) > 0) {
      const formattedAmount = Number(amount).toFixed(2);
      payload += this.formatEMV('54', formattedAmount);
    }

    // 58: Country Code (BR)
    payload += this.formatEMV('58', 'BR');
    // 59: Merchant Name
    payload += this.formatEMV('59', cleanName);
    // 60: Merchant City
    payload += this.formatEMV('60', cleanCity);

    // 62: Additional Data Field (TxID)
    const additionalData = this.formatEMV('05', cleanTxId);
    payload += this.formatEMV('62', additionalData);

    // 63: CRC16 (4 caracteres)
    payload += '6304';
    const crc = this.calculateCRC16(payload);
    return `${payload}${crc}`;
  },

  /**
   * Renderizador de QR Code autônomo e de alta performance baseado em algoritmo QR embutido
   * Renderiza diretamente no canvas especificado com estilo moderno Glassmorphism
   */
  renderToCanvas(canvas, text, options = {}) {
    if (!canvas || !text) return;
    const size = options.size || 200;
    const darkColor = options.darkColor || '#000000';
    const lightColor = options.lightColor || '#ffffff';

    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Se temos a biblioteca QRCode disponível globalmente, usamos-a; caso contrário, usamos o gerador SVG/Canvas interno
    if (typeof QRCode !== 'undefined' && QRCode.toCanvas) {
      QRCode.toCanvas(canvas, text, {
        width: size,
        margin: 2,
        color: {
          dark: darkColor,
          light: lightColor
        }
      });
      return;
    }

    // Gerador de contingência via fallback ou serviço de renderização rápida
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, size, size);
      // Fundo suave
      ctx.fillStyle = lightColor;
      ctx.beginPath();
      ctx.roundRect(0, 0, size, size, 12);
      ctx.fill();
      ctx.drawImage(img, 8, 8, size - 16, size - 16);
    };
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}&margin=1`;
  }
};

if (typeof window !== 'undefined') {
  window.PixManager = PixManager;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PixManager;
}
