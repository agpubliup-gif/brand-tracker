import CryptoJS from 'crypto-js';

/**
 * Criptografia AES para tokens e dados sensíveis no banco
 * Chave vem de variável de ambiente (ENCRYPTION_KEY)
 * Tokens de clientes são criptografados antes de salvar
 * e descriptografados server-side quando precisam ser usados
 */

function getEncryptionKey(): string {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error('ENCRYPTION_KEY not set in environment variables');
  }
  return key;
}

export function encrypt(text: string): string {
  return CryptoJS.AES.encrypt(text, getEncryptionKey()).toString();
}

export function decrypt(ciphertext: string): string {
  const bytes = CryptoJS.AES.decrypt(ciphertext, getEncryptionKey());
  return bytes.toString(CryptoJS.enc.Utf8);
}
