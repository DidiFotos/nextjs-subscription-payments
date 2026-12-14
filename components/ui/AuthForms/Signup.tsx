'use client';

import Button from '@/components/ui/Button';
import React, { useState } from 'react';
import Link from 'next/link';
import { signUp } from '@/utils/auth-helpers/server';
import { handleRequest } from '@/utils/auth-helpers/client';
import { useRouter } from 'next/navigation';

interface SignUpProps {
  allowEmail: boolean;
  redirectMethod: string;
}

export default function SignUp({ allowEmail, redirectMethod }: SignUpProps) {
  const router = redirectMethod === 'client' ? useRouter() : null;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    await handleRequest(e, signUp, router);
    setIsSubmitting(false);
  };

  return (
    <div className="my-6">
      <form
        noValidate={true}
        className="mb-4"
        onSubmit={(e) => handleSubmit(e)}
      >
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <label htmlFor="fullName" className="text-sm text-zinc-300">
              Seu nome ou apelido
            </label>
            <input
              id="fullName"
              placeholder="Como quer ser chamado"
              type="text"
              name="fullName"
              autoComplete="name"
              className="w-full p-3 rounded-md bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-zinc-500"
            />
            <label htmlFor="email" className="text-sm text-zinc-300 mt-1">
              E-mail
            </label>
            <input
              id="email"
              placeholder="seu@email.com"
              type="email"
              name="email"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect="off"
              required
              className="w-full p-3 rounded-md bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-zinc-500"
            />
            <label htmlFor="password" className="text-sm text-zinc-300 mt-1">
              Senha (mínimo 6 caracteres)
            </label>
            <input
              id="password"
              placeholder="Crie uma senha"
              type="password"
              name="password"
              autoComplete="new-password"
              required
              className="w-full p-3 rounded-md bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-zinc-500"
            />
          </div>
          <Button
            variant="slim"
            type="submit"
            className="mt-2 w-full"
            loading={isSubmitting}
          >
            Cadastrar com e-mail e senha
          </Button>
        </div>
      </form>

      <div className="space-y-1.5 text-sm">
        <p>
          <span className="text-zinc-400">Já tem uma conta? </span>
          <Link
            href="/signin/password_signin"
            className="font-medium text-white hover:underline"
          >
            Entrar com e-mail e senha
          </Link>
        </p>
        {allowEmail && (
          <p>
            <Link
              href="/signin/email_signin"
              className="font-light text-zinc-400 hover:text-white underline"
            >
              Entrar por link mágico no e-mail
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}