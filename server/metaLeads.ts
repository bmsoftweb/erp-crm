import crypto from 'crypto';
import express, { Router, Request, Response } from 'express';
import { pool } from './db.js';
import { telefoneCadastro } from './chatbot.js';

/**
 * Leads dos formulários instantâneos da Meta (anúncios do Instagram/Facebook) caem direto em crm_leads, com origem 'meta'.
 *
 * A Meta chama /api/webhooks/meta-leads (assinatura do App no campo "leadgen" da página) só com o id do lead; os dados
 * (nome, e-mail, telefone e as respostas) vêm da Graph API com o token da página. Público: quem confere é a assinatura
 * X-Hub-Signature-256 (HMAC do corpo com o segredo do App), por isso a rota lê o corpo cru.
 *
 * .env: META_VERIFY_TOKEN (texto combinado no cadastro do webhook), META_APP_SECRET, META_PAGE_TOKEN e
 * META_LEADS_EMPRESA_ID (empresa que recebe os leads).
 */

// ponytail: uma página/empresa pelo .env; várias empresas com anúncios próprios → tabela page_id → empresa_id e token por empresa
const GRAPH = 'https://graph.facebook.com/v23.0';
export const ROTA_META_LEADS = '/api/webhooks/meta-leads';

/** Campos padrão do formulário; o resto (perguntas personalizadas) vai para a observação */
const PADRAO = ['full_name', 'first_name', 'last_name', 'email', 'phone_number'];

export function assinaturaValida(corpo: Buffer, assinatura: string, segredo: string): boolean {
  const esperado = 'sha256=' + crypto.createHmac('sha256', segredo).update(corpo).digest('hex');
  return assinatura.length === esperado.length && crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperado));
}

/** field_data da Graph API → colunas de crm_leads */
export function montarLead(lead: any) {
  const campos: Record<string, string> = {};
  for (const f of lead.field_data ?? []) campos[f.name] = (f.values ?? []).join(', ');
  const nome = campos.full_name || [campos.first_name, campos.last_name].filter(Boolean).join(' ') || 'Lead Meta';
  const digitos = (campos.phone_number || '').replace(/\D/g, '');
  const respostas = Object.entries(campos)
    .filter(([k]) => !PADRAO.includes(k))
    .map(([k, v]) => `${k.replace(/_/g, ' ').replace(/\?$/, '')}: ${v.replace(/_/g, ' ')}`);
  const origem = [lead.campaign_name && `Campanha: ${lead.campaign_name}`, lead.ad_name && `Anúncio: ${lead.ad_name}`].filter(Boolean);
  return {
    nome: nome.slice(0, 255),
    whatsapp: digitos ? telefoneCadastro(digitos.length <= 11 ? `55${digitos}` : digitos).slice(0, 30) : null,
    email: campos.email ? campos.email.slice(0, 255) : null,
    obs: ['Formulário instantâneo da Meta', ...origem, ...respostas].join('\n'),
  };
}

async function gravarLead(leadgenId: string) {
  const empresaId = process.env.META_LEADS_EMPRESA_ID;
  const r = await fetch(`${GRAPH}/${encodeURIComponent(leadgenId)}?fields=field_data,campaign_name,ad_name&access_token=${process.env.META_PAGE_TOKEN}`);
  const lead = await r.json();
  if (!r.ok) throw new Error(lead?.error?.message || `Graph API ${r.status}`);
  const l = montarLead(lead);
  // A Meta reenvia o aviso quando não recebe 200 a tempo: o mesmo contato ainda não convertido não entra duas vezes
  const [ja] = await pool.query<any[]>(
    'SELECT id FROM crm_leads WHERE empresa_id = ? AND pessoa_id IS NULL AND ((whatsapp IS NOT NULL AND whatsapp = ?) OR (email IS NOT NULL AND email = ?)) LIMIT 1',
    [empresaId, l.whatsapp, l.email],
  );
  if (ja.length) return;
  await pool.query("INSERT INTO crm_leads (empresa_id, origem, nome, whatsapp, email, obs) VALUES (?, 'meta', ?, ?, ?, ?)", [empresaId, l.nome, l.whatsapp, l.email, l.obs]);
}

export function createMetaLeadsRouter(): Router {
  const router = Router();

  // Cadastro do webhook no App da Meta: devolve o desafio se o token combinado bater
  router.get(ROTA_META_LEADS, (req: Request, res: Response) => {
    const ok = req.query['hub.mode'] === 'subscribe' && !!process.env.META_VERIFY_TOKEN && req.query['hub.verify_token'] === process.env.META_VERIFY_TOKEN;
    if (!ok) return res.sendStatus(403);
    res.send(String(req.query['hub.challenge'] ?? ''));
  });

  // Aviso de lead novo. Processa antes de responder (na Vercel a função congela depois)
  router.post(ROTA_META_LEADS, express.raw({ type: '*/*', limit: '1mb' }), async (req: Request, res: Response) => {
    const segredo = process.env.META_APP_SECRET;
    const corpo: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!segredo || !assinaturaValida(corpo, String(req.header('x-hub-signature-256') || ''), segredo)) return res.sendStatus(401);
    try {
      const aviso = JSON.parse(corpo.toString('utf8'));
      for (const e of aviso.entry ?? [])
        for (const c of e.changes ?? []) if (c.field === 'leadgen' && c.value?.leadgen_id) await gravarLead(String(c.value.leadgen_id));
      res.json({ ok: true });
    } catch (err: any) {
      console.error(`Meta leads: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
