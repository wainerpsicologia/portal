/* Ficha de inscrição pública (sem login). Substitui a "FICHA DE INSCRIÇÃO" do Jotform.
   Envia pela RPC inscricao_enviar, que confere tudo de novo no banco. */
(function(){
"use strict";
const C = window.PORTAL_CONFIG;
let sb = null;
const cliente = () => sb || (sb = supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth: {persistSession: false, autoRefreshToken: false}}));
const $ = id => document.getElementById(id);
const f = $("f"), erro = $("erro"), btn = $("enviar");
const so = s => String(s || "").replace(/\D/g, "");

/* ---------- opções geradas ---------- */
"AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ").forEach(u => f.estado_conselho.add(new Option(u, u)));
{ const h = new Date(); let a = h.getFullYear(), s = h.getMonth() < 6 ? 1 : 2; // do semestre atual até 2034/2
  while(a <= 2034){ f.previsao_graduacao.add(new Option(a + "/" + s, a + "/" + s)); if(s === 2){ a++; s = 1; } else s = 2; } }

/* ---------- máscaras ---------- */
const tel = d => { d = d.slice(0, 11); if(d.length < 3) return d ? "(" + d : ""; const n = d.slice(2), c = n.length > 8 ? 5 : 4; return "(" + d.slice(0, 2) + ") " + n.slice(0, c) + (n.length > c ? "-" + n.slice(c) : ""); };
const MASK = {
  cpf: v => so(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"),
  cep: v => so(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"),
  crp: v => so(v).slice(0, 8).replace(/(\d{2})(\d)/, "$1/$2"),
  rg: v => v.toUpperCase().replace(/[^0-9A-Z.\-\/ ]/g, "").slice(0, 20),
  cel: v => { let d = so(v); if(!d) return v.trim() ? "+" : "";
    if(!v.trim().startsWith("+") && !d.startsWith("55")) d = "55" + d;           // digitou só o DDD
    else if(!v.trim().startsWith("+") && (d.length === 10 || d.length === 11)) d = "55" + d; // DDD 55
    return d.startsWith("55") ? "+55 " + tel(d.slice(2, 13)) : "+" + d.slice(0, 15); },
  insta: v => { const s = v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/[\/?].*$/, "").replace(/^@+/, "").replace(/\s/g, ""); return s ? "@" + s : ""; }
};
MASK.data = v => { const d = so(v).slice(0, 8); return d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : ""); };
f.querySelectorAll("[data-mask]").forEach(i => {
  const m = i.dataset.mask;
  i.addEventListener(m === "insta" ? "change" : "input", ev => {
    // mantém o cursor no lugar quando a pessoa corrige um número no meio
    const fim = i.selectionStart === i.value.length, antes = so(i.value.slice(0, i.selectionStart)).length;
    if(m === "cel" && ev.inputType === "deleteContentBackward"){ if(fim && (/[)\s-]$/.test(i.value) || so(i.value).length <= 2)) return; }
    i.value = MASK[m](i.value);
    if(!fim && m !== "rg" && m !== "insta"){ let p = 0, n = 0; while(p < i.value.length && n < antes){ if(/\d/.test(i.value[p])) n++; p++; } i.setSelectionRange(p, p); }
  });
});

// o celular já começa com +55: o cursor vai sempre para depois dele
["focus", "click", "keyup"].forEach(e => f.celular.addEventListener(e, () => setTimeout(() => { const i = f.celular, n = i.value.startsWith("+55 ") ? 4 : i.value.startsWith("+") ? 1 : 0;
  if(i.selectionStart === i.selectionEnd && i.selectionStart < n && document.activeElement === i) i.setSelectionRange(i.value.length, i.value.length); }, 0)));

function cpfOk(c){ c = so(c); if(!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  for(const n of [9, 10]){ let s = 0; for(let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if((s * 10) % 11 % 10 !== +c[n]) return false; }
  return true; }
function dataIso(v){ const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if(!m) return ""; const iso = m[3] + "-" + m[2] + "-" + m[1], d = new Date(iso + "T12:00:00Z"); return isNaN(d) || d.toISOString().slice(0, 10) !== iso ? "" : iso; }
function idade(iso){ const [a, m, d] = iso.split("-").map(Number), h = new Date(); let r = h.getFullYear() - a; if(h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) r--; return r; }

/* ---------- mostrar conforme a formação (mesmas regras do Jotform) ---------- */
const tipo = () => { const v = f.formacao.value; return /^Psicólogo/.test(v) ? "crp" : v === "Psiquiatria" ? "crm" : /^Estudante/.test(v) ? "estudante" : v === "Outros" ? "outros" : ""; };
const pedeUf = () => ["crp", "crm", "estudante"].includes(tipo()) && !(tipo() === "crp" && f.sem_crp.checked);
function formacao(){
  const t = tipo();
  f.querySelectorAll("[data-se]").forEach(l => { l.hidden = l.dataset.se !== t; });
  if(t === "crp" && f.sem_crp.checked) $("l-crp").hidden = true;
  $("l-uf").hidden = !pedeUf();
  $("uf-t").textContent = t === "crm" ? "Estado do CRM" : t === "estudante" ? "Estado da instituição de ensino" : "Estado do CRP";
}
f.formacao.addEventListener("change", formacao); f.sem_crp.addEventListener("change", formacao);

/* ---------- estrangeiro sem CPF: some o CPF; o endereço continua no Brasil (faturamento) ---------- */
f.sem_cpf.addEventListener("change", () => {
  const x = f.sem_cpf.checked; $("l-cpf").hidden = x; if(x) f.cpf.value = "";
  $("l-rg").hidden = !x; if(!x) f.rg.value = ""; limpar();
});
f.celular.addEventListener("input", () => { const c = so(f.celular.value);
  $("cel-dica").textContent = c.length > 7 && !c.startsWith("55") ? "Número de outro país. Se for do Brasil, comece com +55 e o DDD." : "Com DDI e DDD. Número de outro país: troque o +55 pelo código dele."; });

/* ---------- CEP ---------- */
let cepLido = "", cepErro = false;
f.cep.addEventListener("input", async () => {
  const c = so(f.cep.value); if(c === cepLido) return;
  cepErro = false; cepLido = ""; f.cidade.readOnly = f.uf.readOnly = false;
  if(c.length !== 8) return;
  try{
    const r = await fetch("https://viacep.com.br/ws/" + c + "/json/"), j = await r.json();
    if(so(f.cep.value) !== c) return;
    if(j.erro){ cepErro = true; falha(f.cep, "Este CEP não existe nos Correios. Confira os números."); return; }
    limpar(); cepLido = c;
    if(j.logradouro) f.rua.value = j.logradouro;
    if(j.bairro) f.bairro.value = j.bairro;
    if(j.localidade){ f.cidade.value = j.localidade; f.cidade.readOnly = true; }
    if(j.uf){ f.uf.value = j.uf; f.uf.readOnly = true; }
    (f.rua.value ? f.numero : f.rua).focus();
  }catch(e){} // Correios fora do ar: a pessoa preenche à mão e a ficha chega com aviso para conferir
});

/* ---------- convite para atualizar o cadastro (?atualizar=<código>, tabela cad_convites) ---------- */
const CONVITE = (new URLSearchParams(location.search).get("atualizar") || "").toLowerCase();
const ATUALIZA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(CONVITE);
const textosAtualiza = () => { if(!ATUALIZA) return;
  $("tit").textContent = "Atualize o seu cadastro";
  $("intro").textContent = "Precisamos dos seus dados completos e atualizados (CPF e endereço) para emitir notas fiscais e manter o seu cadastro de aluno em dia. Preencha a ficha abaixo: leva poucos minutos.";
  $("final").textContent = "Obrigado! Seu cadastro foi atualizado.";
  btn.textContent = "Atualizar cadastro"; document.title = "Atualize o seu cadastro · Wainer"; };
textosAtualiza();

/* ---------- textos, pausa e perguntas extras (Configurações gerais › Formulários) ---------- */
let extras = null;
(async () => { try{
  const {data: F} = await cliente().rpc("form_publico", {p_slug: "ficha-de-inscricao"}); if(!F) return;
  if(F.estado !== "ok"){ f.hidden = true; $("feito").innerHTML = "<h2>Ficha em pausa</h2><p>Esta ficha não está recebendo inscrições agora. Fale com a nossa equipe.</p>"; $("feito").hidden = false; return; }
  [["tit", F.titulo], ["intro", F.intro], ["final", F.mensagem_final]].forEach(([i, t]) => { if(t) $(i).textContent = t; });
  textosAtualiza();
  if(!ATUALIZA && (F.campos || []).length){ $("extras").hidden = false; extras = FormCampos.montar($("extras"), F.campos, "ex"); }
}catch(e){} })(); // sem resposta do banco, a ficha segue com os textos da página

/* ---------- conferência ---------- */
function limpar(){ f.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid")); erro.hidden = true; }
function falha(campo, msg){ erro.textContent = msg; erro.hidden = false;
  if(campo){ campo.setAttribute("aria-invalid", "true"); (campo.matches("input,select,textarea") ? campo : campo.querySelector("input")).focus(); } return false; }
f.addEventListener("input", ev => { const c = ev.target.closest("[aria-invalid]"); if(c){ c.removeAttribute("aria-invalid"); erro.hidden = true; } });
const v = n => f[n].value.trim();
function conferir1(){
  limpar();
  if(v("primeiro_nome").length < 2) return falha(f.primeiro_nome, "Informe o primeiro nome.");
  if(v("sobrenome").length < 2) return falha(f.sobrenome, "Informe o sobrenome completo.");
  const n = dataIso(v("nascimento")); if(!n || n < "1900") return falha(f.nascimento, "Confira a data de nascimento.");
  if(idade(n) < 18) return falha(f.nascimento, "A inscrição é para maiores de 18 anos. Confira a data de nascimento.");
  if(!f.sem_cpf.checked && !cpfOk(v("cpf"))) return falha(f.cpf, "Confira o CPF.");
  if(f.sem_cpf.checked && !v("rg")) return falha(f.rg, "Informe o passaporte, RNE ou outro documento.");
  if(!v("genero")) return falha(f.genero, "Escolha o gênero.");
  if(!v("estado_civil")) return falha($("op-ec"), "Escolha o estado civil.");
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) return falha(f.email, "Confira o e-mail.");
  const c = so(v("celular"));
  if(c.startsWith("55") ? c.length < 12 : c.length < 8) return falha(f.celular, "Confira o celular, com DDI e DDD.");
  if(!v("escolaridade")) return falha(f.escolaridade, "Escolha o nível de escolaridade.");
  if(!v("formacao")) return falha(f.formacao, "Escolha a formação.");
  const t = tipo();
  if(t === "crp" && !f.sem_crp.checked && so(v("crp")).length < 4) return falha(f.crp, "Confira o CRP.");
  if(t === "crm" && !v("crm")) return falha(f.crm, "Informe o CRM.");
  if(t === "estudante" && !v("instituicao")) return falha(f.instituicao, "Informe a instituição de ensino.");
  if(t === "estudante" && !v("previsao_graduacao")) return falha(f.previsao_graduacao, "Escolha a previsão de graduação.");
  if(t === "outros" && !v("especifique")) return falha(f.especifique, "Especifique a sua formação.");
  if(pedeUf() && !v("estado_conselho")) return falha(f.estado_conselho, "Escolha o estado.");
  return true;
}
function conferir2(){
  limpar();
  if(so(v("cep")).length !== 8) return falha(f.cep, "Confira o CEP."); if(cepErro) return falha(f.cep, "Este CEP não existe nos Correios. Confira os números.");
  if(!v("rua")) return falha(f.rua, "Informe a rua.");
  if(!v("numero")) return falha(f.numero, "Informe o número. Se não tiver, escreva S/N.");
  if(!v("bairro")) return falha(f.bairro, "Informe o bairro.");
  if(!v("cidade")) return falha(f.cidade, "Informe a cidade.");
  if(!/^[A-Za-z]{2}$/.test(v("uf"))) return falha(f.uf, "Informe a UF (ex.: RS).");
  if(extras && !extras.conferir()) return falha(null, "Confira os campos marcados.");
  if(!f.aceite_dados.checked) return falha(f.aceite_dados, "Marque o termo de aceite do tratamento de dados para enviar.");
  return true;
}
function passo(n){ $("passo1").hidden = n !== 1; $("passo2").hidden = n !== 2; $("ps1").classList.toggle("on", n === 1); $("ps2").classList.toggle("on", n === 2); limpar(); window.scrollTo({top: 0}); }
$("proximo").addEventListener("click", () => { if(conferir1()) passo(2); });
$("voltar").addEventListener("click", () => passo(1));

f.addEventListener("submit", async ev => {
  ev.preventDefault();
  if(!$("passo1").hidden){ if(conferir1()) passo(2); return; }
  if(!conferir1()){ const m = erro.textContent; passo(1); conferir1(); erro.textContent = m; return; }
  if(!conferir2()) return;
  const d = {};
  for(const n of ["primeiro_nome","sobrenome","nome_social","rg","genero","estado_civil","email","instagram","escolaridade","formacao","rua","numero","complemento","bairro","cidade","uf","cep","atendimento_especial","site"]) d[n] = v(n);
  const t = tipo();
  Object.assign(d, {nascimento: dataIso(v("nascimento")), cpf: so(v("cpf")), sem_cpf: f.sem_cpf.checked, celular: so(v("celular")),
    crp: t === "crp" && !f.sem_crp.checked ? v("crp") : "", sem_crp: t === "crp" && f.sem_crp.checked, crm: t === "crm" ? v("crm") : "",
    instituicao: t === "estudante" ? v("instituicao") : "", previsao_graduacao: t === "estudante" ? v("previsao_graduacao") : "",
    especifique: t === "outros" ? v("especifique") : "", estado_conselho: pedeUf() ? v("estado_conselho") : "",
    cep_conferido: cepLido === so(v("cep")),
    aceite_dados: f.aceite_dados.checked, aceite_email: f.aceite_email.checked, aceite_whatsapp: f.aceite_whatsapp.checked});
  if(extras) d.extras = extras.lerRotulos();
  if(ATUALIZA) d.convite = CONVITE;
  btn.disabled = true; btn.textContent = "Enviando…";
  let error; try{ ({error} = await cliente().rpc("inscricao_enviar", {d})); }catch(e){ error = e; }
  btn.disabled = false; btn.textContent = ATUALIZA ? "Atualizar cadastro" : "Enviar inscrição";
  if(error){ falha(null, error.code === "P0001" ? error.message : "Não foi possível enviar agora. Seus dados continuam aqui: tente de novo."); return; }
  f.hidden = true; $("feito").hidden = false; window.scrollTo({top: 0, behavior: "smooth"});
});
formacao();
})();
