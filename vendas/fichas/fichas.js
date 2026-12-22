/* Comercial › Fichas de inscrição: fichas recebidas pela página pública inscricao/ (tabela inscricao_fichas). */
"use strict";
(async () => {
const P = window.Portal, sb = P.sb, esc = P.esc, $ = id => document.getElementById(id);
const {data: {session}} = await sb.auth.getSession();
if(!session){ location.replace("../../?volta=" + encodeURIComponent("vendas/fichas/")); return; }
let eu = null; try{ eu = await P.eu(); }catch(_){}
const pode = eu && P.tem(eu.permissoes || [], "comercial.fichas");
if(!pode) $("main").innerHTML = '<p style="padding:24px">Você não tem acesso a esta página. Peça a quem administra o CORA Wainer.</p>';
P.shell({base: "../../", eu, setor: "comercial", pagina: "comercial.fichas"});
if(!pode) return;

const PIPE = "https://wainerpsicologiacognitiva.pipedrive.com/person/", N = 50;
const link = location.origin + location.pathname.replace(/vendas\/fichas\/.*$/, "inscricao/");
$("fi-link").href = link; $("fi-link").textContent = link.replace(/^https?:\/\//, "");
$("fi-copiar").onclick = async () => { const b = $("fi-copiar"); try{ await navigator.clipboard.writeText(link); b.textContent = "Link copiado"; }catch(_){ b.textContent = "Copie o link ao lado"; } setTimeout(() => b.textContent = "Copiar link", 2500); };

const SIT = {pendente: ["Na fila", ""], processando: ["Enviando", ""], gravada: ["No Pipedrive", "ok"], conferir: ["Conferir", "at"], erro: ["Não entrou no Pipedrive", "cr"]};
const st = s => '<span class="st ' + SIT[s][1] + '">' + SIT[s][0] + '</span>';
const quando = d => new Date(d).toLocaleString("pt-BR", {timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"});
const cpf = c => c ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : "";
const FIL = [["todas", "Todas"], ["atencao", "Precisam de atenção"]];
let filtro = "todas", linhas = [], vez = 0;

function chips(){ $("fi-filtros").innerHTML = FIL.map(([k, n]) => '<button type="button" class="chip" data-f="' + k + '" aria-pressed="' + (k === filtro) + '">' + n + '</button>').join(""); }
async function carregar(mais){
  const eu_ = ++vez, q = $("fi-q").value.trim().replace(/[,()%*\\"]/g, " ").trim(), dig = q.replace(/\D/g, "");
  let c = sb.from("inscricao_fichas").select("*").order("id", {ascending: false}).limit(N);
  if(mais && linhas.length) c = c.lt("id", linhas[linhas.length - 1].id);
  if(filtro === "atencao") c = c.in("situacao", ["conferir", "erro"]);
  if(q){ const o = ["nome.ilike.%" + q + "%", "email.ilike.%" + q + "%"]; if(dig.length >= 3) o.push("cpf.like.%" + dig + "%", "celular.like.%" + dig + "%"); c = c.or(o.join(",")); }
  const {data, error} = await c;
  if(eu_ !== vez) return;
  if(error){ $("fi-lista").innerHTML = '<p class="hint">Não foi possível carregar as fichas. Atualize a página.</p>'; return; }
  linhas = mais ? linhas.concat(data) : data;
  $("fi-mais").hidden = data.length < N;
  $("fi-lista").innerHTML = linhas.length ? linhas.map(f => '<button type="button" class="item" data-id="' + f.id + '"><span><b>' + esc(f.nome) + '</b><small>' + esc(f.formacao || "") + '</small></span><small class="ct">' + esc(f.email) + '<br>' + esc(f.celular) + '</small><small class="dt">' + quando(f.recebido_em) + '</small>' + st(f.situacao) + '</button>').join("")
    : '<p class="hint">' + (q || filtro !== "todas" ? "Nenhuma ficha encontrada." : "Nenhuma ficha recebida ainda. Copie o link acima e envie ao aluno.") + '</p>';
}
function abrir(f){
  const d = f.dados, sim = x => x ? "Aceito" : "Não aceito";
  const L = [["Nome social", d.nome_social], ["Nascimento", (d.nascimento || "").split("-").reverse().join("/")], ["CPF", d.sem_cpf ? "Estrangeiro(a), não tem CPF" : cpf(d.cpf)], [d.sem_cpf ? "Documento" : "RG", d.rg], ["Estado civil", d.estado_civil], ["Gênero", d.genero], ["E-mail", d.email], ["Celular", d.celular], ["Telefone fixo", d.telefone_fixo], ["Instagram", d.instagram], ["Escolaridade", d.escolaridade], ["Formação", d.formacao + (d.especifique ? ": " + d.especifique : "")], ["CRP", d.sem_crp ? "Ainda não recebeu" : d.crp], ["CRM", d.crm], ["Instituição de ensino", d.instituicao], ["Previsão de graduação", d.previsao_graduacao], ["Estado (CRP, CRM ou instituição)", d.estado_conselho],
    ["Endereço", [d.rua + ", " + d.numero, d.complemento, d.bairro, [d.cidade, d.uf].filter(Boolean).join(" - "), d.cep].filter(Boolean).join(", ")], ["Atendimento especial", d.atendimento_especial], ["Tratamento de dados", sim(d.aceite_dados)], ["Novidades por e-mail", sim(d.aceite_email)], ["Novidades por WhatsApp", sim(d.aceite_whatsapp)]];
  const av = (f.alertas || []).concat(f.erro ? [f.erro] : []);
  $("fi-dlg").innerHTML = '<h2 id="fi-dt">' + esc(f.nome) + '</h2><span class="hint">Recebida em ' + quando(f.recebido_em) + '</span> ' + st(f.situacao)
    + (av.length ? '<div class="av">' + av.map(esc).join("<br>") + '</div>' : "")
    + '<dl>' + L.filter(x => x[1]).map(x => '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>').join("") + '</dl><div class="acoes">'
    + (f.pessoa_id ? '<a class="btn primary" target="_blank" rel="noopener" href="' + PIPE + Number(f.pessoa_id) + '">Abrir no Pipedrive</a>' : "")
    + (["erro", "conferir"].includes(f.situacao) ? '<button type="button" class="btn" data-re="' + f.id + '">Enviar de novo ao Pipedrive</button>' : "")
    + '<button type="button" class="btn" data-fechar>Fechar</button></div>';
  $("fi-dlg").showModal();
}
$("fi-lista").onclick = e => { const b = e.target.closest("[data-id]"); if(b) abrir(linhas.find(x => x.id === Number(b.dataset.id))); };
$("fi-dlg").onclick = async e => {
  if(e.target === $("fi-dlg") || e.target.closest("[data-fechar]")){ $("fi-dlg").close(); return; }
  const r = e.target.closest("[data-re]"); if(!r) return;
  r.disabled = true; r.textContent = "Enviando…";
  const {error} = await sb.rpc("inscricao_reenviar", {p_id: Number(r.dataset.re)});
  if(error){ r.disabled = false; r.textContent = error.message; return; }
  $("fi-dlg").close(); carregar(); setTimeout(() => carregar(), 15000);
};
$("fi-filtros").onclick = e => { const b = e.target.closest("[data-f]"); if(!b) return; filtro = b.dataset.f; chips(); carregar(); };
let h; $("fi-q").oninput = () => { clearTimeout(h); h = setTimeout(() => carregar(), 300); };
$("fi-mais").onclick = () => carregar(true);
chips(); carregar();
})();
