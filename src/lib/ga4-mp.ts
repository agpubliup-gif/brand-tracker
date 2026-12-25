import { decrypt } from './encrypt';

interface GA4Event {
  name: string;
  params?: Record<string, string | number | boolean>;
}

interface SendToGA4Params {
  measurementId: string;
  apiSecretEncrypted: string;
  clientId: string; // ga_client_id do visitor (mesmo _ga cookie)
  events: GA4Event[];
  userId?: string; // vinculador único
}

/**
 * Envia eventos para GA4 via Measurement Protocol
 *
 * Usado para eventos que acontecem fora do site:
 * - Purchase via webhook (Hotmart, Kiwify, etc.)
 * - Mudança de estágio no CRM
 *
 * O client_id DEVE ser o mesmo do _ga cookie para
 * que o GA4 associe o evento ao mesmo usuário
 */
export async function sendToGA4({
  measurementId,
  apiSecretEncrypted,
  clientId,
  events,
  userId,
}: SendToGA4Params): Promise<{ success: boolean; error?: string }> {
  try {
    const apiSecret = decrypt(apiSecretEncrypted);

    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`;

    const body: Record<string, unknown> = {
      client_id: clientId,
      events: events.map((event) => ({
        name: event.name,
        params: {
          ...event.params,
          engagement_time_msec: '100', // obrigatório para o GA4 processar
        },
      })),
    };

    if (userId) {
      body.user_id = userId;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    // GA4 MP retorna 204 No Content em sucesso
    // e 2xx mesmo com payload inválido (precisa validar no DebugView)
    if (response.ok) {
      return { success: true };
    }

    return {
      success: false,
      error: `GA4 MP returned ${response.status}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Endpoint de validação do GA4 MP
 * Usar em desenvolvimento para validar payloads antes de enviar
 */
export async function validateGA4Event({
  measurementId,
  apiSecretEncrypted,
  clientId,
  events,
}: SendToGA4Params): Promise<{ valid: boolean; errors?: unknown }> {
  try {
    const apiSecret = decrypt(apiSecretEncrypted);

    const url = `https://www.google-analytics.com/debug/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        events: events.map((event) => ({
          name: event.name,
          params: {
            ...event.params,
            engagement_time_msec: '100',
          },
        })),
      }),
    });

    const result = await response.json();
    return {
      valid: !result.validationMessages?.length,
      errors: result.validationMessages,
    };
  } catch (error) {
    return {
      valid: false,
      errors: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
