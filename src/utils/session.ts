import { EmpresaSessao, Usuario } from '../types';

/**
 * Sessão do CRM e opção "Manter Conectado".
 *
 * - Ligada: a sessão fica no localStorage (sobrevive ao fechar o navegador; o token vale 30 dias).
 * - Desligada: a sessão fica no sessionStorage (termina ao fechar o navegador).
 *
 * A sessão guarda só o token assinado pelo servidor. A senha lembrada é outra coisa (lembreteDe/guardarLembrete).
 */

const SESSAO = 'crmweb_sessao';

export interface Sessao {
  usuario: Usuario;
  /** Empresa do cadastro do usuário: todo o app trabalha só com os dados dela */
  empresa: EmpresaSessao;
  token: string;
}

/** O acesso ao storage pode lançar exceção (modo privado, bloqueio de cookies) */
function seguro<T>(fn: () => T, padrao: T): T {
  try {
    return fn();
  } catch {
    return padrao;
  }
}

export function lerSessao(): Sessao | null {
  return seguro(() => {
    const bruto = localStorage.getItem(SESSAO) ?? sessionStorage.getItem(SESSAO);
    const s = bruto ? (JSON.parse(bruto) as Sessao) : null;
    return s?.token && s.usuario && s.empresa ? s : null;
  }, null);
}

export function salvarSessao(sessao: Sessao, lembrar: boolean) {
  seguro(() => {
    (lembrar ? localStorage : sessionStorage).setItem(SESSAO, JSON.stringify(sessao));
    // Evita que sobre uma cópia no armazenamento que não foi escolhido
    (lembrar ? sessionStorage : localStorage).removeItem(SESSAO);
  }, undefined);
}

/** Regrava a sessão no mesmo armazenamento em que já estava (ex.: permissões alteradas pelo administrador) */
export function atualizarSessao(sessao: Sessao) {
  seguro(() => salvarSessao(sessao, localStorage.getItem(SESSAO) != null), undefined);
}

export function limparSessao() {
  seguro(() => {
    localStorage.removeItem(SESSAO);
    sessionStorage.removeItem(SESSAO);
  }, undefined);
}

/** Última escolha do "Manter Conectado" (o toggle do login começa nela) */
const CHAVE_MANTER = 'crm_manter';

export const manterConectado = () => seguro(() => localStorage.getItem(CHAVE_MANTER) === '1', false);

export function escolherManter(v: boolean) {
  seguro(() => localStorage.setItem(CHAVE_MANTER, v ? '1' : '0'), undefined);
}

/** Último usuário que entrou neste navegador: o login já vem com ele (o navegador embutido não guarda senhas) */
const CHAVE_LOGIN = 'crm_ultimo_login';

export const ultimoLogin = () => seguro(() => localStorage.getItem(CHAVE_LOGIN) || '', '');

export function guardarLogin(login: string) {
  seguro(() => localStorage.setItem(CHAVE_LOGIN, login), undefined);
}

/**
 * Senha lembrada: o que o servidor devolve no login (a senha cifrada por ele, presa ao login). Não se lê aqui; o login
 * manda isto no lugar da senha. Some ao entrar com outra senha ou quando o servidor recusar.
 */
const CHAVE_LEMBRETE = 'crm_lembrete';

export const lembreteDe = (login: string): string =>
  seguro(() => {
    const l = JSON.parse(localStorage.getItem(CHAVE_LEMBRETE) || 'null') as { login: string; lembrete: string } | null;
    return l && l.login === login.trim().toLowerCase() ? l.lembrete : '';
  }, '');

export function guardarLembrete(login: string, lembrete: string | null) {
  seguro(() => {
    if (lembrete) localStorage.setItem(CHAVE_LEMBRETE, JSON.stringify({ login: login.trim().toLowerCase(), lembrete }));
    else localStorage.removeItem(CHAVE_LEMBRETE);
    // Versão antiga: e-mail e senha só em base64 (não é cifra)
    localStorage.removeItem('crmweb_lembrar_email');
  }, undefined);
}
