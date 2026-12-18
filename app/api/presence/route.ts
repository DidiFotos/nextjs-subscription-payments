import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin-client';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sessionId = String(body?.sessionId || '').trim();
    if (!sessionId) {
      return NextResponse.json(
        { error: 'sessionId obrigatório' },
        { status: 400 }
      );
    }

    const cityHeader = req.headers.get('x-vercel-ip-city');
    const countryHeader = req.headers.get('x-vercel-ip-country') || 'BR';
    const regionHeader = req.headers.get('x-vercel-ip-country-region') || '';
    const latHeader = req.headers.get('x-vercel-ip-latitude');
    const lonHeader = req.headers.get('x-vercel-ip-longitude');

    const city = cityHeader
      ? decodeURIComponent(cityHeader)
      : 'Localização não informada';
    const lat = latHeader ? Number(latHeader) : null;
    const lon = lonHeader ? Number(lonHeader) : null;

    const supabase = createAdminClient();
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from('live_sessions')
      .select('session_id, started_at')
      .eq('session_id', sessionId)
      .maybeSingle();

    const payload: Record<string, any> = {
      session_id: sessionId,
      user_id: body?.userId ? String(body.userId) : null,
      visitor_label: String(body?.visitorLabel || 'Visitante'),
      role: body?.role === 'vip' ? 'vip' : 'free',
      page_path: String(body?.pagePath || '/'),
      city,
      region: regionHeader,
      country: countryHeader,
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lon) ? lon : null,
      last_seen_at: nowIso
    };

    if (!existing?.started_at) {
      payload.started_at = body?.startedAt || nowIso;
    }

    const { error } = await supabase
      .from('live_sessions')
      .upsert(payload, { onConflict: 'session_id' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao atualizar presença' },
      { status: 500 }
    );
  }
}