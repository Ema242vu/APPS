"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearSessionHint,
  loadAccount,
  persistServerAccount,
  type Account,
  type ServerAccount,
} from "@/lib/accounts";
import { syncProfilePhoto } from "@/lib/profile-photo";

/** Publica la foto local en cuanto hay una sesión válida. */
function syncPhoto(account: Account | null): void {
  if (account?.profilePhoto) {
    void syncProfilePhoto(account.username, account.profilePhoto);
  }
}

let sessionRequest: Promise<boolean> | null = null;
let sessionChecked = false;

/**
 * Comprueba la cookie de sesión una sola vez por carga de página.
 * Varios componentes usan `useAccount()` a la vez y no hace falta
 * lanzar varias peticiones a /api/auth/session.
 */
async function validateSessionOnce(): Promise<void> {
  if (sessionChecked) return;
  if (!sessionRequest) {
    sessionRequest = (async () => {
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (res.ok) {
          const data = (await res.json()) as { account?: ServerAccount };
          if (data?.account?.username) {
            persistServerAccount(data.account);
          }
          sessionChecked = true;
          return true;
        }
        if (res.status === 401) {
          clearSessionHint();
          sessionChecked = true;
          return false;
        }
        return false;
      } catch {
        return false;
      } finally {
        sessionRequest = null;
      }
    })();
  }
  await sessionRequest;
}

/**
 * Cuenta del usuario sin romper la hidratación.
 *
 * La primera renderización es siempre `null` (igual en servidor y
 * cliente). Después se valida la cookie httpOnly contra el servidor y
 * sólo entonces se muestra la cuenta guardada en este navegador.
 */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    const next = loadAccount();
    setAccount(next);
    if (next) syncPhoto(next);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const onChange = () => {
      if (!cancelled) refresh();
    };
    window.addEventListener("persons-account-change", onChange);

    (async () => {
      await validateSessionOnce();
      if (cancelled) return;
      const next = loadAccount();
      setAccount(next);
      setReady(true);
      syncPhoto(next);
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("persons-account-change", onChange);
    };
  }, [refresh]);

  return { account, ready, refresh };
}
