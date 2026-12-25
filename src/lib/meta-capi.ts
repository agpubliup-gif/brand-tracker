import { decrypt } from './encrypt';

interface MetaEventData {
  event_name: string;
  event_time: number; // unix timestamp
  event_id: string; // para deduplicação
  event_source_url?: string;
  action_source: 'website' | 'app' | 'other';
  user_data: {
    em?: string[]; // email hashed
    ph?: string[]; // phone hashed
    fn?: string[]; // first name hashed
    ln?: string[]; // last name hashed
    ct?: string[]; // city hashed
    st?: string[]; // state hashed
    country?: string[]; // country hashed
    zp?: string[]; // zip hashed
    fbp?: string; // NÃO hashed
    fbc?: string; // NÃO hashed
    client_ip_address?: string; // NÃO hashed
    client_user_agent?: string; // NÃO hashed
    external_id?: string[]; // user_id (vinculador)
  };
  custom_data?: {
    value?: number;
    currency?: string;
    content_name?: string;
    [key: string]: unknown;
  };
}

interface SendToMetaParams {
  pixelId: string;
  datasetId: string;
  accessTokenEncrypted: string;
  events: MetaEventData[];
  testEventCode?: string; // para testes no painel de Eventos de Teste
}

/**
 * Envia eventos para Meta Conversions API (CAPI)
 * Sempre usa a versão mais recente da Graph API
 */
export async function sendToMeta({
  pixelId,
  datasetId,
  accessTokenEncrypted,
  events,
  testEventCode,
}: SendToMetaParams): Promise<{ success: boolean; response?: unknown; error?: string }> {
  try {
    const accessToken = decrypt(accessTokenEncrypted);
    const id = datasetId || pixelId; // dataset_id preferido, fallback para pixel_id

    // Versão mais recente da Graph API
    const API_VERSION = 'v21.0';
    const url = `https://graph.facebook.com/${API_VERSION}/${id}/events`;

    const body: Record<string, unknown> = {
      data: events,
      access_token: accessToken,
    };

    if (testEventCode) {
      body.test_event_code = testEventCode;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: JSON.stringify(result),
        response: result,
      };
    }

    return { success: true, response: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
