'use client';

import Button from '@/components/ui/Button';
import Link from 'next/link';
import { signInWithPassword } from '@/utils/auth-helpers/server';
import { handleRequest } from '@/utils/auth-helpers/client';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

interface PasswordSignInProps {
  allowEmail: boolean;
  redirectMethod: string;
}

export default function PasswordSignIn({
  allowEmail,
  redirectMethod
}: PasswordSignInProps) {
  const router = redirectMethod === 'client' ? useRouter() : null;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    await handleRequest(e, signInWithPassword, router);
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
            <label htmlFor="email" className="text-sm text-zinc-300">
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
              Senha
            </label>
            <input
              id="password"
              placeholder="Digite sua senha"
              type="password"
              name="password"
              autoComplete="current-password"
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
            Entrar com e-mail e senha
          </Button>
        </div>
      </form>

      <div className="space-y-1.5 text-sm">
        <p>
          <Link
            href="/signin/forgot_password"
            className="font-light text-zinc-400 hover:text-white underline"
          >
            Esqueceu sua senha?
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
        <p className="pt-1">
          <span className="text-zinc-400">Ainda não tem conta? </span>
          <Link
            href="/signin/signup"
            className="font-medium text-white hover:underline"
          >
            Criar conta de cliente
          </Link>
        </p>
      </div>
    </div>
  );
}