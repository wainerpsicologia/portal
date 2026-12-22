/* Desenha, confere e lê os campos de um formulário. Usado em formulario/ (público), clinica/cadastro/ (perguntas extras)
   e na prévia de Configurações › Formulários. A conferência que vale é a do banco (form_responder). */
(function(){
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const so = s => String(s || "").replace(/\D/g, "");
const UFS = "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
const MASK = {
  cpf: v => so(v).slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"),
  cep: v => so(v).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"),
  telefone: v => {
    if(/^\s*\+/.test(v) && !/^\s*\+55/.test(v)) return "+" + so(v).slice(0, 15);
    let d = so(v); if(/^\s*\+55/.test(v)){ if(d.length < 5) return "+" + d; d = d.slice(2); }
    d = d.slice(0, 11);
    if(d.length < 3) return d;
    const corte = d.length > 10 ? 7 : 6;
    return "(" + d.slice(0, 2) + ") " + d.slice(2, corte) + (d.length > corte ? "-" + d.slice(corte) : "");
  }
};
function cpfOk(c){ c = so(c); if(!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  for(const n of [9, 10]){ let s = 0; for(let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if((s * 10) % 11 % 10 !== +c[n]) return false; } return true; }

function montar(raiz, campos, pre){
  pre = pre || "fw";
  const id = c => pre + "-" + c.id, nome = c => pre + "_" + c.id;
  raiz.classList.add("fw-g");
  raiz.innerHTML = campos.map(c => {
    const dica = c.ajuda ? '<small id="' + id(c) + '-d">' + esc(c.ajuda) + '</small>' : "";
    if(c.tipo === "secao") return '<h2 class="fw-sec">' + esc(c.rotulo) + dica + '</h2>';
    const rot = esc(c.rotulo) + (c.obrigatorio ? "" : ' <span class="fw-opc">(opcional)</span>');
    const at = ' id="' + id(c) + '" name="' + nome(c) + '"' + (c.obrigatorio ? ' aria-required="true"' : '') + ' aria-describedby="' + (c.ajuda ? id(c) + '-d ' : '') + id(c) + '-e"';
    const erro = '<span class="fw-erro" id="' + id(c) + '-e" hidden></span>';
    const cls = 'class="fw-c' + (c.meia ? ' meia' : '') + '" data-c="' + esc(c.id) + '"';
    const ops = c.tipo === "sim_nao" ? ["Sim", "Não"] : (c.opcoes || []);
    if(c.tipo === "sim_nao" || c.tipo === "multipla")
      return '<fieldset ' + cls + '><legend>' + rot + '</legend>' + dica + '<div class="fw-ops">' + ops.map(o => '<label><input type="' + (c.tipo === "multipla" ? "checkbox" : "radio") + '" name="' + nome(c) + '" value="' + esc(o) + '">' + esc(o) + '</label>').join("") + '</div>' + erro + '</fieldset>';
    let el;
    if(c.tipo === "escolha" || c.tipo === "uf") el = '<select' + at + '><option value="">Escolha</option>' + (c.tipo === "uf" ? UFS : ops).map(o => '<option>' + esc(o) + '</option>').join("") + '</select>';
    else if(c.tipo === "texto_longo") el = '<textarea' + at + ' maxlength="4000"></textarea>';
    else el = '<input' + at + ({
      cpf: ' inputmode="numeric" autocomplete="off" placeholder="000.000.000-00"', cep: ' inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"',
      telefone: ' type="tel" autocomplete="tel" placeholder="(51) 99999-9999"', email: ' type="email" autocomplete="email" maxlength="200"', data: ' type="date" min="1900-01-01" max="2100-12-31"'
    }[c.tipo] || ' maxlength="300"') + '>';
    return '<div ' + cls + '><label for="' + id(c) + '">' + rot + '</label>' + el + dica + erro + '</div>';
  }).join("");

  const cx = c => raiz.querySelector('[data-c="' + c.id + '"]');
  const val = c => {
    const b = cx(c); if(!b) return "";
    if(c.tipo === "multipla") return [...b.querySelectorAll("input:checked")].map(i => i.value);
    if(c.tipo === "sim_nao") return (b.querySelector("input:checked") || {}).value || "";
    return b.querySelector("input,select,textarea").value.trim();
  };
  const vazio = v => Array.isArray(v) ? !v.length : !v;
  function visiveis(){
    const vistos = {};
    return campos.filter(c => {
      if(c.tipo === "secao") return false;
      const se = c.se && c.se.campo ? c.se : null;
      const ok = !se || [].concat(vistos[se.campo] === undefined ? [] : vistos[se.campo]).some(v => (se.valores || []).includes(v));
      if(ok) vistos[c.id] = val(c);
      cx(c).hidden = !ok; return ok;
    });
  }
  function erro(c, msg){
    const e = document.getElementById(id(c) + "-e"), a = cx(c).querySelector("input,select,textarea");
    e.textContent = msg || ""; e.hidden = !msg; if(msg) a.setAttribute("aria-invalid", "true"); else a.removeAttribute("aria-invalid");
  }
  function problema(c){
    const v = val(c);
    if(vazio(v)) return c.obrigatorio ? (["escolha", "uf", "sim_nao", "multipla"].includes(c.tipo) ? "Escolha uma opção." : "Preencha este campo.") : "";
    if(c.tipo === "cpf" && !cpfOk(v)) return "Confira os números do CPF.";
    if(c.tipo === "cep" && so(v).length !== 8) return "O CEP tem 8 números.";
    if(c.tipo === "telefone"){ const n = so(v).length; if(/^\+/.test(v) ? n < 8 : n < 10) return "Informe o número com DDD."; }
    if(c.tipo === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return "Confira o e-mail.";
    return "";
  }
  raiz.addEventListener("input", e => {
    const b = e.target.closest("[data-c]"); if(!b) return;
    const c = campos.find(x => x.id === b.dataset.c);
    if(MASK[c.tipo]) { const fim = e.target.selectionStart === e.target.value.length; if(fim) e.target.value = MASK[c.tipo](e.target.value); }
    if(!document.getElementById(id(c) + "-e").hidden) erro(c, problema(c));
    visiveis();
    if(c.tipo === "cep" && c.end && so(e.target.value).length === 8) buscarCep(so(e.target.value));
  });
  raiz.addEventListener("focusout", e => { const b = e.target.closest("[data-c]"); if(!b) return; const c = campos.find(x => x.id === b.dataset.c); if(MASK[c.tipo]) e.target.value = MASK[c.tipo](e.target.value); if(!vazio(val(c)) && e.target.matches("input,textarea")) erro(c, problema(c)); });
  async function buscarCep(cep){
    try{
      const j = await (await fetch("https://viacep.com.br/ws/" + cep + "/json/")).json(); if(j.erro) return;
      const por = (k, v, forca) => { const c = campos.find(x => x.end === k); if(!c || !v) return; const el = cx(c).querySelector("input,select"); if(forca || !el.value){ el.value = v; erro(c, ""); } };
      por("rua", j.logradouro); por("bairro", j.bairro); por("cidade", j.localidade, true); por("uf", j.uf, true);
      const n = campos.find(x => x.end === "numero"); if(n && j.logradouro) cx(n).querySelector("input").focus();
    }catch(_){}
  }
  visiveis();
  return {
    conferir(){ let prim = null; visiveis().forEach(c => { const m = problema(c); erro(c, m); if(m && !prim) prim = c; }); if(prim) cx(prim).querySelector("input,select,textarea").focus(); return !prim; },
    ler(){ const d = {}; visiveis().forEach(c => { const v = val(c); if(!vazio(v)) d[c.id] = v; }); return d; },
    lerRotulos(){ const d = {}; visiveis().forEach(c => { const v = val(c); if(!vazio(v)) d[c.rotulo] = Array.isArray(v) ? v.join(", ") : v; }); return d; }
  };
}
window.FormCampos = {montar, esc};
})();
