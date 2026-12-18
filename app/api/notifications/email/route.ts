import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin-client';

export const dynamic = 'force-dynamic';

const DEFAULT_NOTIFY_EMAIL =
  process.env.DEFAULT_NOTIFY_EMAIL || 'diegopixcaixa01@gmail.com';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const eventType = String(body?.eventType || 'test_notification');
    const subject = String(body?.subject || 'Aviso do Painel VIP — Didifotos');
    const details = String(
      body?.details || 'Notificação disparada pelo sistema.'
    );

    const supabase = createAdminClient();
    let recipientEmail = DEFAULT_NOTIFY_EMAIL;
    let senderName = 'Didifotos VIP';

    try {
      const { data: settings } = await supabase
        .from('notification_settings')
        .select('notify_email, sender_name')
        .eq('id', 1)
        .maybeSingle();

      if (settings?.notify_email) {
        recipientEmail = String(settings.notify_email);
      }
      if (settings?.sender_name) {
        senderName = String(settings.sender_name);
      }
    } catch {
      // Usa padrão
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromAddress = process.env.NOTIFY_FROM_EMAIL || 'onboarding@resend.dev';

    let deliveryStatus = 'logged_only';

    if (resendApiKey) {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${senderName} <${fromAddress}>`,
          to: [recipientEmail],
          subject,
          text: `Evento: ${eventType}\n\n${details}`
        })
      });

      deliveryStatus = resendRes.ok ? 'sent_resend' : 'resend_error';
    }

    try {
      await supabase.from('payment_notifications').insert([
        {
          event_type: eventType,
          recipient_email: recipientEmail,
          subject,
          details,
          delivery_status: deliveryStatus
        }
      ]);
    } catch {
      // Ignora caso tabela ainda não exista
    }

    return NextResponse.json({
      ok: true,
      recipientEmail,
      deliveryStatus
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Erro ao processar notificação.' },
      { status: 500 }
    );
  }
}