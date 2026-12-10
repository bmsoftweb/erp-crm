import assert from 'node:assert';
import crypto from 'crypto';
import { assinaturaValida, montarLead } from './metaLeads.js';

// Lead como a Graph API devolve (formulário do BM-Odonto)
const l = montarLead({
  campaign_name: 'BM-Odonto – Leads Instagram',
  ad_name: 'Feed',
  field_data: [
    { name: 'full_name', values: ['Ana Souza'] },
    { name: 'email', values: ['ana@clinica.com.br'] },
    { name: 'phone_number', values: ['+5547999998888'] },
    { name: 'quantos_dentistas_atendem_na_clínica?', values: ['2_a_3'] },
  ],
});
assert.strictEqual(l.nome, 'Ana Souza');
assert.strictEqual(l.whatsapp, '(47) 99999-8888');
assert.strictEqual(l.email, 'ana@clinica.com.br');
assert.ok(l.obs.includes('Campanha: BM-Odonto – Leads Instagram'));
assert.ok(l.obs.includes('quantos dentistas atendem na clínica: 2 a 3'));

// Telefone sem o 55 e lead sem nome
const s = montarLead({ field_data: [{ name: 'phone_number', values: ['47 99999-8888'] }] });
assert.strictEqual(s.whatsapp, '(47) 99999-8888');
assert.strictEqual(s.nome, 'Lead Meta');

// Assinatura do aviso
const corpo = Buffer.from('{"entry":[]}');
const ass = 'sha256=' + crypto.createHmac('sha256', 'seg').update(corpo).digest('hex');
assert.ok(assinaturaValida(corpo, ass, 'seg'));
assert.ok(!assinaturaValida(corpo, ass, 'outro'));
assert.ok(!assinaturaValida(corpo, '', 'seg'));

console.log('metaLeads: ok');
