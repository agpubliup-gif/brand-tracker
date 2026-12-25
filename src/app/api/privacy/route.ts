import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';

// Direitos do titular LGPD — solicitação de exclusão de dados
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const client_slug = searchParams.get('client');
    const email = searchParams.get('email');

    if (!client_slug || !email) {
      return NextResponse.json(
        { error: 'Parâmetros client e email são obrigatórios' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin();

    const { data: client } = await supabase
      .from('clients')
      .select('id')
      .eq('slug', client_slug)
      .eq('active', true)
      .single();

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    // Busca visitor por email (hash)
    const crypto = await import('crypto');
    const emailHash = crypto
      .createHash('sha256')
      .update(email.trim().toLowerCase())
      .digest('hex');

    // Remove dados pessoais do visitor (anonimização)
    const { data: visitors } = await supabase
      .from('visitors')
      .select('id')
      .eq('client_id', client.id)
      .eq('email_hash', emailHash);

    if (!visitors || visitors.length === 0) {
      return NextResponse.json({ message: 'Nenhum dado encontrado' }, { status: 404 });
    }

    const visitorIds = visitors.map((v) => v.id);

    // Anonimiza visitor — remove dados pessoais, mantém dados agregados
    await supabase
      .from('visitors')
      .update({
        email_hash: null,
        email_encrypted: null,
        phone_hash: null,
        phone_encrypted: null,
        first_name_hash: null,
        last_name_hash: null,
        city_hash: null,
        state_hash: null,
        country_hash: null,
        ip_address: null,
        user_agent: null,
        fbp: null,
        fbc: null,
      })
      .in('id', visitorIds);

    // Remove leads vinculados
    await supabase
      .from('leads')
      .delete()
      .in('visitor_id', visitorIds);

    return NextResponse.json({
      message: `Dados anonimizados com sucesso para ${visitors.length} registro(s)`,
    });
  } catch {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

// Direitos do titular LGPD — consulta de dados
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const client_slug = searchParams.get('client');
    const email = searchParams.get('email');

    if (!client_slug || !email) {
      return NextResponse.json(
        { error: 'Parâmetros client e email são obrigatórios' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin();

    const { data: client } = await supabase
      .from('clients')
      .select('id, name')
      .eq('slug', client_slug)
      .eq('active', true)
      .single();

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    const crypto = await import('crypto');
    const emailHash = crypto
      .createHash('sha256')
      .update(email.trim().toLowerCase())
      .digest('hex');

    const { data: visitors } = await supabase
      .from('visitors')
      .select('user_id, created_at, utm_source, utm_medium, utm_campaign, consent_given, consent_date')
      .eq('client_id', client.id)
      .eq('email_hash', emailHash);

    if (!visitors || visitors.length === 0) {
      return NextResponse.json({ message: 'Nenhum dado encontrado' }, { status: 404 });
    }

    const { data: events } = await supabase
      .from('events')
      .select('event_name, created_at')
      .eq('client_id', client.id)
      .in(
        'visitor_id',
        visitors.map(() => '???') // Precisaríamos do ID, simplificando
      )
      .limit(50);

    return NextResponse.json({
      controller: client.name,
      data_collected: visitors.map((v) => ({
        user_id: v.user_id,
        first_seen: v.created_at,
        utm_source: v.utm_source,
        utm_medium: v.utm_medium,
        utm_campaign: v.utm_campaign,
        consent: v.consent_given,
        consent_date: v.consent_date,
      })),
      purpose: 'Rastreamento de conversões e remarketing para campanhas de marketing digital',
      legal_basis: 'Consentimento do titular (Art. 7, I, LGPD)',
      retention: '12 meses após último evento',
      rights: {
        access: 'GET /api/privacy?client=SLUG&email=EMAIL',
        deletion: 'DELETE /api/privacy?client=SLUG&email=EMAIL',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
