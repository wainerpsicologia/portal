/* ---------- Níveis da jornada do aluno ----------
   O nível diz até onde a pessoa chegou com a Wainer, pelo produto mais avançado que comprou (categoria do curso no CORA).
   O grau (★ a ★★★) conta a quantidade de produtos do tipo do nível. Cálculo no Supabase: cora_niveis / cora_niveis_resumo
   (supabase/sql/aluno_score_niveis.sql). Matrículas canceladas e transferências não contam; o nível nunca cai. */
const NIVEIS = [
  null,
  {n: 1, nome: "Primeiro contato", ic: "sparkle", compra: "Só a cortesia \"O Básico da TCC e TE\".", graus: ["sem graus"], prox: "Convidar para um evento ou oferecer uma extensão."},
  {n: 2, nome: "Eventos", ic: "cal", compra: "Congressos, jornadas, simpósios, Esquematize, workshops ou grupos de estudo.", graus: ["1 evento", "2 eventos", "3 ou mais"], prox: "Extensão ou Wainer Play do tema do evento."},
  {n: 3, nome: "Cursos online", ic: "book", compra: "Cursos de extensão, combos ou Wainer Play.", graus: ["1 curso", "2 a 4 cursos", "5 ou mais"], prox: "Uma Formação, de preferência a Formação em TE."},
  {n: 4, nome: "Em formação", ic: "educacional", compra: "Outras Formações (TCC, Raciocínio Clínico, Psicopatologia), Aperfeiçoamento ou Supervisão.", graus: ["1 formação", "2 formações", "3 ou mais"], prox: "Formação em TE ou a Pós da mesma abordagem."},
  {n: 5, nome: "Especialista", ic: "award", compra: "Pós-Graduação ou Especialização, sem a Formação em TE.", graus: ["1 pós", "2 pós", "3 ou mais"], prox: "Formação em TE, para chegar à Trilha completa."},
  {n: 6, nome: "Premium · Formação em TE", ic: "gem", compra: "Formação em Terapia do Esquema (Online ou Presencial), nosso produto mais premium.", graus: ["só a TE", "TE + 1 curso longo", "TE + 2 ou mais"], prox: "Avançado em TE, eventos VIP e a Pós."}
];
const estrelas = g => "★".repeat(g || 1);
const CARTEIRA = [["eventos", "Eventos", "cal", "edições"], ["cursos", "Cursos online", "book", "cursos"], ["formacoes", "Formações", "educacional", "outras formações"], ["pos", "Pós e Especialização", "award", "cursos"], ["te", "Formação em TE", "gem", "Premium"], ["cortesia", "Cortesia", "sparkle", "O Básico da TCC e TE"]];

async function telaJornada(m){
  const {data, error} = await sb.rpc("cora_niveis_resumo"); if(error) throw error;
  const por = {}; let total = 0, trilha = 0;
  (data || []).forEach(r => { (por[r.nivel] = por[r.nivel] || {t: 0, g: {}}); por[r.nivel].t += Number(r.qtd); por[r.nivel].g[r.grau] = Number(r.qtd); total += Number(r.qtd); trilha += Number(r.trilha); });
  const max = Math.max(1, ...Object.values(por).map(x => x.t));
  m.querySelector("h1 + p").textContent = "Até onde cada aluno já chegou com a Wainer, pelo produto mais avançado que comprou. " + num(total) + " alunos com matrícula válida.";
  m.innerHTML += '<div class="jn-escada">' + NIVEIS.slice(1).map(v => {
    const x = por[v.n] || {t: 0, g: {}}, top = v.n === 6;
    return '<section class="jn-nivel' + (top ? " top" : "") + '" style="--alt:' + (340 + v.n * 40) + 'px">'
      + '<div class="jn-cab"><span class="jn-ic">' + P.icon(v.ic) + '</span><span class="jn-tag">Nível ' + v.n + '</span></div>'
      + '<h2>' + esc(v.nome) + '</h2><p>' + esc(v.compra) + '</p>'
      + '<div class="jn-num"><b>' + num(x.t) + '</b><span>' + (total ? (x.t / total * 100).toFixed(1).replace(".", ",") : 0) + '%</span></div><i class="jn-bar"><em style="width:' + (x.t / max * 100) + '%"></em></i>'
      + '<div class="jn-graus"><span class="jn-rot">Grau por quantidade</span>' + (v.n === 1 ? '<div><span>sem graus</span><b>' + num(x.t) + '</b></div>' : v.graus.map((g, i) => '<div><span><b class="jn-est">' + estrelas(i + 1) + '</b> ' + esc(g) + '</span><b>' + num(x.g[i + 1] || 0) + '</b></div>').join("")) + '</div>'
      + '<div class="jn-prox"><span class="jn-rot">' + P.icon("target") + ' Próximo passo</span>' + esc(v.prox) + (top ? ' ' + num(trilha) + ' já têm a Trilha completa.' : '') + '</div></section>';
  }).join("") + '</div>'
  + '<div class="painel jn-regras"><h3>Regras</h3><ol>'
  + '<li>O nível conta o produto mais avançado de todas as matrículas, pela categoria do curso no CORA. O nível nunca cai: quem mostra como a pessoa está agora é o score.</li>'
  + '<li>O grau (★ a ★★★) conta a quantidade de produtos do tipo do nível. Evento conta por edição (cada Congresso é um); curso conta uma vez, mesmo com rematrícula.</li>'
  + '<li>Matrículas canceladas e transferências não contam. Trancadas, ativas e concluídas contam.</li>'
  + '<li>Nível 6 é exclusivo da Formação em TE (Online ou Presencial). No Nível 6, o grau conta os cursos longos além da TE (outras Formações, Pós ou Especialização). Selo Trilha completa: Formação em TE e mais Pós ou Especialização.</li>'
  + '<li>Lead que nunca comprou fica no Nível 0, só no Pipedrive e no RD.</li></ol></div>';
}
Object.assign(TELAS, {jornada: telaJornada});
