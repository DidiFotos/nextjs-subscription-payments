import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { getErrorRedirect, getStatusRedirect } from '@/utils/helpers';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const nextPath = requestUrl.searchParams.get('next') || '/';

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        getErrorRedirect(
          `${requestUrl.origin}/signin`,
          'Falha na autenticação',
          'Não foi possível concluir o login. Tente novamente.'
        )
      );
    }
  }

  return NextResponse.redirect(
    getStatusRedirect(
      `${requestUrl.origin}${nextPath.startsWith('/') ? nextPath : '/'}`,
      'Conectado!',
      'Login realizado com sucesso.'
    )
  );
}