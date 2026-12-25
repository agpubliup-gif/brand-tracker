import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';

// Registra consentimento LGPD do visitante
export async function POST(request: NextRequest) {
  try {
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

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
