'use client';

import Button from '@/components/ui/Button';
import { updatePassword } from '@/utils/auth-helpers/server';
import { handleRequest } from '@/utils/auth-helpers/client';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

interface UpdatePasswordProps {
  redirectMethod: string;
}

export default function UpdatePassword({
  redirectMethod
}: UpdatePasswordProps) {
  const router = redirectMethod === 'client' ? useRouter() : null;
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    await handleRequest(e, updatePassword, router);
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
            <label htmlFor="password" className="text-sm text-zinc-300">
              Nova senha
            </label>
            <input
              id="password"
              placeholder="Mínimo 6 caracteres"
              type="password"
              name="password"
              autoComplete="new-password"
              required
              className="w-full p-3 rounded-md bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-zinc-500"
            />
            <label
              htmlFor="passwordConfirm"
              className="text-sm text-zinc-300 mt-1"
            >
              Confirmar nova senha
            </label>
            <input
              id="passwordConfirm"
              placeholder="Repita a nova senha"
              type="password"
              name="passwordConfirm"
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
            Salvar nova senha
          </Button>
        </div>
      </form>
    </div>
  );
}