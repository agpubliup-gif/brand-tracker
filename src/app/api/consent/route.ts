import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';

// CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

// Rate limit simples
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Registra consentimento LGPD do visitante
export async function POST(request: NextRequest) {
  try {
    // Rate limit: 30 req/min por IP
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const now = Date.now();
    const limit = rateLimitMap.get(ip);
    if (!limit || now > limit.resetAt) {
      rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 });
    } else if (limit.count >= 30) {
      return NextResponse.json({ error: 'Rate limit' }, { status: 429 });
    } else {
      limit.count++;
    }

    const body = await request.json();
    const { client_slug, user_id, consent_given } = body;

    if (!client_slug || !user_id) {
      return NextResponse.json(
        { error: 'client_slug e user_id são obrigatórios' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin();

    // Busca o cliente pelo slug
    const { data: client } = await supabase
      .from('clients')
      .select('id')
      .eq('slug', client_slug)
      .eq('active', true)
      .single();

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    // Atualiza consent no visitor
    await supabase
      .from('visitors')
      .update({
        consent_given: consent_given ?? true,
        consent_date: new Date().toISOString(),
      })
      .eq('client_id', client.id)
      .eq('user_id', user_id);

    return NextResponse.json({ ok: true }, {
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  } catch {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
