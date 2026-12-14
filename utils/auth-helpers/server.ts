'use server';

import { createClient } from '@/utils/supabase/server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getURL, getErrorRedirect, getStatusRedirect } from '@/utils/helpers';
import { getAuthTypes } from '@/utils/auth-helpers/settings';

function isValidEmail(email: string) {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return regex.test(email);
}

export async function redirectToPath(path: string) {
  return redirect(path);
}

export async function SignOut(formData: FormData) {
  const pathName = String(formData.get('pathName') || '/').trim();

  const supabase = createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return getErrorRedirect(
      pathName,
      'Erro ao sair',
      'Não foi possível encerrar sua sessão agora.'
    );
  }

  return '/signin';
}

export async function signInWithEmail(formData: FormData) {
  const cookieStore = cookies();
  const callbackURL = getURL('/auth/callback');

  const email = String(formData.get('email') || '').trim().toLowerCase();
  let redirectPath: string;

  if (!isValidEmail(email)) {
    return getErrorRedirect(
      '/signin/email_signin',
      'E-mail inválido',
      'Digite um endereço de e-mail válido e tente novamente.'
    );
  }

  const supabase = createClient();
  const options = {
    emailRedirectTo: callbackURL,
    shouldCreateUser: true
  };

  const { allowPassword } = getAuthTypes();
  if (allowPassword) options.shouldCreateUser = true;

  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options
  });

  if (error) {
    redirectPath = getErrorRedirect(
      '/signin/email_signin',
      'Não foi possível enviar o link',
      error.message
    );
  } else if (data) {
    cookieStore.set('preferredSignInView', 'email_signin', { path: '/' });
    redirectPath = getStatusRedirect(
      '/signin/email_signin',
      'Link enviado!',
      'Confira sua caixa de entrada (e spam) para acessar com um clique.',
      true
    );
  } else {
    redirectPath = getErrorRedirect(
      '/signin/email_signin',
      'Algo deu errado',
      'Não foi possível enviar o link de acesso.'
    );
  }

  return redirectPath;
}

export async function requestPasswordUpdate(formData: FormData) {
  const callbackURL = getURL('/auth/reset_password');

  const email = String(formData.get('email') || '').trim().toLowerCase();
  let redirectPath: string;

  if (!isValidEmail(email)) {
    return getErrorRedirect(
      '/signin/forgot_password',
      'E-mail inválido',
      'Informe um e-mail válido para recuperar sua senha.'
    );
  }

  const supabase = createClient();

  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: callbackURL
  });

  if (error) {
    redirectPath = getErrorRedirect(
      '/signin/forgot_password',
      'Erro ao enviar recuperação',
      error.message
    );
  } else if (data) {
    redirectPath = getStatusRedirect(
      '/signin/forgot_password',
      'E-mail enviado!',
      'Enviamos um link para redefinir sua senha. Confira sua caixa de entrada.',
      true
    );
  } else {
    redirectPath = getErrorRedirect(
      '/signin/forgot_password',
      'Algo deu errado',
      'Não foi possível enviar o e-mail de recuperação.'
    );
  }

  return redirectPath;
}

export async function signInWithPassword(formData: FormData) {
  const cookieStore = cookies();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '').trim();
  let redirectPath: string;

  if (!isValidEmail(email)) {
    return getErrorRedirect(
      '/signin/password_signin',
      'E-mail inválido',
      'Digite um e-mail válido.'
    );
  }

  if (!password) {
    return getErrorRedirect(
      '/signin/password_signin',
      'Senha obrigatória',
      'Digite sua senha para entrar.'
    );
  }

  const supabase = createClient();
  const { error, data } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    const friendlyMessage = /invalid login credentials/i.test(error.message)
      ? 'E-mail ou senha incorretos. Se você criou sua conta pelo Google, clique em "Entrar com Google".'
      : error.message;

    redirectPath = getErrorRedirect(
      '/signin/password_signin',
      'Falha ao entrar',
      friendlyMessage
    );
  } else if (data.user) {
    cookieStore.set('preferredSignInView', 'password_signin', { path: '/' });
    redirectPath = getStatusRedirect('/', 'Bem-vindo de volta!', 'Login realizado com sucesso.');
  } else {
    redirectPath = getErrorRedirect(
      '/signin/password_signin',
      'Algo deu errado',
      'Não foi possível entrar na sua conta.'
    );
  }

  return redirectPath;
}

export async function signUp(formData: FormData) {
  const callbackURL = getURL('/auth/callback');

  const fullName = String(formData.get('fullName') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '').trim();
  let redirectPath: string;

  if (!isValidEmail(email)) {
    return getErrorRedirect(
      '/signin/signup',
      'E-mail inválido',
      'Digite um endereço de e-mail válido.'
    );
  }

  if (password.length < 6) {
    return getErrorRedirect(
      '/signin/signup',
      'Senha muito curta',
      'A senha deve ter pelo menos 6 caracteres.'
    );
  }

  const supabase = createClient();
  const { error, data } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackURL,
      data: {
        full_name: fullName || email.split('@')[0]
      }
    }
  });

  if (error) {
    redirectPath = getErrorRedirect(
      '/signin/signup',
      'Erro ao criar conta',
      error.message
    );
  } else if (data.session) {
    redirectPath = getStatusRedirect(
      '/',
      'Conta criada!',
      'Seu cadastro foi concluído e você já está conectado.'
    );
  } else if (
    data.user &&
    data.user.identities &&
    data.user.identities.length === 0
  ) {
    redirectPath = getErrorRedirect(
      '/signin/signup',
      'E-mail já cadastrado',
      'Já existe uma conta com este e-mail. Tente entrar ou usar o botão "Entrar com Google".'
    );
  } else if (data.user) {
    redirectPath = getStatusRedirect(
      '/signin/password_signin',
      'Cadastro quase pronto!',
      'Enviamos um link de confirmação para o seu e-mail. Confirme para entrar.'
    );
  } else {
    redirectPath = getErrorRedirect(
      '/signin/signup',
      'Algo deu errado',
      'Não foi possível concluir seu cadastro.'
    );
  }

  return redirectPath;
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get('password') || '').trim();
  const passwordConfirm = String(formData.get('passwordConfirm') || '').trim();
  let redirectPath: string;

  if (password.length < 6) {
    return getErrorRedirect(
      '/signin/update_password',
      'Senha muito curta',
      'A nova senha deve ter pelo menos 6 caracteres.'
    );
  }

  if (password !== passwordConfirm) {
    return getErrorRedirect(
      '/signin/update_password',
      'As senhas não conferem',
      'Digite a mesma senha nos dois campos.'
    );
  }

  const supabase = createClient();
  const { error, data } = await supabase.auth.updateUser({
    password
  });

  if (error) {
    redirectPath = getErrorRedirect(
      '/signin/update_password',
      'Erro ao atualizar senha',
      error.message
    );
  } else if (data.user) {
    redirectPath = getStatusRedirect(
      '/',
      'Senha atualizada!',
      'Sua nova senha foi salva com sucesso.'
    );
  } else {
    redirectPath = getErrorRedirect(
      '/signin/update_password',
      'Algo deu errado',
      'Não foi possível atualizar sua senha.'
    );
  }

  return redirectPath;
}

export async function updateEmail(formData: FormData) {
  const newEmail = String(formData.get('newEmail') || '').trim().toLowerCase();

  if (!isValidEmail(newEmail)) {
    return getErrorRedirect(
      '/account',
      'E-mail inválido',
      'Digite um novo e-mail válido.'
    );
  }

  const supabase = createClient();

  const callbackUrl = getURL(
    getStatusRedirect('/account', 'Sucesso!', 'Seu e-mail foi atualizado.')
  );

  const { error } = await supabase.auth.updateUser(
    { email: newEmail },
    {
      emailRedirectTo: callbackUrl
    }
  );

  if (error) {
    return getErrorRedirect(
      '/account',
      'Erro ao atualizar e-mail',
      error.message
    );
  } else {
    return getStatusRedirect(
      '/account',
      'Confirmação enviada',
      'Clique nos links enviados para o e-mail antigo e o novo para confirmar.'
    );
  }
}

export async function updateName(formData: FormData) {
  const fullName = String(formData.get('fullName') || '').trim();

  const supabase = createClient();
  const { error, data } = await supabase.auth.updateUser({
    data: { full_name: fullName }
  });

  if (error) {
    return getErrorRedirect(
      '/account',
      'Erro ao atualizar nome',
      error.message
    );
  } else if (data.user) {
    return getStatusRedirect(
      '/account',
      'Sucesso!',
      'Seu nome foi atualizado.'
    );
  } else {
    return getErrorRedirect(
      '/account',
      'Algo deu errado',
      'Não foi possível atualizar seu nome.'
    );
  }
}