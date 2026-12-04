"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

type TawkIdentity = {
  userId: string;
  hash: string;
  name: string;
  email?: string;
};

declare global {
  interface Window {
    Tawk_API?: {
      login?: (
        identity: TawkIdentity,
        callback?: (error?: { message?: string } | null) => void,
      ) => void;
    };
  }
}

export function TawkWidget({
  propertyId,
  widgetId,
}: {
  propertyId: string;
  widgetId: string;
}) {
  const [identity, setIdentity] = useState<TawkIdentity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scriptUrl = `https://embed.tawk.to/${propertyId}/${widgetId}`;

  useEffect(() => {
    let active = true;

    async function loadIdentity() {
      try {
        const response = await fetch("/api/tawk/identity", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Tawk.to sign-in is not configured. Ask your workspace administrator to finish the integration setup.");
        }

        const userIdentity = (await response.json()) as TawkIdentity;
        if (!active) return;
        window.Tawk_API = window.Tawk_API ?? {};
        setIdentity(userIdentity);
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Tawk.to could not be connected.");
        }
      }
    }

    void loadIdentity();
    return () => {
      active = false;
    };
  }, []);

  if (!identity) {
    return error ? (
      <p role="status" className="sr-only">{error}</p>
    ) : null;
  }

  return (
    <>
      {error && <p role="status" className="sr-only">{error}</p>}
      <Script
        id="quozira-tawk-widget"
        src={scriptUrl}
        strategy="lazyOnload"
        onReady={() => {
          const login = window.Tawk_API?.login;
          if (!login) {
            setError("The Tawk.to widget loaded without its secure sign-in method.");
            return;
          }
          login(identity, (loginError) => {
            if (loginError) {
              setError("Tawk.to could not verify this workspace account.");
            }
          });
        }}
        onError={() => setError("The Tawk.to widget script could not be loaded.")}
      />
    </>
  );
}
