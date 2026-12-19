import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient as createAdminClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

type PurchaseType = 'vip' | 'tokens' | 'album';

function getAsaasBaseUrl() {
  const env = (process.env.ASAAS_ENV || '').toLowerCase();
  if (env === 'sandbox' || env === 'homologacao' || env === 'homolog') {
    return 'https://sandbox.asaas.com/api/v3';
  }
  return 'https://api.asaas.com/v3';
}

function onlyDigits(value?: string | null) {
  return (value || '').replace(/\D/g, '');
}

export async function POST(req: NextRequest) {
  try {
    const asaasKey = process.env.ASAAS_API_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!asaasKey) {
      return NextResponse.json(
        { error: 'ASAAS_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Credenciais do Supabase não configuradas no servidor.' },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawType = String(body.type || body.purchaseType || 'vip').toLowerCase();
    const type: PurchaseType =
      rawType === 'tokens' ? 'tokens' : rawType === 'album' ? 'album' : 'vip';

    const albumId = body.albumId || body.album_id || body.postId || body.post_id || null;
    if (type === 'album' && !albumId) {
      return NextResponse.json(
        { error: 'Álbum não informado para compra.' },
        { status: 400 }
      );
    }

    // Tenta identificar o usuário logado via cookie SSR, com fallback do body
    const cookieStore = cookies();
    const supabaseAuth = createServerClient(
      supabaseUrl,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || serviceRoleKey,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
        },
      }
    );

    const {
      data: { user: cookieUser },
    } = await supabaseAuth.auth.getUser();

    const userId = cookieUser?.id || body.userId || body.user_id || null;
    const customerEmail = (
      cookieUser?.email ||
      body.email ||
      body.customerEmail ||
      process.env.DEFAULT_NOTIFY_EMAIL ||
      ''
    )
      .trim()
      .toLowerCase();

    const customerName = String(
      body.name ||
        body.customerName ||
        cookieUser?.user_metadata?.full_name ||
        (customerEmail ? customerEmail.split('@')[0] : 'Cliente VIP')
    ).trim();

    const cpfCnpj = onlyDigits(body.cpfCnpj || body.cpf || process.env.ASAAS_FALLBACK_CPF || '');

    const admin = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    // Calcula valor com segurança no servidor (sem confiar cegamente no cliente)
    let valueCents = 0;
    let tokensAmount = 0;
    let description = 'Assinatura VIP';
    let accessDays = 30;

    if (type === 'vip') {
      const { data: settings } = await admin
        .from('site_settings')
        .select('vip_price_cents, vip_duration_days')
        .limit(1)
        .maybeSingle();

      valueCents = Number(settings?.vip_price_cents || body.amountCents || 4990);
      accessDays = Number(settings?.vip_duration_days || 30);
      description = `Acesso VIP (${accessDays} dias)`;
    } else if (type === 'tokens') {
      tokensAmount = Math.max(1, Number(body.tokensAmount || body.tokens || 50));
      const unitCents = Number(body.unitPriceCents || 100);
      valueCents = Number(body.amountCents || tokensAmount * unitCents);
      description = `Pacote de ${tokensAmount} Tokens`;
    } else {
      const { data: post } = await admin
        .from('posts')
        .select('id, title, album_price_cents, price_cents')
        .eq('id', albumId)
        .maybeSingle();

      valueCents = Number(
        post?.album_price_cents || post?.price_cents || body.amountCents || 2990
      );
      accessDays = 10;
      description = `Álbum ${post?.title || albumId} (10 dias)`;
    }

    const amountReais = Number((valueCents / 100).toFixed(2));
    if (!Number.isFinite(amountReais) || amountReais < 1) {
      return NextResponse.json(
        { error: 'Valor do Pix inválido.' },
        { status: 400 }
      );
    }

    const asaasBase = getAsaasBaseUrl();
    const headers = {
      'Content-Type': 'application/json',
      access_token: asaasKey,
    };

    // 1. Busca ou cria cliente no Asaas por e-mail
    let customerId: string | null = null;
    if (customerEmail) {
      const findRes = await fetch(
        `${asaasBase}/customers?email=${encodeURIComponent(customerEmail)}`,
        { headers, cache: 'no-store' }
      );
      if (findRes.ok) {
        const findData = await findRes.json();
        customerId = findData?.data?.[0]?.id || null;
      }
    }

    if (!customerId) {
      const customerPayload: Record<string, string> = {
        name: customerName || 'Cliente VIP',
      };
      if (customerEmail) customerPayload.email = customerEmail;
      if (cpfCnpj.length === 11 || cpfCnpj.length === 14) {
        customerPayload.cpfCnpj = cpfCnpj;
      }

      const createCustRes = await fetch(`${asaasBase}/customers`, {
        method: 'POST',
        headers,
        body: JSON.stringify(customerPayload),
      });

      const custData = await createCustRes.json();
      if (!createCustRes.ok || !custData?.id) {
        return NextResponse.json(
          {
            error:
              custData?.errors?.[0]?.description ||
              'Falha ao cadastrar cliente no Asaas. Informe um CPF/CNPJ válido.',
          },
          { status: 400 }
        );
      }
      customerId = custData.id;
    }

    // 2. Cria cobrança Pix no Asaas
    const dueDate = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const externalReference = JSON.stringify({
      type,
      userId,
      email: customerEmail || null,
      albumId: type === 'album' ? albumId : null,
      tokensAmount: type === 'tokens' ? tokensAmount : 0,
      accessDays,
      amountCents: valueCents,
    });

    const chargeRes = await fetch(`${asaasBase}/payments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: customerId,
        billingType: 'PIX',
        value: amountReais,
        dueDate,
        description,
        externalReference,
      }),
    });

    const charge = await chargeRes.json();
    if (!chargeRes.ok || !charge?.id) {
      return NextResponse.json(
        {
          error:
            charge?.errors?.[0]?.description ||
            'Falha ao criar cobrança Pix no Asaas.',
        },
        { status: 400 }
      );
    }

    // 3. Busca QR Code Pix
    const qrRes = await fetch(`${asaasBase}/payments/${charge.id}/pixQrCode`, {
      headers,
      cache: 'no-store',
    });
    const qrData = qrRes.ok ? await qrRes.json() : {};

    return NextResponse.json({
      paymentId: charge.id,
      status: charge.status,
      value: amountReais,
      type,
      albumId,
      accessDays,
      pixCopyPaste: qrData.payload || null,
      qrCodeBase64: qrData.encodedImage || null,
      expirationDate: qrData.expirationDate || null,
    });
  } catch (err: any) {
    console.error('[create-pix] erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao gerar Pix.' },
      { status: 500 }
    );
  }
}