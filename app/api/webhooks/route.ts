import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin-client';

export const dynamic = 'force-dynamic';

const DEFAULT_NOTIFY_EMAIL =
  process.env.DEFAULT_NOTIFY_EMAIL || 'diegopixcaixa01@gmail.com';
const PAID_EVENTS = new Set(['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED']);
const ALBUM_ACCESS_DAYS = 10;

type ParsedExternalRef = {
  type: 'vip' | 'tokens' | 'album';
  tokensAmount: number;
  userId: string | null;
  userEmail: string;
  albumId: string | null;
  title: string;
};

function parseExternalRef(rawRef: unknown): ParsedExternalRef {
  if (typeof rawRef === 'string' && rawRef.trim()) {
    try {
      const parsed = JSON.parse(rawRef);
      const rawType = String(parsed?.type || '').trim();
      const type: 'vip' | 'tokens' | 'album' =
        rawType === 'vip'
          ? 'vip'
          : rawType === 'album'
          ? 'album'
          : 'tokens';

      return {
        type,
        tokensAmount:
          type === 'tokens'
            ? Math.max(0, Math.floor(Number(parsed?.tokensAmount) || 0))
            : 0,
        userId: parsed?.userId ? String(parsed.userId).trim() : null,
        userEmail: String(parsed?.userEmail || DEFAULT_NOTIFY_EMAIL)
          .trim()
          .toLowerCase(),
        albumId: parsed?.albumId
          ? String(parsed.albumId).trim()
          : parsed?.postId
          ? String(parsed.postId).trim()
          : null,
        title: String(parsed?.title || 'Pagamento Asaas')
      };
    } catch {
      // Fallback para texto simples
    }
  }

  return {
    type: 'tokens',
    tokensAmount: 0,
    userId: null,
    userEmail: DEFAULT_NOTIFY_EMAIL,
    albumId: null,
    title: 'Pagamento Asaas'
  };
}

export async function POST(req: Request) {
  try {
    const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN?.trim();
    if (expectedToken) {
      const receivedToken =
        req.headers.get('asaas-access-token')?.trim() || '';
      if (receivedToken !== expectedToken) {
        return NextResponse.json(
          { error: 'Token do webhook inválido.' },
          { status: 401 }
        );
      }
    }

    const body = await req.json();
    const eventId = String(body?.id || '').trim();
    const eventType = String(body?.event || '').trim();
    const payment = body?.payment || {};
    const paymentId = payment?.id ? String(payment.id).trim() : null;

    if (!eventId || !eventType) {
      return NextResponse.json(
        { error: 'Payload de webhook incompleto.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Idempotência: verifica se o evento já foi processado
    const { data: existingEvent } = await supabase
      .from('processed_payments')
      .select('id, event_id')
      .eq('event_id', eventId)
      .maybeSingle();

    if (existingEvent) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        eventId
      });
    }

    const meta = parseExternalRef(payment?.externalReference);
    const amountPaid = Number(payment?.value ?? 0);

    // Registra o evento antes da ação de negócio
    const { error: insertEventErr } = await supabase
      .from('processed_payments')
      .insert([
        {
          event_id: eventId,
          payment_id: paymentId,
          event_type: eventType,
          purchase_type: meta.type,
          tokens_credited: PAID_EVENTS.has(eventType) ? meta.tokensAmount : 0,
          target_email: meta.userEmail,
          raw_payload: body
        }
      ]);

    if (insertEventErr) {
      if (String(insertEventErr.code || '') === '23505') {
        return NextResponse.json({ ok: true, duplicate: true, eventId });
      }
      return NextResponse.json(
        { error: `Erro ao registrar evento: ${insertEventErr.message}` },
        { status: 500 }
      );
    }

    let unlockedUntilIso: string | null = null;

    if (PAID_EVENTS.has(eventType)) {
      let profileRow: {
        id: string;
        email: string | null;
        role: string | null;
        tokens_balance: number | null;
      } | null = null;

      if (meta.userId) {
        const { data } = await supabase
          .from('profiles')
          .select('id, email, role, tokens_balance')
          .eq('id', meta.userId)
          .maybeSingle();
        profileRow = data;
      }

      if (
        !profileRow &&
        meta.userEmail &&
        meta.userEmail !== DEFAULT_NOTIFY_EMAIL
      ) {
        const { data } = await supabase
          .from('profiles')
          .select('id, email, role, tokens_balance')
          .ilike('email', meta.userEmail)
          .maybeSingle();
        profileRow = data;
      }

      if (meta.type === 'vip' && profileRow?.id) {
        let vipDays = 30;
        const { data: siteCfg } = await supabase
          .from('site_settings')
          .select('vip_duration_days')
          .eq('id', 1)
          .maybeSingle();

        if (siteCfg?.vip_duration_days) {
          vipDays = Math.max(1, Number(siteCfg.vip_duration_days));
        }

        const vipUntil = new Date(
          Date.now() + vipDays * 24 * 60 * 60 * 1000
        ).toISOString();

        await supabase
          .from('profiles')
          .update({
            role: 'vip',
            vip_until: vipUntil,
            updated_at: new Date().toISOString()
          })
          .eq('id', profileRow.id);
      } else if (
        meta.type === 'tokens' &&
        meta.tokensAmount > 0 &&
        profileRow?.id
      ) {
        const currentBalance = Math.max(
          0,
          Number(profileRow.tokens_balance ?? 0)
        );
        const nextBalance = currentBalance + meta.tokensAmount;

        await supabase
          .from('profiles')
          .update({
            tokens_balance: nextBalance,
            updated_at: new Date().toISOString()
          })
          .eq('id', profileRow.id);
      } else if (meta.type === 'album' && meta.albumId) {
        const now = new Date();
        unlockedUntilIso = new Date(
          now.getTime() + ALBUM_ACCESS_DAYS * 24 * 60 * 60 * 1000
        ).toISOString();

        const targetUserId = profileRow?.id || meta.userId || null;
        const targetEmail =
          profileRow?.email?.trim().toLowerCase() ||
          (meta.userEmail && meta.userEmail !== DEFAULT_NOTIFY_EMAIL
            ? meta.userEmail
            : null);

        if (targetUserId) {
          await supabase.from('album_unlocks').upsert(
            [
              {
                post_id: meta.albumId,
                user_id: targetUserId,
                user_email: targetEmail,
                payment_id: paymentId,
                event_id: eventId,
                amount_brl: Number.isFinite(amountPaid) ? amountPaid : 0,
                unlocked_at: now.toISOString(),
                unlocked_until: unlockedUntilIso,
                updated_at: now.toISOString()
              }
            ],
            { onConflict: 'post_id,user_id' }
          );
        } else if (targetEmail) {
          await supabase.from('album_unlocks').upsert(
            [
              {
                post_id: meta.albumId,
                user_id: null,
                user_email: targetEmail,
                payment_id: paymentId,
                event_id: eventId,
                amount_brl: Number.isFinite(amountPaid) ? amountPaid : 0,
                unlocked_at: now.toISOString(),
                unlocked_until: unlockedUntilIso,
                updated_at: now.toISOString()
              }
            ],
            { onConflict: 'post_id,user_email' }
          );
        }
      }
    }

    // Dispara notificação para o e-mail configurado
    const origin = new URL(req.url).origin;
    const notifyEventType =
      meta.type === 'vip'
        ? 'vip_purchase'
        : meta.type === 'album'
        ? 'album_purchase'
        : 'token_purchase';

    const subject =
      meta.type === 'vip'
        ? `Novo Pagamento VIP Confirmado R$ ${amountPaid
            .toFixed(2)
            .replace('.', ',')}`
        : meta.type === 'album'
        ? `Novo Álbum Comprado (10 dias) R$ ${amountPaid
            .toFixed(2)
            .replace('.', ',')}`
        : `Nova Recarga de Tokens Confirmada ${meta.tokensAmount} tokens`;

    const detailsLines = [
      `Evento Asaas: ${eventType} (${eventId})`,
      `Cobrança: ${paymentId || 'N/A'}`,
      `Valor: R$ ${amountPaid.toFixed(2).replace('.', ',')}`,
      `Cliente/E-mail: ${meta.userEmail}`
    ];

    if (meta.type === 'tokens') {
      detailsLines.push(`Tokens creditados: ${meta.tokensAmount}`);
    } else if (meta.type === 'album') {
      detailsLines.push(`Álbum ID: ${meta.albumId || 'N/A'}`);
      detailsLines.push(`Acesso liberado por: ${ALBUM_ACCESS_DAYS} dias`);
      if (unlockedUntilIso) {
        detailsLines.push(`Válido até: ${unlockedUntilIso}`);
      }
    } else {
      detailsLines.push('Plano: VIP');
    }

    fetch(`${origin}/api/notifications/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: notifyEventType,
        subject,
        details: detailsLines.join('\n')
      })
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      eventId,
      eventType,
      purchaseType: meta.type,
      unlockedUntil: unlockedUntilIso
    });
  } catch (err: any) {
    console.error('Erro no webhook Asaas:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao processar webhook.' },
      { status: 500 }
    );
  }
}