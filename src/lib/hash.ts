import { createHash } from 'crypto';

/**
 * Hash SHA-256 para dados pessoais enviados à Meta CAPI
 * Regras da Meta:
 * - Lowercase antes de hashear
 * - Remover espaços antes/depois
 * - Email: lowercase
 * - Phone: só números, com código do país (ex: 5511999999999)
 * - Nome: lowercase, sem acentos
 */

export function sha256(value: string): string {
  return createHash('sha256')
    .update(value.trim().toLowerCase())
    .digest('hex');
}

export function hashEmail(email: string): string {
  return sha256(email.trim().toLowerCase());
}

export function hashPhone(phone: string): string {
  // Remove tudo que não é número
  const cleaned = phone.replace(/\D/g, '');
  // Adiciona código do Brasil se não tiver
  const withCountry = cleaned.length <= 11 ? `55${cleaned}` : cleaned;
  return sha256(withCountry);
}

export function hashName(name: string): string {
  return sha256(
    name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove acentos
  );
}

export function hashCity(city: string): string {
  return hashName(city); // mesma lógica
}

export function hashState(state: string): string {
  return sha256(state.trim().toLowerCase());
}

export function hashCountry(country: string): string {
  return sha256(country.trim().toLowerCase());
}

export function hashZip(zip: string): string {
  // Remove hífen do CEP brasileiro
  return sha256(zip.replace(/\D/g, ''));
}

/**
 * Gera event_id único para deduplicação Meta
 * Mesmo ID enviado pelo Pixel (browser) e pela API → Meta conta 1x
 */
export function generateEventId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `bt_${timestamp}_${random}`;
}

/**
 * Gera user_id (vinculador único)
 * Nasce no primeiro visit, viaja via URL pelo funil inteiro
 */
export function generateUserId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 12);
  return `btu_${timestamp}_${random}`;
}
