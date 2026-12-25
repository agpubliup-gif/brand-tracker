import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';
import { sendToMeta } from '@/lib/meta-capi';
import { sendToGA4 } from '@/lib/ga4-mp';
import { generateEventId } from '@/lib/hash';

/**
 * Webhook genérico para receber eventos de compra
 *
 * Aceita payloads de:
 * - Hotmart (via webhook postback)
 * - Kiwify (via webhook)
 * - Qualquer plataforma que envie JSON
 *
 * O vinculador único (user_id) precisa vir no payload
 * para fazer a conexão visitante → comprador
 *
 * URL: /api/webhook?client=SLUG&source=hotmart
 */

export async function POST(request: NextRequest) {
  const clientSlug = request.nextUrl.searchParams.get('client');
  const source = request.nextUrl.searchParams.get('source') || 'unknown';

  if (!clientSlug) {
    return NextResponse.json(
      { error: 'client parameter required' },
      { status: 400 }
    );
  }

  const supabase = createSupabaseAdmin();
  let payload: Record<string, unknown>;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON' },
      { status: 400 }
    );
  }

  // Log do webhook (antes de processar)
  const { data: client } = await supabase
    .from('clients')
    .select('*')
    .eq('slug', clientSlug)
    .eq('active', true)
    .single();

  await supabase.from('webhook_logs').insert({
    client_id: client?.id || null,
    source,
    payload,
  });

  if (!client) {
    return NextResponse.json(
      { error: 'Client not found' },
      { status: 404 }
    );
  }

  try {
    // Extrair dados do webhook com base na source
    const data = extractWebhookData(source, payload);

    if (!data) {
      await supabase
        .from('webhook_logs')
        .update({ error: 'Could not extract data from payload' })
        .eq('client_id', client.id)
        .order('created_at', { ascending: false })
        .limit(1);

      return NextResponse.json(
        { error: 'Unknown webhook format' },
        { status: 400 }
      );
    }

    const eventId = generateEventId();
    const eventTime = new Date();

    // Buscar visitor pelo user_id (vinculador)
    let visitor = null;
    if (data.userId) {
      const { data: v } = await supabase
        .from('visitors')
        .select('*')
        .eq('client_id', client.id)
        .eq('user_id', data.userId)
        .single();
      visitor = v;
    }

    // Buscar visitor pelo email se não achou pelo user_id
    if (!visitor && data.email) {
      const { data: v } = await supabase
        .from('visitors')
        .select('*')
        .eq('client_id', client.id)
        .eq('email_hash', data.email)
        .single();
      visitor = v;
    }

    // Inserir evento de Purchase
    await supabase.from('events').insert({
      client_id: client.id,
      visitor_id: visitor?.id || null,
      event_id: eventId,
      event_name: 'Purchase',
      event_time: eventTime.toISOString(),
      event_source: 'webhook',
      value: data.value,
      currency: data.currency || 'BRL',
      metadata: { source, raw: payload },
    });

    // Atualizar lead para Purchase (se existir)
    if (visitor) {
      await supabase
        .from('leads')
        .update({
          stage: 'purchase',
          stage_changed_at: eventTime.toISOString(),
          deal_value: data.value,
        })
        .eq('client_id', client.id)
        .eq('visitor_id', visitor.id);
    }

    // Enviar para Meta CAPI
    if (client.meta_pixel_id && client.meta_access_token_encrypted && visitor) {
      const userData: Record<string, unknown> = {};
      if (visitor.email_hash) userData.em = [visitor.email_hash];
      if (visitor.phone_hash) userData.ph = [visitor.phone_hash];
      if (visitor.fbp) userData.fbp = visitor.fbp;
      if (visitor.fbc) userData.fbc = visitor.fbc;
      if (visitor.ip_address) userData.client_ip_address = visitor.ip_address;
      if (visitor.user_agent) userData.client_user_agent = visitor.user_agent;
      userData.external_id = [visitor.user_id];

      await sendToMeta({
        pixelId: client.meta_pixel_id,
        datasetId: client.meta_dataset_id || '',
        accessTokenEncrypted: client.meta_access_token_encrypted,
        events: [
          {
            event_name: 'Purchase',
            event_time: Math.floor(eventTime.getTime() / 1000),
            event_id: eventId,
            action_source: 'website',
            user_data: userData as never,
            custom_data: {
              value: data.value,
              currency: data.currency || 'BRL',
            },
          },
        ],
      });
    }

    // Enviar para GA4 MP
    if (
      client.ga4_measurement_id &&
      client.ga4_api_secret_encrypted &&
      visitor?.ga_client_id
    ) {
      await sendToGA4({
        measurementId: client.ga4_measurement_id,
        apiSecretEncrypted: client.ga4_api_secret_encrypted,
        clientId: visitor.ga_client_id,
        events: [
          {
            name: 'purchase',
            params: {
              event_id: eventId,
              value: data.value,
              currency: data.currency || 'BRL',
              transaction_id: data.transactionId || eventId,
            },
          },
        ],
        userId: visitor.user_id,
      });
    }

    // Marcar webhook como processado
    await supabase
      .from('webhook_logs')
      .update({ processed: true })
      .eq('client_id', client.id)
      .order('created_at', { ascending: false })
      .limit(1);

    return NextResponse.json({ success: true, event_id: eventId });
  } catch (error) {
    console.error('Webhook processing error:', error);

    await supabase
      .from('webhook_logs')
      .update({
        error: error instanceof Error ? error.message : 'Unknown error',
      })
      .eq('client_id', client.id)
      .order('created_at', { ascending: false })
      .limit(1);

    return NextResponse.json(
      { error: 'Processing error' },
      { status: 500 }
    );
  }
}

interface WebhookData {
  email?: string;
  userId?: string;
  value: number;
  currency?: string;
  transactionId?: string;
}

/**
 * Extrai dados padronizados de diferentes plataformas
 * Adicionar novos parsers conforme necessário
 */
function extractWebhookData(
  source: string,
  payload: Record<string, unknown>
): WebhookData | null {
  switch (source.toLowerCase()) {
    case 'hotmart': {
      const data = payload.data as Record<string, unknown> | undefined;
      const buyer = data?.buyer as Record<string, string> | undefined;
      const purchase = data?.purchase as Record<string, unknown> | undefined;
      const price = purchase?.price as Record<string, unknown> | undefined;
      const tracking = data?.tracking as Record<string, string> | undefined;

      return {
        email: buyer?.email,
        userId: tracking?.src || tracking?.sck, // UTM source ou src
        value: (price?.value as number) || 0,
        currency: (price?.currency_code as string) || 'BRL',
        transactionId: purchase?.transaction as string,
      };
    }

    case 'kiwify': {
      const customer = payload.Customer as Record<string, string> | undefined;
      const order = payload.order as Record<string, unknown> | undefined;

      return {
        email: customer?.email,
        userId: (payload.tracking_parameters as Record<string, string>)?.user_id,
        value: ((order?.amount as number) || 0) / 100, // Kiwify envia em centavos
        currency: 'BRL',
        transactionId: order?.order_id as string,
      };
    }

    case 'generic':
    default: {
      // Payload genérico — tenta encontrar campos comuns
      return {
        email: payload.email as string,
        userId: payload.user_id as string,
        value: (payload.value as number) || 0,
        currency: (payload.currency as string) || 'BRL',
        transactionId: payload.transaction_id as string,
      };
    }
  }
}
