import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin-client';

export const dynamic = 'force-dynamic';

const DEFAULT_NOTIFY_EMAIL =
  process.env.DEFAULT_NOTIFY_EMAIL || 'diegopixcaixa01@gmail.com';
const PAID_EVENTS = new Set(['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED']);

function parseExternalRef(rawRef: unknown): {
  type: 'vip' | 'tokens';
  tokensAmount: number;
  userId: string | null;
  userEmail: string;
  title: string;
} {
  if (typeof rawRef === 'string' && rawRef.trim()) {
    const trimmed = rawRef.trim();

    // Novo formato compacto: "t|30|uuid" ou "v|0|uuid"
    if (trimmed.includes('|')) {
      const [typeCode, tokensStr, userIdPart] = trimmed.split('|');
      const isVip = typeCode === 'v' || typeCode === 'vip';
      return {
        type: isVip ? 'vip' : 'tokens',
        tokensAmount: Math.max(0, Math.floor(Number(tokensStr) || 0)),
        userId: userIdPart ? String(userIdPart).trim() || null : null,
        userEmail: DEFAULT_NOTIFY_EMAIL,
        title: isVip ? 'Assinatura VIP' : 'Recarga de Tokens'
      };
    }

    // Compatibilidade com formato JSON antigo
    try {
      const parsed = JSON.parse(trimmed);
      return {
        type: parsed?.type === 'vip' ? 'vip' : 'tokens',
        tokensAmount: Math.max(0, Math.floor(Number(parsed?.tokensAmount) || 0)),
        userId: parsed?.userId ? String(parsed.userId) : null,
        userEmail: String(parsed?.userEmail || DEFAULT_NOTIFY_EMAIL),
        title: String(parsed?.title || 'Pagamento Asaas')
      };
    } catch {
      // Texto simples
    }
  }
  return {
    type: 'tokens',
    tokensAmount: 0,
    userId: null,
    userEmail: DEFAULT_NOTIFY_EMAIL,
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
    const paymentId = payment?.id ? String(payment.id) : null;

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
          .eq('email', meta.userEmail)
          .maybeSingle();
        profileRow = data;
      }

      if (profileRow?.id) {
        if (meta.type === 'vip') {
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
        } else if (meta.type === 'tokens' && meta.tokensAmount > 0) {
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
        }
      }

      // Dispara notificação para o e-mail configurado
      const origin = new URL(req.url).origin;
      const notifyCustomer = profileRow?.email || meta.userEmail;
      fetch(`${origin}/api/notifications/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: meta.type === 'vip' ? 'vip_purchase' : 'token_purchase',
          subject:
            meta.type === 'vip'
              ? `Novo Pagamento VIP Confirmado — R$ ${amountPaid
                  .toFixed(2)
                  .replace('.', ',')}`
              : `Nova Recarga de Tokens Confirmada — ${meta.tokensAmount} tokens`,
          details: [
            `Evento Asaas: ${eventType} (${eventId})`,
            `Cobrança: ${paymentId || 'N/A'}`,
            `Valor: R$ ${amountPaid.toFixed(2).replace('.', ',')}`,
            `Cliente/E-mail: ${notifyCustomer}`,
            meta.type === 'tokens'
              ? `Tokens creditados: ${meta.tokensAmount}`
              : 'Plano: VIP'
          ].join('\n')
        })
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      eventId,
      eventType
    });
  } catch (err: any) {
    console.error('Erro no webhook Asaas:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao processar webhook.' },
      { status: 500 }
    );
  }
}