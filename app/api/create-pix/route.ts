import { NextResponse } from 'next/server';

const DEFAULT_NOTIFY_EMAIL = 'diegopixcaixa01@gmail.com';

function getAsaasBaseUrl() {
  const envUrl = process.env.ASAAS_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const key = process.env.ASAAS_API_KEY || '';
  return key.includes('_hmlg_')
    ? 'https://api-sandbox.asaas.com/v3'
    : 'https://api.asaas.com/v3';
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const title = String(body?.title || 'Assinatura / Recarga Pix');
    const numericValue = Number(body?.value);
    const type = body?.type === 'vip' ? 'vip' : 'tokens';
    const tokensAmount = Math.max(0, Math.floor(Number(body?.tokensAmount) || 0));
    const userId = body?.userId ? String(body.userId) : null;
    const userEmail = String(body?.userEmail || DEFAULT_NOTIFY_EMAIL).trim() || DEFAULT_NOTIFY_EMAIL;

    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return NextResponse.json(
        { error: 'Valor da cobrança inválido.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.ASAAS_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'ASAAS_API_KEY não configurada nas variáveis de ambiente da Vercel.' },
        { status: 500 }
      );
    }

    const baseUrl = getAsaasBaseUrl();
    const headers: Record<string, string> = {
      access_token: apiKey,
      'Content-Type': 'application/json'
    };

    // Busca ou cria cliente no Asaas usando o e-mail informado
    let customerId: string | null = null;
    const searchRes = await fetch(
      `${baseUrl}/customers?email=${encodeURIComponent(userEmail)}`,
      { method: 'GET', headers, cache: 'no-store' }
    );

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (Array.isArray(searchData?.data) && searchData.data.length > 0) {
        customerId = searchData.data[0].id;
      }
    }

    if (!customerId) {
      const customerName = userEmail.split('@')[0] || 'Membro Didifotos';
      const createCustRes = await fetch(`${baseUrl}/customers`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: customerName,
          email: userEmail,
          notificationDisabled: false
        })
      });

      const custData = await createCustRes.json();
      if (!createCustRes.ok || !custData?.id) {
        return NextResponse.json(
          {
            error:
              custData?.errors?.[0]?.description ||
              'Não foi possível criar/localizar o cliente no Asaas.'
          },
          { status: 400 }
        );
      }
      customerId = custData.id;
    }

    const dueDate = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const externalReference = JSON.stringify({
      type,
      tokensAmount,
      userId,
      userEmail,
      title
    });

    const chargeRes = await fetch(`${baseUrl}/payments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: customerId,
        billingType: 'PIX',
        value: Number(numericValue.toFixed(2)),
        dueDate,
        description: title,
        externalReference
      })
    });

    const chargeData = await chargeRes.json();
    if (!chargeRes.ok || !chargeData?.id) {
      return NextResponse.json(
        {
          error:
            chargeData?.errors?.[0]?.description ||
            'Não foi possível gerar a cobrança Pix no Asaas.'
        },
        { status: 400 }
      );
    }

    let encodedImage: string | undefined;
    let payload: string | undefined;

    const qrRes = await fetch(`${baseUrl}/payments/${chargeData.id}/pixQrCode`, {
      method: 'GET',
      headers,
      cache: 'no-store'
    });

    if (qrRes.ok) {
      const qrData = await qrRes.json();
      encodedImage = qrData?.encodedImage;
      payload = qrData?.payload;
    }

    return NextResponse.json({
      id: chargeData.id,
      status: chargeData.status,
      invoiceUrl: chargeData.invoiceUrl,
      encodedImage,
      payload
    });
  } catch (err: any) {
    console.error('Erro em /api/create-pix:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro interno ao gerar cobrança Pix.' },
      { status: 500 }
    );
  }
}
