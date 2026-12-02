"use client";

import { useCallback, useEffect, useState } from "react";
import { loadAccount, type Account } from "@/lib/accounts";

/**
 * Cuenta del usuario sin romper la hidratación.
 *
 * `loadAccount()` lee localStorage, que no existe en el servidor. Si se
 * llamara durante el render, el HTML del servidor (sin cuenta) no
 * coincidiría con el del cliente (con cuenta) y React mostraría un
 * error de hidratación en la consola de cada visita.
 *
 * Con este hook la primera renderización es siempre `null` (igual en
 * el servidor y en el cliente) y la cuenta real se carga justo
 * después, ya en el navegador.
 */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    setAccount(loadAccount());
  }, []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setAccount(loadAccount());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */

    const handle = () => setAccount(loadAccount());
    window.addEventListener("persons-account-change", handle);
    return () => window.removeEventListener("persons-account-change", handle);
  }, []);

  return { account, ready, refresh };
}
