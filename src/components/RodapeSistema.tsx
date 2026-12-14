import React, { useEffect, useState } from 'react';
import { lerRodape } from '../services/api';

type Info = Partial<Awaited<ReturnType<typeof lerRodape>>>;

/** Barra de status do pé da tela, igual à dos módulos (RodapeSistema do erp-master): versão, base, grupo, filial e usuário */
export const RodapeSistema: React.FC = () => {
  const [info, setInfo] = useState<Info>({});
  useEffect(() => {
    let vivo = true;
    lerRodape()
      .then((i) => vivo && setInfo(i))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <footer className="h-6 shrink-0 px-4 flex items-center gap-4 overflow-hidden whitespace-nowrap border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-[10px] text-stone-500 dark:text-stone-400">
      <span>Versão {__APP_VERSION__}</span>
      {info.base && <span>Base: {info.base}</span>}
      {info.grupo && <span className="truncate">Grupo: {info.grupo}</span>}
      {info.empresa && <span className="truncate">Filial: {info.empresa}</span>}
      {info.usuario && <span className="truncate">Usuário: {info.usuario}</span>}
    </footer>
  );
};
