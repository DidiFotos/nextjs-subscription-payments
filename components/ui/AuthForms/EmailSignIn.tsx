'use client';

import Button from '@/components/ui/Button';
import Link from 'next/link';
import { signInWithEmail } from '@/utils/auth-helpers/server';
import { handleRequest } from '@/utils/auth-helpers/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface EmailSignInProps {
  allowPassword: boolean;
  redirectMethod: string;
  disableButton?: boolean;
}

export default function EmailSignIn({
  allowPassword,
  redirectMethod,
  disableButton
}: EmailSignInProps) {
  const router = redirectMethod === 'client' ? useRouter() : null;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    await handleRequest(e, signInWithEmail, router);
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
          </div>
          <Button
            variant="slim"
            type="submit"
            className="mt-2 w-full"
            loading={isSubmitting}
            disabled={disableButton}
          >
            Enviar link de acesso
          </Button>
        </div>
      </form>

      {allowPassword && (
        <div className="space-y-1.5 text-sm">
          <p>
            <Link
              href="/signin/password_signin"
              className="font-light text-zinc-400 hover:text-white underline"
            >
              Entrar com e-mail e senha
            </Link>
          </p>
          <p>
            <Link
              href="/signin/signup"
              className="font-light text-zinc-400 hover:text-white underline"
            >
              Ainda não tem conta? Cadastre-se
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}