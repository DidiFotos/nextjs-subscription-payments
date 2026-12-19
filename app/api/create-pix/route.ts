import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      title,
      value,
      type,
      tokensAmount,
      userId,
      userEmail,
      cpfCnpj,
      albumId,
      postId,
      albumTitle
    } = body || {};

    const apiKey = process.env.ASAAS_API_KEY;
    const isSandbox = process.env.ASAAS_ENV === 'sandbox';
    const baseUrl = isSandbox
      ? 'https://sandbox.asaas.com/api/v3'
      : 'https://api.asaas.com/v3';
    const defaultNotifyEmail =
      process.env.DEFAULT_NOTIFY_EMAIL || 'diegopixcaixa01@gmail.com';
    const fallbackCpfCnpj = String(
      cpfCnpj || process.env.ASAAS_DEFAULT_CPF_CNPJ || ''
    ).replace(/\D/g, '');

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'ASAAS_API_KEY não configurada nas variáveis de ambiente da Vercel.'
        },
        { status: 500 }
      );
    }

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return NextResponse.json(
        { error: 'Valor da cobrança inválido.' },
        { status: 400 }
      );
    }

    // Identifica o usuário autenticado se disponível no cookie de sessão
    let resolvedUserId: string | null = userId ? String(userId).trim() : null;
    let resolvedUserEmail: string = String(userEmail || '').trim().toLowerCase();

    try {
      const supabase = createClient();
      const {
        data: { user }
      } = await supabase.auth.getUser();
      if (user?.id) {
        resolvedUserId = user.id;
      }
      if (user?.email) {
        resolvedUserEmail = user.email.trim().toLowerCase();
      }
    } catch {
      // Mantém os valores recebidos no body caso não haja sessão no cookie
    }

    const purchaseType: 'vip' | 'tokens' | 'album' =
      type === 'vip' ? 'vip' : type === 'album' ? 'album' : 'tokens';

    const targetAlbumId = String(albumId || postId || '').trim() || null;
    if (purchaseType === 'album' && !targetAlbumId) {
      return NextResponse.json(
        { error: 'Álbum não informado para compra.' },
        { status: 400 }
      );
    }

    // 1. Busca ou cria cliente no Asaas
    const emailToUse = resolvedUserEmail || defaultNotifyEmail;
    let customerId: string | null = null;

    const searchRes = await fetch(
      `${baseUrl}/customers?email=${encodeURIComponent(emailToUse)}`,
      {
        headers: { access_token: apiKey }
      }
    );
    const searchData = await searchRes.json();

    if (Array.isArray(searchData?.data) && searchData.data.length > 0) {
      customerId = String(searchData.data[0].id);
    } else {
      const customerPayload: Record<string, string> = {
        name: emailToUse.split('@')[0] || 'Membro VIP',
        email: emailToUse
      };
      if (fallbackCpfCnpj) {
        customerPayload.cpfCnpj = fallbackCpfCnpj;
      }

      const createCustomerRes = await fetch(`${baseUrl}/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          access_token: apiKey
        },
        body: JSON.stringify(customerPayload)
      });
      const createdCustomer = await createCustomerRes.json();

      if (!createCustomerRes.ok || !createdCustomer?.id) {
        return NextResponse.json(
          {
            error:
              createdCustomer?.errors?.[0]?.description ||
              'Erro ao criar cliente no Asaas.'
          },
          { status: 400 }
        );
      }
      customerId = String(createdCustomer.id);
    }

    // 2. Cria cobrança Pix no Asaas (vencimento para amanhã)
    const dueDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const resolvedTitle =
      String(title || albumTitle || '').trim() ||
      (purchaseType === 'album'
        ? 'Álbum Completo (Acesso 10 Dias) - DidiFotos VIP'
        : 'Assinatura / Tokens DidiFotos VIP');

    const paymentRes = await fetch(`${baseUrl}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        access_token: apiKey
      },
      body: JSON.stringify({
        customer: customerId,
        billingType: 'PIX',
        value: numericValue,
        dueDate,
        description: resolvedTitle,
        externalReference: JSON.stringify({
          userId: resolvedUserId,
          userEmail: emailToUse,
          type: purchaseType,
          albumId: targetAlbumId,
          tokensAmount:
            purchaseType === 'tokens'
              ? Math.max(0, Math.floor(Number(tokensAmount) || 0))
              : 0,
          accessDays: purchaseType === 'album' ? 10 : 0,
          title: resolvedTitle
        })
      })
    });
    const paymentData = await paymentRes.json();

    if (!paymentRes.ok || !paymentData?.id) {
      return NextResponse.json(
        {
          error:
            paymentData?.errors?.[0]?.description ||
            'Erro ao gerar cobrança Pix no Asaas.'
        },
        { status: 400 }
      );
    }

    // 3. Busca QR Code e código Pix Copia e Cola
    const qrRes = await fetch(
      `${baseUrl}/payments/${paymentData.id}/pixQrCode`,
      {
        headers: { access_token: apiKey }
      }
    );
    const qrData = await qrRes.json();

    return NextResponse.json({
      paymentId: paymentData.id,
      encodedImage: qrData?.encodedImage || null,
      payload: qrData?.payload || null,
      invoiceUrl: paymentData?.invoiceUrl || null,
      purchaseType,
      albumId: targetAlbumId,
      accessDays: purchaseType === 'album' ? 10 : null
    });
  } catch (error) {
    console.error('Erro na rota /api/create-pix:', error);
    return NextResponse.json(
      { error: 'Falha interna ao comunicar com o servidor de pagamento.' },
      { status: 500 }
    );
  }
}