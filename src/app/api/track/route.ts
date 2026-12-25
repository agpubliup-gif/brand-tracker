import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';
import {
  hashEmail,
  hashPhone,
  hashName,
  hashCity,
  hashState,
  hashCountry,
  hashZip,
  generateEventId,
  generateUserId,
} from '@/lib/hash';
import { encrypt } from '@/lib/encrypt';
import { sendToMeta } from '@/lib/meta-capi';
import { sendToGA4 } from '@/lib/ga4-mp';
import type { TrackPayload } from '@/types/database';

// Rate limiting simples (em produção usar Edge Middleware ou Redis)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const limit = rateLimitMap.get(ip);

  if (!limit || now > limit.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 }); // 1 minuto
    return true;
  }

  if (limit.count >= 100) {
    // 100 requests/minuto
    return false;
  }

  limit.count++;
  return true;
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown';

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429 }
      );
    }

    // Validar token de API (simples, via header)
    const apiToken = request.headers.get('x-api-token');
    const expectedToken = process.env.TRACK_API_TOKEN;
    if (expectedToken && apiToken !== expectedToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload: TrackPayload = await request.json();

    // Validações básicas
    if (!payload.client_slug || !payload.event_name) {
      return NextResponse.json(
        { error: 'client_slug and event_name are required' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin();

    // 1. Buscar cliente pelo slug
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('*')
      .eq('slug', payload.client_slug)
      .eq('active', true)
      .single();

    if (clientError || !client) {
      return NextResponse.json(
        { error: 'Client not found or inactive' },
        { status: 404 }
      );
    }

    // 2. Gerar ou buscar vinculador único (user_id)
    const userId = payload.user_id || generateUserId();
    const eventId = generateEventId();

    // 3. Hashear dados pessoais para CAPI
    const emailHash = payload.email ? hashEmail(payload.email) : null;
    const phoneHash = payload.phone ? hashPhone(payload.phone) : null;
    const firstNameHash = payload.first_name
      ? hashName(payload.first_name)
      : null;
    const lastNameHash = payload.last_name
      ? hashName(payload.last_name)
      : null;
    const cityHash = payload.city ? hashCity(payload.city) : null;
    const stateHash = payload.state ? hashState(payload.state) : null;
    const countryHash = payload.country
      ? hashCountry(payload.country)
      : null;
    const zipHash = payload.zip ? hashZip(payload.zip) : null;

    // 4. Upsert visitor (vinculador único)
    const { data: visitor } = await supabase
      .from('visitors')
      .upsert(
        {
          client_id: client.id,
          user_id: userId,
          fbp: payload.fbp || null,
          fbc: payload.fbc || null,
          ga_client_id: payload.ga_client_id || null,
          gclid: payload.gclid || null,
          ttclid: payload.ttclid || null,
          utm_source: payload.utm_source || null,
          utm_medium: payload.utm_medium || null,
          utm_campaign: payload.utm_campaign || null,
          utm_content: payload.utm_content || null,
          utm_term: payload.utm_term || null,
          referrer: payload.referrer || null,
          ip_address: ip,
          user_agent: request.headers.get('user-agent') || null,
          email_hash: emailHash,
          phone_hash: phoneHash,
          first_name_hash: firstNameHash,
          last_name_hash: lastNameHash,
          city_hash: cityHash,
          state_hash: stateHash,
          country_hash: countryHash,
          zip_hash: zipHash,
          email_encrypted: payload.email
            ? encrypt(payload.email)
            : null,
          phone_encrypted: payload.phone
            ? encrypt(payload.phone)
            : null,
          first_name: payload.first_name || null,
          last_name: payload.last_name || null,
        },
        { onConflict: 'client_id,user_id' }
      )
      .select()
      .single();

    // 5. Inserir evento
    const eventTime = new Date();
    const { data: event } = await supabase
      .from('events')
      .insert({
        client_id: client.id,
        visitor_id: visitor?.id || null,
        event_id: eventId,
        event_name: payload.event_name,
        event_time: eventTime.toISOString(),
        event_source: 'website',
        value: payload.value || null,
        currency: payload.currency || 'BRL',
        utm_source: payload.utm_source || null,
        utm_medium: payload.utm_medium || null,
        utm_campaign: payload.utm_campaign || null,
        utm_content: payload.utm_content || null,
        utm_term: payload.utm_term || null,
        page_url: payload.page_url || null,
        page_title: payload.page_title || null,
        metadata: payload.metadata || {},
      })
      .select()
      .single();

    // 6. Enviar para Meta CAPI (se configurado)
    let metaResult = null;
    if (client.meta_pixel_id && client.meta_access_token_encrypted) {
      const userData: Record<string, unknown> = {
        external_id: [userId],
      };

      // Dados hasheados
      if (emailHash) userData.em = [emailHash];
      if (phoneHash) userData.ph = [phoneHash];
      if (firstNameHash) userData.fn = [firstNameHash];
      if (lastNameHash) userData.ln = [lastNameHash];
      if (cityHash) userData.ct = [cityHash];
      if (stateHash) userData.st = [stateHash];
      if (countryHash) userData.country = [countryHash];
      if (zipHash) userData.zp = [zipHash];

      // NÃO hasheados
      if (payload.fbp) userData.fbp = payload.fbp;
      if (payload.fbc) userData.fbc = payload.fbc;
      userData.client_ip_address = ip;
      userData.client_user_agent =
        request.headers.get('user-agent') || '';

      metaResult = await sendToMeta({
        pixelId: client.meta_pixel_id,
        datasetId: client.meta_dataset_id || '',
        accessTokenEncrypted: client.meta_access_token_encrypted,
        events: [
          {
            event_name: payload.event_name,
            event_time: Math.floor(eventTime.getTime() / 1000),
            event_id: eventId,
            event_source_url: payload.page_url || undefined,
            action_source: 'website',
            user_data: userData as never,
            custom_data: payload.value
              ? {
                  value: payload.value,
                  currency: payload.currency || 'BRL',
                }
              : undefined,
          },
        ],
      });

      // Atualizar status de envio
      if (event) {
        await supabase
          .from('events')
          .update({
            meta_sent: metaResult.success,
            meta_sent_at: new Date().toISOString(),
            meta_response: metaResult.response as Record<string, unknown> || null,
          })
          .eq('id', event.id);
      }
    }

    // 7. Enviar para GA4 (se configurado)
    let ga4Result = null;
    if (
      client.ga4_measurement_id &&
      client.ga4_api_secret_encrypted &&
      payload.ga_client_id
    ) {
      ga4Result = await sendToGA4({
        measurementId: client.ga4_measurement_id,
        apiSecretEncrypted: client.ga4_api_secret_encrypted,
        clientId: payload.ga_client_id,
        events: [
          {
            name: payload.event_name.toLowerCase(),
            params: {
              event_id: eventId,
              ...(payload.value && { value: payload.value }),
              ...(payload.currency && {
                currency: payload.currency,
              }),
              ...(payload.page_url && {
                page_location: payload.page_url,
              }),
            },
          },
        ],
        userId,
      });

      // Atualizar status de envio
      if (event) {
        await supabase
          .from('events')
          .update({
            ga4_sent: ga4Result.success,
            ga4_sent_at: new Date().toISOString(),
          })
          .eq('id', event.id);
      }
    }

    // 8. Atualizar agregados de UTM
    if (payload.utm_source) {
      const today = new Date().toISOString().split('T')[0];
      const eventColumn = getEventColumn(payload.event_name);

      if (eventColumn) {
        // Usar upsert + increment
        await supabase.rpc('increment_utm_aggregate', {
          p_client_id: client.id,
          p_date: today,
          p_utm_source: payload.utm_source || null,
          p_utm_medium: payload.utm_medium || null,
          p_utm_campaign: payload.utm_campaign || null,
          p_utm_content: payload.utm_content || null,
          p_column: eventColumn,
          p_value: payload.value || 0,
        });
      }
    }

    return NextResponse.json({
      success: true,
      event_id: eventId,
      user_id: userId,
      meta: metaResult
        ? { sent: metaResult.success }
        : { sent: false, reason: 'not configured' },
      ga4: ga4Result
        ? { sent: ga4Result.success }
        : { sent: false, reason: 'not configured' },
    });
  } catch (error) {
    console.error('Track API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Mapeia event_name para coluna na tabela utm_aggregates
function getEventColumn(
  eventName: string
): string | null {
  const map: Record<string, string> = {
    PageView: 'page_views',
    Contact: 'contacts',
    Lead: 'leads',
    InitiateCheckout: 'checkouts',
    Purchase: 'purchases',
  };
  return map[eventName] || null;
}

// CORS headers para permitir chamadas de qualquer domínio (script do cliente)
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-api-token',
    },
  });
}
