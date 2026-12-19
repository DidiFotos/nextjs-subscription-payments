import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const paymentId = req.nextUrl.searchParams.get('paymentId');
  const asaasKey = process.env.ASAAS_API_KEY;

  if (!paymentId || !asaasKey) {
    return NextResponse.json({ paid: false, status: 'UNKNOWN' });
  }

  const env = (process.env.ASAAS_ENV || '').toLowerCase();
  const baseUrl =
    env === 'sandbox' || env === 'homologacao' || env === 'homolog'
      ? 'https://sandbox.asaas.com/api/v3'
      : 'https://api.asaas.com/v3';

  const res = await fetch(`${baseUrl}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { access_token: asaasKey },
    cache: 'no-store',
  });

  if (!res.ok) {
    return NextResponse.json({ paid: false, status: 'PENDING' });
  }

  const payment = await res.json();
  const status = String(payment?.status || 'PENDING');
  const paid = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].includes(status);

  // Garante liberação mesmo se o webhook atrasar na Vercel
  if (paid && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false } }
      );
      const { data: processed } = await admin
        .from('processed_payments')
        .select('id')
        .eq('payment_id', paymentId)
        .maybeSingle();

      if (!processed && payment.externalReference) {
        const origin = req.nextUrl.origin;
        await fetch(`${origin}/api/webhooks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.ASAAS_WEBHOOK_TOKEN
              ? { 'asaas-access-token': process.env.ASAAS_WEBHOOK_TOKEN }
              : {}),
          },
          body: JSON.stringify({ event: 'PAYMENT_CONFIRMED', payment }),
        });
      }
    } catch {
      // ignora erro secundário de fallback
    }
  }

  return NextResponse.json({ paid, status });
}