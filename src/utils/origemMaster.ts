import { salvarSessao, type Sessao } from './session';
import { CHAVE_TEMA } from './theme';

/**
 * CRM aberto pelo BM-Master (entrada automática: /api/entrar → /?master=1&tema=…#sessao=…), como no erp-estoque.
 * Roda antes das telas (import no topo do main.tsx): guarda a sessão que veio depois do "#" (só nesta aba), aplica o
 * tema do Master e limpa o endereço. Ao Sair, fecha a aba do Master em vez de ir para o login (fecharNoMaster).
 */
const CHAVE = 'bm_origem_master';
const CHAVE_TELA = 'bm_tela_inicial';

try {
  const url = new URL(window.location.href);
  if (url.searchParams.get('master') === '1') {
    sessionStorage.setItem(CHAVE, '1');
    const tema = url.searchParams.get('tema');
    if (tema === 'light' || tema === 'dark') localStorage.setItem(CHAVE_TEMA, tema);
    const sessao = /^#sessao=([A-Za-z0-9_-]+)$/.exec(url.hash)?.[1];
    if (sessao) {
      const bytes = Uint8Array.from(atob(sessao.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      salvarSessao(JSON.parse(new TextDecoder().decode(bytes)) as Sessao, false);
    }
    const tela = url.searchParams.get('tela');
    // Cada entrada pelo Master troca a tela inicial (sem tela pedida, apaga a anterior)
    if (tela && /^[a-z0-9_]{1,40}$/.test(tela)) sessionStorage.setItem(CHAVE_TELA, tela);
    else sessionStorage.removeItem(CHAVE_TELA);
    url.searchParams.delete('master');
    url.searchParams.delete('tema');
    url.searchParams.delete('tela');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }
} catch {
  // sem storage ou sessão inválida: segue para o login
}

/**
 * Opção do menu pedida pelo Master (card de tela do organograma: /api/entrar?ir=/<opção> → ?tela=<opção>): a tela
 * começa nela; sem pedido, a padrão. Só lê (o React pode chamar o valor inicial duas vezes): quem troca é a entrada.
 */
export function telaInicial(padrao: string): string {
  try {
    return sessionStorage.getItem(CHAVE_TELA) || padrao;
  } catch {
    return padrao;
  }
}

/**
 * Depois do logout: dentro do Master (iframe) pede para ele fechar a aba; numa aba do navegador aberta pelo Master,
 * fecha a aba. Devolve false quando o CRM não veio do Master (segue para o login).
 */
export function fecharNoMaster(): boolean {
  try {
    if (sessionStorage.getItem(CHAVE) !== '1') return false;
  } catch {
    return false;
  }
  if (window.parent !== window) {
    window.parent.postMessage({ tipo: 'bm:fechar-modulo' }, '*'); // sem dado sigiloso: só o pedido de fechar
    return true;
  }
  if (window.opener) window.close();
  return false;
}
