import React, { useState } from 'react';
import {
  Lock,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  CheckCircle,
  User,
  Handshake,
} from 'lucide-react';
import { AvisoErro } from './AvisoErro';
import { EmpresaSessao, Usuario } from '../types';
import { ThemeMode } from '../utils/theme';
import { ThemeToggle } from './ThemeToggle';
import { Toggle } from './Toggle';
import { login } from '../services/api';
import { INPUT_CLASS_LG } from '../utils/formStyles';
import { escolherManter, guardarLembrete, guardarLogin, lembreteDe, manterConectado, ultimoLogin } from '../utils/session';

/** O que o campo Senha mostra enquanto vale a senha lembrada (só pontinhos; a senha real não está no navegador) */
const SENHA_LEMBRADA = '********';

/** Última filial escolhida neste navegador (já vem marcada quando o usuário tem mais de uma) */
const ULTIMA_FILIAL = 'crm_ultima_filial';

interface LoginViewProps {
  /** Mensagem mostrada ao abrir a tela, ex.: sessão recusada pelo servidor */
  avisoInicial?: string | null;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  /** manter = "Manter Conectado" ligado (sessão continua ao reabrir o navegador) */
  onLoginSuccess: (usuario: Usuario, empresa: EmpresaSessao, token: string, manter: boolean) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  avisoInicial,
  theme = 'light',
  onToggleTheme,
  onLoginSuccess,
}) => {
  const [usuarioEmail, setUsuarioEmail] = useState(ultimoLogin);
  // Com o usuário já preenchido, o foco vai direto para a senha
  const [comLogin] = useState(() => Boolean(ultimoLogin()));
  // Senha lembrada (cifrada pelo servidor): o campo vem preenchido e o login manda o lembrete no lugar da senha
  const [lembrete, setLembrete] = useState(() => lembreteDe(ultimoLogin()));
  const [senha, setSenha] = useState(() => (lembrete ? SENHA_LEMBRADA : ''));
  const [manter, setManter] = useState(manterConectado);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(avisoInicial ?? null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  /** Filiais liberadas, quando o usuário tem mais de uma (o servidor pede a escolha) */
  const [filiais, setFiliais] = useState<{ id: string; nome: string }[] | null>(null);
  const [empresa, setEmpresa] = useState(() => {
    try {
      return localStorage.getItem(ULTIMA_FILIAL) ?? '';
    } catch {
      return '';
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailLimpo = usuarioEmail.trim().toLowerCase();

    if (!emailLimpo) {
      setErrorMessage('Informe o seu usuário ou e-mail.');
      return;
    }
    if (filiais && !empresa) {
      setErrorMessage('Escolha a empresa.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const data = await login({ email: emailLimpo, ...(lembrete ? { lembrete } : { senha }), empresa: filiais ? empresa : undefined });
      if (data.escolherEmpresa) {
        const lista = data.filiais ?? [];
        setFiliais(lista);
        if (!lista.some((f) => f.id === empresa)) setEmpresa('');
        setTimeout(() => document.getElementById('input-login-empresa')?.focus(), 0);
        return;
      }
      try {
        localStorage.setItem(ULTIMA_FILIAL, String(data.empresa.id));
      } catch {
        /* sem armazenamento: só não lembra a filial */
      }

      // Só guarda o usuário e a senha lembrada depois de um login válido
      escolherManter(manter);
      guardarLogin(emailLimpo);
      guardarLembrete(emailLimpo, data.lembrete);
      // Oferece ao navegador guardar o usuário e a senha (o login não recarrega a página, e sem isto o Chrome às vezes não pergunta)
      const Cred = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string; name?: string }) => Credential }).PasswordCredential;
      if (Cred && !lembrete) await navigator.credentials.store(new Cred({ id: emailLimpo, password: senha, name: data.usuario.nome })).catch(() => undefined);

      if (data.primeiroAcesso) {
        setInfoMessage(data.message || 'Senha cadastrada com sucesso via bcrypt.');
        setTimeout(() => onLoginSuccess(data.usuario, data.empresa, data.token, manter), 900);
        return;
      }

      onLoginSuccess(data.usuario, data.empresa, data.token, manter);
    } catch (err: any) {
      setErrorMessage(err.message || 'Não foi possível validar o acesso. Tente novamente.');
      // Senha lembrada recusada (trocada ou desta não vale mais): esquece e pede a digitada
      if (lembrete) {
        guardarLembrete(emailLimpo, null);
        setLembrete('');
        setSenha('');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /** Marca: ícone + nome, usada no painel esquerdo e, no celular, acima do formulário */
  const marca = (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 bg-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-rose-200/50 dark:shadow-none shrink-0">
        <Handshake className="w-5 h-5 text-white" />
      </div>
      <span className="text-sm font-black tracking-wider uppercase text-stone-800 dark:text-stone-100">BM-CRM</span>
    </div>
  );

  return (
    <div className="min-h-screen flex relative bg-white dark:bg-stone-900 text-stone-900 dark:text-white">
      {/* Painel esquerdo: identidade visual (oculto em telas pequenas) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col p-12 bg-white dark:bg-stone-950 isolate">
        {/* Pano de fundo: funil de vendas (contatos entram em cima, o negócio fechado sai embaixo) */}
        <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden">
          <svg
            viewBox="0 0 380 470"
            aria-hidden="true"
            className="absolute top-1/2 right-[6%] -translate-y-1/2 w-[min(440px,70%)] text-indigo-200 dark:text-indigo-400/25"
          >
            {/* Contatos chegando ao funil */}
            <g fill="currentColor">
              <circle cx="70" cy="22" r="9" opacity=".55" />
              <circle cx="128" cy="38" r="7" opacity=".4" />
              <circle cx="190" cy="16" r="10" opacity=".7" />
              <circle cx="252" cy="36" r="7" opacity=".45" />
              <circle cx="312" cy="20" r="9" opacity=".55" />
            </g>
            {/* Etapas do funil, cada vez mais estreitas */}
            <g fill="currentColor">
              <path d="M10 70 H370 L336 140 H44 Z" opacity=".45" />
              <path d="M50 152 H330 L298 222 H82 Z" opacity=".6" />
              <path d="M88 234 H292 L262 304 H118 Z" opacity=".75" />
              <path d="M124 316 H256 L230 386 H150 Z" opacity=".9" />
            </g>
            {/* Negócio fechado */}
            <circle cx="190" cy="432" r="26" fill="currentColor" />
            <path d="M178 432 l8 8 l16 -17" fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-stone-950" />
          </svg>
          <div className="absolute top-[15%] left-[10%] w-[280px] h-[280px] rounded-[40%] rotate-12 blur-3xl bg-indigo-100/70 dark:bg-indigo-500/10" />
          <div className="absolute bottom-[10%] right-[5%] w-[220px] h-[220px] rounded-[45%] -rotate-12 blur-2xl bg-blue-100/60 dark:bg-blue-500/10" />
        </div>

        {marca}

        <div className="flex-1 flex flex-col justify-center">
          <h1 className="text-6xl font-black leading-[0.95] tracking-tight text-stone-900 dark:text-white">
            CRM
          </h1>
          <p className="mt-4 text-sm font-medium max-w-xs text-stone-500 dark:text-stone-400">
            Funil de vendas, propostas, pedidos e campanhas em um só lugar.
          </p>
        </div>
      </div>

      {/* Painel direito: formulário de login */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 relative bg-stone-50 dark:bg-stone-900">
        {onToggleTheme && (
          <div className="absolute top-6 right-6 z-20">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        )}

        <div className="w-full max-w-md">
          {/* Marca no celular (o painel esquerdo fica oculto) */}
          <div className="flex lg:hidden mb-8">{marca}</div>

          <h2 className="text-3xl font-black tracking-tight text-stone-900 dark:text-white">Login</h2>
          <p className="text-sm font-medium mt-1.5 text-stone-500 dark:text-stone-400">
            Insira suas credenciais para acessar. No primeiro acesso, a senha digitada passa a ser a sua.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5 mt-8">
            <div>
              <label htmlFor="input-login-usuario" className="block text-[10px] font-bold uppercase tracking-widest ml-1 mb-1.5 text-stone-400 dark:text-stone-500">
                Usuário ou e-mail
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 dark:text-stone-500 pointer-events-none" />
                <input
                  id="input-login-usuario"
                  name="username"
                  type="text"
                  value={usuarioEmail}
                  autoFocus={!comLogin}
                  onChange={(e) => {
                    setUsuarioEmail(e.target.value);
                    // Outro usuário: a senha lembrada é só a dele
                    const l = lembreteDe(e.target.value);
                    setLembrete(l);
                    setSenha(l ? SENHA_LEMBRADA : '');
                    setErrorMessage(null);
                    // Outro usuário pode ter outras filiais: pergunta de novo
                    setFiliais(null);
                  }}
                  onFocus={(e) => e.target.select()}
                  placeholder="Usuário do ERP"
                  autoComplete="username"
                  required
                  className={`${INPUT_CLASS_LG} w-full pl-11`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="input-login-senha" className="block text-[10px] font-bold uppercase tracking-widest ml-1 mb-1.5 text-stone-400 dark:text-stone-500">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 dark:text-stone-500 pointer-events-none" />
                <input
                  id="input-login-senha"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => {
                    // Digitou: vale a senha digitada, não a lembrada
                    if (lembrete) {
                      setLembrete('');
                      setSenha(e.target.value.replace(SENHA_LEMBRADA, ''));
                    } else setSenha(e.target.value);
                    setErrorMessage(null);
                  }}
                  onFocus={(e) => e.target.select()}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  autoFocus={comLogin && !lembrete}
                  required
                  className={`${INPUT_CLASS_LG} w-full pl-11 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={Boolean(lembrete)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                  tabIndex={-1}
                  title={showPassword ? 'Esconder a senha' : 'Mostrar a senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {filiais && (
              <div>
                <label htmlFor="input-login-empresa" className="block text-[10px] font-bold uppercase tracking-widest ml-1 mb-1.5 text-stone-400 dark:text-stone-500">
                  Empresa
                </label>
                <div className="relative">
                  <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 dark:text-stone-500 pointer-events-none z-10" />
                  <select
                    id="input-login-empresa"
                    value={empresa}
                    onChange={(e) => {
                      setEmpresa(e.target.value);
                      setErrorMessage(null);
                    }}
                    required
                    className={`${INPUT_CLASS_LG} w-full pl-11`}
                  >
                    <option value="">Escolha a empresa</option>
                    {filiais.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <Toggle
              id="input-login-manter"
              checked={manter}
              onChange={setManter}
              label="Manter Conectado"
              title="Continua conectado ao fechar e reabrir o navegador, por até 30 dias ou até clicar em Sair. Não use em computador de outras pessoas."
            />

            <button
              id="btn-login-submit"
              type="submit"
              disabled={isLoading}
              // Usuário e senha lembrados: só falta clicar em Entrar
              autoFocus={Boolean(lembrete)}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-indigo-200 dark:shadow-none transition-all flex items-center justify-center gap-2 mt-2 group disabled:opacity-70 cursor-pointer"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span className="uppercase tracking-wide">Entrar</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center justify-between mt-8 pt-4 border-t border-stone-200 dark:border-stone-800 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
            <span>BM-CRM by BMsoft Sistemas</span>
            <span className="normal-case">v{__APP_VERSION__} • © {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>

      {/* Avisos do login: no canto inferior direito, por cima de tudo */}
      {(errorMessage || infoMessage) && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-[100] flex flex-col gap-2">
          {errorMessage && <AvisoErro mensagem={errorMessage} onFechar={() => setErrorMessage(null)} className="shadow-lg" />}
          {infoMessage && (
            <div role="status" className="p-3 rounded-lg shadow-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
