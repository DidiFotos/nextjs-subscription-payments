'use client';

import Button from '@/components/ui/Button';
import { signInWithOAuth } from '@/utils/auth-helpers/client';
import { type Provider } from '@supabase/supabase-js';
import { useState } from 'react';

type OAuthProviderItem = {
  name: Provider;
  displayName: string;
  buttonLabel: string;
};

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.54-1.14 2.85-2.4 3.72v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.22z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.58H1.29A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.29 5.42l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.58l3.99 3.14c.95-2.85 3.6-4.97 6.72-4.97z"
      />
    </svg>
  );
}

export default function OauthSignIn() {
  const providers: OAuthProviderItem[] = [
    {
      name: 'google',
      displayName: 'Google',
      buttonLabel: 'Entrar com Google'
    }
  ];

  const [submittingProvider, setSubmittingProvider] = useState<string | null>(null);

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
    providerName: string
  ) => {
    setSubmittingProvider(providerName);
    await signInWithOAuth(e);
    setSubmittingProvider(null);
  };

  return (
    <div className="mt-5">
      {providers.map((provider) => {
        const isLoading = submittingProvider === provider.name;
        return (
          <form
            key={provider.name}
            className="pb-2"
            onSubmit={(e) => handleSubmit(e, provider.name)}
          >
            <input type="hidden" name="provider" value={provider.name} />
            <Button
              variant="slim"
              type="submit"
              className="w-full flex items-center justify-center gap-2.5 bg-white text-zinc-900 hover:bg-zinc-100 font-medium border border-zinc-300"
              loading={isLoading}
            >
              {!isLoading && <GoogleIcon />}
              <span>{provider.buttonLabel}</span>
            </Button>
          </form>
        );
      })}
    </div>
  );
}