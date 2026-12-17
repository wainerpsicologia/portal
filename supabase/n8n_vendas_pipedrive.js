import { workflow, node, trigger, expr } from '@n8n/workflow-sdk';

const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.2,
  config: { name: 'A cada 10 minutos', parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 10 }] } } }
});

const ganhos = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Negócios ganhos (Pipedrive)',
    executeOnce: true,
    retryOnFail: true, maxTries: 3, waitBetweenTries: 3000,
    credentials: { pipedriveApi: { id: 'Hu5LJYiqrEoxCJiY', name: 'Pipedrive account' } },
    parameters: {
      method: 'GET', url: 'https://api.pipedrive.com/v1/deals',
      authentication: 'predefinedCredentialType', nodeCredentialType: 'pipedriveApi',
      sendQuery: true, specifyQuery: 'keypair',
      queryParameters: { parameters: [{ name: 'status', value: 'won' }, { name: 'sort', value: 'won_time DESC' }, { name: 'limit', value: '500' }] },
      options: { pagination: { pagination: {
        paginationMode: 'updateAParameterInEachRequest',
        parameters: { parameters: [{ type: 'qs', name: 'start', value: expr('{{ $response.body.additional_data.pagination.next_start }}') }] },
        paginationCompleteWhen: 'other',
        completeExpression: expr("{{ !$response.body.additional_data.pagination.more_items_in_collection || !$response.body.data || DateTime.fromSQL($response.body.data[$response.body.data.length - 1].won_time || '2000-01-01 00:00:00', { zone: 'utc' }) < $now.setZone('America/Sao_Paulo').minus({ months: 1 }).startOf('month').minus({ days: 1 }) }}"),
        limitPagesFetched: true, maxRequests: 10, requestInterval: 300
      } } }
    }
  }
});

const montar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar vendas',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `// Janela: do 1º dia do mês anterior até hoje (só os funis de vendas: 15 = comercial, 6 = site)
const TZ = 'America/Sao_Paulo';
const desde = DateTime.now().setZone(TZ).minus({ months: 1 }).startOf('month');
const K = { forma: '2cee6866a1552a8403f40c9a9f2b2ec3c62411af', parcelas: '187283491135517baa059acdeae3bc8f75f194c4', produto: '2b3a8ecce3154dd9ff18f2cb481e899b42099fb4', origem: '9f0ec1d6ce02d4536910bdd400ae9a216bb0fc1e', metodo: 'a6211a33852d725e35e9d5d321dfdc64ad8f5819' };
const FORMAS = { 640: 'Cartão parcelado (Asaas)', 641: 'Cartão recorrente (Asaas)', 642: 'Boleto (Omie.CASH)', 643: 'Pix (Omie.CASH)', 615: 'Cortesia', 223: 'Outro', 219: 'Boleto', 220: 'Link Recorrente', 221: 'PIX CNPJ', 222: 'Pagarme', 487: 'Asaas', 488: 'Cartão de Crédito Site' };
const iso = s => s ? DateTime.fromSQL(s, { zone: 'utc' }).toISO() : null;
const vistos = new Set(), itens = [];
for (const d of $input.all().flatMap(i => i.json.data || [])) {
  if (!d || vistos.has(d.id) || ![15, 6].includes(Number(d.pipeline_id)) || !d.won_time) continue;
  if (DateTime.fromSQL(d.won_time, { zone: 'utc' }) < desde.toUTC()) continue;
  vistos.add(d.id);
  const ids = String(d[K.forma] || '').split(',').map(x => x.trim()).filter(Boolean);
  const pessoa = d.person_id && typeof d.person_id === 'object' ? d.person_id : {};
  const email = (pessoa.email || []).map(e => e.value).filter(Boolean)[0] || null;
  const fone = (pessoa.phone || []).map(e => e.value).filter(Boolean)[0] || null;
  itens.push({
    deal_id: d.id, pipeline_id: d.pipeline_id, stage_id: d.stage_id, titulo: d.title, valor: d.value,
    owner_id: d.user_id && typeof d.user_id === 'object' ? d.user_id.id : d.user_id, owner_nome: d.owner_name || (d.user_id && d.user_id.name) || null,
    won_time: iso(d.won_time), add_time: iso(d.add_time), person_id: pessoa.value || null, pessoa: d.person_name || pessoa.name || null, email, telefone: fone,
    produto: d[K.produto] || null, forma: ids.map(x => FORMAS[x] || x).join(', ') || d[K.metodo] || null,
    parcelas: d[K.parcelas] ?? null, origem: d[K.origem] ?? null, cortesia: ids.includes('615')
  });
}
return [{ json: { p_itens: itens, p_desde: desde.toFormat('yyyy-MM-dd'), total: itens.length } }];`
    }
  }
});

const gravar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Gravar no Supabase',
    retryOnFail: true, maxTries: 3, waitBetweenTries: 3000,
    credentials: { supabaseApi: { id: 'bzEyyzPr2khhWaa8', name: 'Supabase account' } },
    parameters: {
      method: 'POST', url: 'https://udrkosneptkoidnxyqjx.supabase.co/rest/v1/rpc/vendas_pd_sincronizar',
      authentication: 'predefinedCredentialType', nodeCredentialType: 'supabaseApi',
      sendBody: true, contentType: 'json', specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ p_itens: $json.p_itens, p_desde: $json.p_desde }) }}'),
      options: {}
    }
  }
});

export default workflow('vendas-pipedrive', 'COMERCIAL · Vendas do Pipedrive → CORA Wainer (a cada 10 min)')
  .add(agenda)
  .to(ganhos)
  .to(montar)
  .to(gravar);
