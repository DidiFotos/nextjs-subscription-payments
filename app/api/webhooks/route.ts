import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const CONFIRMED_EVENTS = new Set([
  'PAYMENT_RECEIVED',
  'PAYMENT_CONFIRMED',
  'PAYMENT_CREDIT_CARD_CAPTURE_SUCCEEDED',
]);

function parseRef(raw?: string | null) {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
  try {
    const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;
    if (expectedToken) {
      const receivedToken = req.headers.get('asaas-access-token');
      if (receivedToken !== expectedToken) {
        return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
      }
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Supabase não configurado' }, { status: 500 });
    }

    const payload = await req.json().catch(() => null);
    const event = String(payload?.event || '');
    const payment = payload?.payment;

    if (!payment?.id || !CONFIRMED_EVENTS.has(event)) {
      return NextResponse.json({ received: true, ignored: event || 'no-event' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // Idempotência: evita processar o mesmo pagamento duas vezes
    const { data: existingPayment } = await admin
      .from('processed_payments')
      .select('id')
      .eq('payment_id', payment.id)
      .maybeSingle();

    if (existingPayment) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const ref = parseRef(payment.externalReference);
    const type: 'vip' | 'tokens' | 'album' =
      ref.type === 'tokens' ? 'tokens' : ref.type === 'album' ? 'album' : 'vip';

    const userId: string | null = ref.userId || null;
    const email: string | null = ref.email ? String(ref.email).toLowerCase() : null;
    const albumId: string | null = ref.albumId || null;
    const tokensAmount = Number(ref.tokensAmount || 0);
    const accessDays = Number(ref.accessDays || (type === 'album' ? 10 : 30));
    const amountCents = Math.round(Number(payment.value || 0) * 100);

    // 1. Compra de Álbum (10 dias de acesso)
    if (type === 'album' && albumId) {
      const expiresAt = new Date(
        Date.now() + accessDays * 24 * 60 * 60 * 1000
      ).toISOString();

      let existingUnlock: { id: string } | null = null;
      if (userId) {
        const { data } = await admin
          .from('album_unlocks')
          .select('id')
          .eq('post_id', albumId)
          .eq('user_id', userId)
          .maybeSingle();
        existingUnlock = data;
      } else if (email) {
        const { data } = await admin
          .from('album_unlocks')
          .select('id')
          .eq('post_id', albumId)
          .eq('user_email', email)
          .maybeSingle();
        existingUnlock = data;
      }

      if (existingUnlock) {
        await admin
          .from('album_unlocks')
          .update({
            expires_at: expiresAt,
            payment_id: payment.id,
            amount_cents: amountCents,
          })
          .eq('id', existingUnlock.id);
      } else {
        await admin.from('album_unlocks').insert({
          post_id: albumId,
          user_id: userId,
          user_email: email,
          expires_at: expiresAt,
          payment_id: payment.id,
          amount_cents: amountCents,
        });
      }
    }

    // 2. Compra de Tokens
    if (type === 'tokens' && tokensAmount > 0 && (userId || email)) {
      const query = admin.from('profiles').select('id, tokens_balance');
      const { data: profile } = userId
        ? await query.eq('id', userId).maybeSingle()
        : await query.eq('email', email!).maybeSingle();

      if (profile) {
        const nextBalance = Number(profile.tokens_balance || 0) + tokensAmount;
        await admin
          .from('profiles')
          .update({ tokens_balance: nextBalance })
          .eq('id', profile.id);
      }
    }

    // 3. Assinatura VIP
    if (type === 'vip' && (userId || email)) {
      const vipUntil = new Date(
        Date.now() + accessDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const query = admin.from('profiles').select('id');
      const { data: profile } = userId
        ? await query.eq('id', userId).maybeSingle()
        : await query.eq('email', email!).maybeSingle();

      if (profile) {
        await admin
          .from('profiles')
          .update({ is_vip: true, vip_until: vipUntil })
          .eq('id', profile.id);
      }
    }

    // Registra pagamento como processado
    await admin.from('processed_payments').insert({
      payment_id: payment.id,
      event_type: event,
      payload,
    });

    return NextResponse.json({ received: true, processed: true, type });
  } catch (err: any) {
    console.error('[webhooks/asaas] erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao processar webhook' },
      { status: 500 }
    );
  }
}