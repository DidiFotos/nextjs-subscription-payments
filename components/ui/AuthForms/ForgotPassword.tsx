'use client';

import Button from '@/components/ui/Button';
import Link from 'next/link';
import { requestPasswordUpdate } from '@/utils/auth-helpers/server';
import { handleRequest } from '@/utils/auth-helpers/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface ForgotPasswordProps {
  allowEmail: boolean;
  redirectMethod: string;
  disableButton?: boolean;
}

export default function ForgotPassword({
  allowEmail,
  redirectMethod,
  disableButton
}: ForgotPasswordProps) {
  const router = redirectMethod === 'client' ? useRouter() : null;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    await handleRequest(e, requestPasswordUpdate, router);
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
              E-mail cadastrado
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
            Enviar link de recuperação
          </Button>
        </div>
      </form>

      <div className="space-y-1.5 text-sm">
        <p>
          <Link
            href="/signin/password_signin"
            className="font-light text-zinc-400 hover:text-white underline"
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
        <p>
          <Link
            href="/signin/signup"
            className="font-light text-zinc-400 hover:text-white underline"
          >
            Ainda não tem conta? Cadastre-se
          </Link>
        </p>
      </div>
    </div>
  );
}