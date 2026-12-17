/* =========================================================================
   Administrador · Torneo Suma 12
   ========================================================================= */
const CLAVE_ADMIN = "suma12";   // cámbiala aquí si quieres otra clave
UI.mode = "admin";
firebase.initializeApp(FIREBASE_CONFIG);
const db = firebase.database();
let TAB = "fixture", seeding = false, pending = false, reconc = false, primera = true;

/* ---------- Acceso ---------- */
function abrirGate(){
  const g = document.getElementById("gate");
  let ok = false; try { ok = localStorage.getItem("suma12-admin") === CLAVE_ADMIN; } catch(e){}
  g.style.display = ok ? "none" : "flex";
  document.getElementById("gate-btn").onclick = () => {
    const v = document.getElementById("gate-pw").value;
    if(v === CLAVE_ADMIN){ try { localStorage.setItem("suma12-admin", v); } catch(e){} g.style.display = "none"; }
    else document.getElementById("gate-err").textContent = "Clave incorrecta.";
  };
  document.getElementById("gate-pw").onkeydown = e => { if(e.key === "Enter") document.getElementById("gate-btn").click(); };
}
abrirGate();

/* ---------- Datos ---------- */
const gamesCfg = () => S.cfg.games == null ? 0 : +S.cfg.games;
/* Fixture inicial verificado (sorteo fijo con las restricciones). Se puede volver a sortear en Ajustes. */
const FIXTURE_INICIAL = {"grupos":{"A":[8,1,4],"B":[2,6,7],"C":[3,5,9,14],"D":[10,11,12,13]},"partidos":{"gD1":{"fase":"grupo","g":"D","ronda":"Grupo D","a":10,"b":11,"hora":"16:25","cancha":1,"numero":4,"sa":null,"sb":null,"locked":false,"live":false},"gD6":{"fase":"grupo","g":"D","ronda":"Grupo D","a":12,"b":13,"hora":"16:25","cancha":0,"numero":3,"sa":null,"sb":null,"locked":false,"live":false},"gD3":{"fase":"grupo","g":"D","ronda":"Grupo D","a":10,"b":13,"hora":"17:15","cancha":1,"numero":8,"sa":null,"sb":null,"locked":false,"live":false},"gD4":{"fase":"grupo","g":"D","ronda":"Grupo D","a":11,"b":12,"hora":"16:00","cancha":1,"numero":2,"sa":null,"sb":null,"locked":false,"live":false},"gA3":{"fase":"grupo","g":"A","ronda":"Grupo A","a":1,"b":4,"hora":"17:40","cancha":0,"numero":9,"sa":null,"sb":null,"locked":false,"live":false},"gB3":{"fase":"grupo","g":"B","ronda":"Grupo B","a":6,"b":7,"hora":"18:05","cancha":1,"numero":12,"sa":null,"sb":null,"locked":false,"live":false},"gD5":{"fase":"grupo","g":"D","ronda":"Grupo D","a":11,"b":13,"hora":"18:05","cancha":0,"numero":11,"sa":null,"sb":null,"locked":false,"live":false},"gA1":{"fase":"grupo","g":"A","ronda":"Grupo A","a":8,"b":1,"hora":"18:30","cancha":0,"numero":13,"sa":null,"sb":null,"locked":false,"live":false},"gD2":{"fase":"grupo","g":"D","ronda":"Grupo D","a":10,"b":12,"hora":"18:30","cancha":1,"numero":14,"sa":null,"sb":null,"locked":false,"live":false},"gB2":{"fase":"grupo","g":"B","ronda":"Grupo B","a":2,"b":7,"hora":"19:00","cancha":1,"numero":16,"sa":null,"sb":null,"locked":false,"live":false},"gA2":{"fase":"grupo","g":"A","ronda":"Grupo A","a":8,"b":4,"hora":"19:25","cancha":0,"numero":17,"sa":null,"sb":null,"locked":false,"live":false},"gB1":{"fase":"grupo","g":"B","ronda":"Grupo B","a":2,"b":6,"hora":"19:25","cancha":1,"numero":18,"sa":null,"sb":null,"locked":false,"live":false},"q1":{"fase":"cuartos","ronda":"Cuartos","rn":1,"a":null,"b":null,"hora":"19:50","cancha":0,"numero":19,"sa":null,"sb":null,"locked":false,"live":false},"q2":{"fase":"cuartos","ronda":"Cuartos","rn":2,"a":null,"b":null,"hora":"19:50","cancha":1,"numero":20,"sa":null,"sb":null,"locked":false,"live":false},"q3":{"fase":"cuartos","ronda":"Cuartos","rn":3,"a":null,"b":null,"hora":"20:15","cancha":0,"numero":21,"sa":null,"sb":null,"locked":false,"live":false},"q4":{"fase":"cuartos","ronda":"Cuartos","rn":4,"a":null,"b":null,"hora":"20:15","cancha":1,"numero":22,"sa":null,"sb":null,"locked":false,"live":false},"s1":{"fase":"semi","ronda":"Semifinal","rn":1,"a":null,"b":null,"hora":"20:40","cancha":0,"numero":23,"sa":null,"sb":null,"locked":false,"live":false},"s2":{"fase":"semi","ronda":"Semifinal","rn":2,"a":null,"b":null,"hora":"20:40","cancha":1,"numero":24,"sa":null,"sb":null,"locked":false,"live":false},"f":{"fase":"final","ronda":"Final","rn":1,"a":null,"b":null,"hora":"21:05","cancha":0,"numero":25,"sa":null,"sb":null,"locked":false,"live":false},"gC1":{"fase":"grupo","g":"C","ronda":"Grupo C","a":3,"b":5,"hora":"16:50","cancha":0,"numero":5,"sa":null,"sb":null,"locked":false,"live":false},"gC2":{"fase":"grupo","g":"C","ronda":"Grupo C","a":3,"b":9,"hora":"16:00","cancha":0,"numero":1,"sa":null,"sb":null,"locked":false,"live":false},"gC3":{"fase":"grupo","g":"C","ronda":"Grupo C","a":3,"b":14,"sa":null,"sb":null,"locked":false,"live":false,"hora":"17:15","cancha":0,"numero":7},"gC4":{"fase":"grupo","g":"C","ronda":"Grupo C","a":5,"b":9,"hora":"17:40","cancha":1,"numero":10,"sa":null,"sb":null,"locked":false,"live":false},"gC5":{"fase":"grupo","g":"C","ronda":"Grupo C","a":5,"b":14,"sa":null,"sb":null,"locked":false,"live":false,"hora":"19:00","cancha":0,"numero":15},"gC6":{"fase":"grupo","g":"C","ronda":"Grupo C","a":9,"b":14,"sa":null,"sb":null,"locked":false,"live":false,"hora":"16:50","cancha":1,"numero":6}}};
function seedTorneo(){
  if(seeding) return; seeding = true;
  const parejas = {}; NOMBRES_INICIALES.forEach((n,i) => parejas["p" + (i+1)] = { id:i+1, nombre:n });
  const restr = {}; Object.entries(RESTR_INICIALES).forEach(([id,r]) => restr["p" + id] = Object.assign({ pareja:+id }, r));
  const data = { parejas, restr, config:CFG_INICIAL, grupos:gruposParaFirebase(FIXTURE_INICIAL.grupos), partidos:partidosParaFirebase(FIXTURE_INICIAL.partidos), migraciones:{ fixture4:true } };
  db.ref(ROOT).set(data).then(() => { seeding = false; });
}
/* Migración única: deja el fixture vigente (solo si todavía no hay marcadores guardados) */
let migrando = false;
function migrarFixture(v){
  if(migrando || (v.migraciones && v.migraciones.fixture4) || !Object.keys(S.partidos).length) return;
  migrando = true;
  const up = { "migraciones/fixture4": true };
  if(!todosPartidos().some(m => m.locked || m.sa != null || m.sb != null)){
    const restr = {}; Object.entries(RESTR_INICIALES).forEach(([id,r]) => restr["p" + id] = Object.assign({ pareja:+id }, r));
    NOMBRES_INICIALES.forEach((n,i) => { if(!S.parejas[i+1]) up["parejas/p" + (i+1)] = { id:i+1, nombre:n }; });
    up.grupos = gruposParaFirebase(FIXTURE_INICIAL.grupos); up.partidos = partidosParaFirebase(FIXTURE_INICIAL.partidos); up.restr = restr;
    up["config/holgura"] = CFG_INICIAL.holgura; up["config/desfase"] = CFG_INICIAL.desfase; up.orden = null;
  }
  db.ref(ROOT).update(up).then(() => { migrando = false; }, () => { migrando = false; });
}
db.ref(ROOT).on("value", snap => {
  const v = snap.val();
  if(!v || !v.parejas){ if(!seeding) seedTorneo(); return; }
  S = normalizar(v);
  migrarFixture(v);
  renderSoft();
  reconciliar();
});
function reconciliar(){
  if(reconc || !Object.keys(S.partidos).length) return;
  const up = cambiosKO();
  if(Object.keys(up).length){ reconc = true; db.ref(ROOT).update(up).then(() => { reconc = false; }, () => { reconc = false; }); }
}

/* ---------- Render ---------- */
const TABS = ["fixture","grupos","clasif","elim","parejas","pagos","ajustes"];
function renderAll(){
  pending = false;
  const set = (id, h) => { const el = document.getElementById(id); if(el) el.innerHTML = h; };
  set("v-fixture", vFixture()); set("v-grupos", vGrupos()); set("v-clasif", vClasificacion());
  set("v-elim", vElim()); set("v-parejas", vParejasAdmin()); set("v-pagos", vPagos()); set("v-ajustes", vAjustes());
  const cp = campeones(), b = document.getElementById("banner");
  b.style.display = cp.campeon != null ? "block" : "none";
  if(cp.campeon != null) b.innerHTML = `🏆 Campeones: <b>${esc(nom(cp.campeon))}</b>${cp.sub != null ? ` · 🥈 Finalistas: <b>${esc(nom(cp.sub))}</b>` : ""}`;
}
function renderSoft(){
  const ae = document.activeElement;
  if(ae && ae.matches && ae.matches("input[data-r],input[data-e],select[data-e],input[data-p],input[data-pref],input[data-pvalor],input[data-rh],select[data-rs],input[id^=cfg-],select[id^=cfg-],select[id^=sel-]")){ pending = true; return; }
  renderAll();
}
document.addEventListener("focusout", () => { if(pending) setTimeout(() => { if(pending) renderSoft(); }, 700); });
function showTab(t){
  TAB = t;
  document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("active", x.dataset.tab === t));
  TABS.forEach(k => document.getElementById("tab-" + k).classList.toggle("active", k === t));
}
document.querySelectorAll("#nav button").forEach(b => b.onclick = () => showTab(b.dataset.tab));

/* ---------- Pagos: una fila por jugador ---------- */
const money = n => "$" + Math.round(n).toLocaleString("es-CO");
function jugadores(){
  const out = [];
  Object.values(S.parejas).sort((x,y) => x.id-y.id).forEach(p => {
    const ns = p.nombre.split("/").map(s => s.trim()).filter(Boolean); if(ns.length < 2) ns.push("Jugador 2");
    ns.slice(0,2).forEach((n,i) => { const l = i ? "B" : "A", k = "j" + p.id + l.toLowerCase(); const d = S.pagos[k] || {};
      out.push({ k, nombre:n, pareja:p.id, cod:"P" + pad2(p.id) + "-" + l, pago:!!d.pago, ref:d.ref || "" }); });
  });
  return out;
}
function vPagos(){
  const js = jugadores(); if(!js.length) return `<div class="block"><p class="status">Sin parejas.</p></div>`;
  const pagaron = js.filter(j => j.pago).length, v = S.pagosValor, f = UI.pfiltro || "todos";
  const lista = js.filter(j => f === "todos" || (f === "pagaron" ? j.pago : !j.pago));
  const seg = [["todos","Todos",js.length],["pend","Pendientes",js.length-pagaron],["pagaron","Pagaron",pagaron]];
  return `<div class="block"><div class="pgsum"><b>Pagaron ${pagaron} de ${js.length}</b>${v ? `<span class="status" style="margin:0">Recaudado ${money(pagaron*v)} · Falta ${money((js.length-pagaron)*v)}</span>` : ""}</div>
    <div class="progress"><div style="width:${pagaron/js.length*100}%"></div></div>
    <div class="pgtools"><label class="f" style="margin:0">Valor por jugador<input type="number" inputmode="numeric" min="0" data-pvalor value="${v || ""}" placeholder="$"></label>
    <input type="search" data-pbusca placeholder="Buscar jugador o referencia" autocomplete="off"></div>
    <div class="seg">${seg.map(([k,t,n]) => `<button class="${f===k?"on":""}" data-act="pfiltro" data-f="${k}">${t} (${n})</button>`).join("")}</div></div>
    <div class="block" style="padding:4px 12px"><ul class="pglist">${lista.map(j => `<li class="${j.pago ? "ok" : ""}" data-txt="${esc((j.nombre + " " + j.cod + " " + j.ref + " " + nom(j.pareja)).toLowerCase())}">
      <button class="pgchk" data-act="pago" data-k="${j.k}" aria-label="${j.pago ? "Marcar como pendiente" : "Marcar como pagó"}">${j.pago ? "✓" : ""}</button>
      <div class="pgm"><div><b>${esc(j.nombre)}</b> <span class="cod">${j.cod}</span></div><div class="status" style="margin:0">Pareja ${j.pareja} · ${esc(nom(j.pareja))}</div>
      <input type="text" data-pref="${j.k}" placeholder="Referencia del pago" value="${esc(j.ref)}" autocomplete="off"></div>
      <span class="pgst ${j.pago ? "ok" : ""}">${j.pago ? "Pagó" : "Pendiente"}</span></li>`).join("") || `<li class="status">Nadie en esta lista.</li>`}</ul></div>`;
}
function vParejasAdmin(){
  const ps = Object.values(S.parejas).sort((x,y) => x.id-y.id);
  let h = `<div class="block"><h2>Parejas y restricciones</h2><div class="status" style="margin:-6px 0 8px">Edita los nombres y las restricciones de horario. Tras cambiar restricciones usa <b>Reprogramar fixture</b> en Ajustes.</div><ul class="plist edit">`;
  ps.forEach(p => { const g = Object.keys(S.grupos).find(k => S.grupos[k].includes(p.id)); const r = S.restr[p.id] || {};
    h += `<li><span class="n">${p.id}</span><input type="text" data-p="nombre" data-id="${p.id}" value="${esc(p.nombre)}">${g ? `<span class="gb" title="Grupo ${g}">${g}</span>` : ""}
      <div class="rsel"><select data-rs="tipo" data-id="${p.id}"><option value="">Sin restricción</option><option value="despues" ${r.tipo==="despues"?"selected":""}>Después de</option><option value="temprano" ${r.tipo==="temprano"?"selected":""}>Primeros turnos</option><option value="ultimo" ${r.tipo==="ultimo"?"selected":""}>Último turno de grupos</option></select>
      ${r.tipo === "despues" ? `<input type="time" data-rh="hora" data-id="${p.id}" value="${esc(r.hora || "18:00")}">` : ""}</div></li>`; });
  return h + `</ul></div>` + vParejas();
}
function vAjustes(){
  const c = S.cfg, cs = c.canchas;
  const hechos = todosPartidos().some(isLocked);
  return `<div class="block"><h2>Horario y formato</h2><div class="grid2">
    <div><label class="f" for="cfg-inicio">Hora de inicio</label><input type="time" id="cfg-inicio" value="${esc(c.inicio)}"></div>
    <div><label class="f" for="cfg-min">Minutos por partido</label><input type="number" id="cfg-min" min="5" max="90" value="${esc(c.minutos)}"></div>
    <div><label class="f" for="cfg-c0">Cancha 1</label><input type="text" id="cfg-c0" value="${esc(cs[0].nombre)}"></div>
    <div><label class="f" for="cfg-d0">Habilitada desde</label><input type="time" id="cfg-d0" value="${esc(cs[0].desde)}"></div>
    <div><label class="f" for="cfg-c1">Cancha 2</label><input type="text" id="cfg-c1" value="${esc((cs[1]||{}).nombre || "")}"></div>
    <div><label class="f" for="cfg-d1">Habilitada desde</label><input type="time" id="cfg-d1" value="${esc((cs[1]||{}).desde || "16:00")}"></div>
    <div><label class="f" for="cfg-games">Marcador</label><select id="cfg-games"><option value="0" ${gamesCfg()===0?"selected":""}>Libre (cualquier marcador, sin empate)</option><option value="6" ${gamesCfg()===6?"selected":""}>1 set a 6 games</option><option value="4" ${gamesCfg()===4?"selected":""}>A 4 games</option></select></div></div>
    <button class="btn" style="margin-top:12px" data-act="guardar-cfg">Guardar</button><div class="status" id="cfg-status"></div></div>
    <div class="block"><h2>Sorteo y fixture</h2><p class="status">Sorteo aleatorio de las 14 parejas en 4 grupos (2 de 3 y 2 de 4) respetando las restricciones. ${hechos ? "<b>Ya hay marcadores guardados: desbloquéalos para poder sortear o reprogramar.</b>" : ""}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="sortear" ${hechos?"disabled":""}>Sortear grupos</button><button class="btn alt" data-act="reprogramar" ${hechos?"disabled":""}>Reprogramar fixture</button></div></div>
    <div class="block"><h2>Compartir</h2><p class="status">Link de solo lectura para los jugadores: <b>seguimiento.html</b> (misma carpeta de este admin).</p><button class="btn alt" data-act="imprimir">🖨️ Imprimir / guardar PDF</button></div>
    <div class="block"><h2>Borrar marcadores</h2><p class="status">Borra todos los marcadores y deja los partidos pendientes. Se conservan grupos y horarios. Pide confirmación dos veces. Para borrar uno solo usa 🗑️ en el partido.</p><button class="btn warn" data-act="borrar-todos">Borrar todos los marcadores</button></div>
    <div class="block"><h2>Reiniciar torneo</h2><p class="status">Borra los marcadores y vuelve a sortear los grupos desde cero. Pide confirmación dos veces.</p><button class="btn warn" data-act="reset">Reiniciar torneo</button></div>`;
}

/* ---------- Acciones ---------- */
const pr = id => `partidos/${id}`;
function leerMarcador(card){ const q = k => card.querySelector(`input[data-r=${k}]`); return [q("sa") && q("sa").value, q("sb") && q("sb").value]; }
function conNuevosConflictos(cambios){
  const antes = new Set(conflictos().msgs), guardado = JSON.parse(JSON.stringify(S.partidos));
  Object.entries(cambios).forEach(([id,c]) => Object.assign(S.partidos[id], c));
  const despues = conflictos().msgs.filter(x => !antes.has(x)); S.partidos = guardado; return despues;
}
function reprogramar(auto){
  const ids = Object.keys(S.parejas).map(Number);
  const t = construirTorneo(S.cfg, S.restr, ids, Math.random, S.grupos);
  if(!t){ alert("No se pudo generar un fixture que cumpla las restricciones con los grupos actuales. Prueba sortear de nuevo o ajusta las restricciones."); return; }
  const up = {}; Object.entries(t.partidos).forEach(([k,m]) => { up[`partidos/${k}/hora`] = m.hora; up[`partidos/${k}/cancha`] = m.cancha; up[`partidos/${k}/numero`] = m.numero; });
  db.ref(ROOT).update(up);
  if(!auto) alert("Fixture reprogramado.");
}
document.addEventListener("input", e => {
  const el = e.target; if(!el.dataset || !el.dataset.r) return;
  const d = UI.draft[el.dataset.id] = UI.draft[el.dataset.id] || {}; d[el.dataset.r] = el.value;
});
document.addEventListener("input", e => {
  if(!e.target.matches || !e.target.matches("[data-pbusca]")) return;
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll(".pglist li[data-txt]").forEach(li => { li.style.display = !q || li.dataset.txt.includes(q) ? "" : "none"; });
});
document.addEventListener("change", e => {
  const el = e.target, d = el.dataset || {};
  if(d.pref){ db.ref(ROOT).update({ [`pagos/${d.pref}/ref`]: el.value.trim() }); return; }
  if(el.matches && el.matches("[data-pvalor]")){ db.ref(ROOT).update({ pagosValor: Math.max(0, +el.value || 0) }); return; }
  if(d.p === "nombre"){ const v = el.value.trim(); if(v) db.ref(ROOT).update({ [`parejas/p${d.id}/nombre`]: v }); return; }
  if(d.rs !== undefined || d.rh !== undefined){
    const id = +d.id, li = el.closest("li"), tipo = li.querySelector("[data-rs]").value, h = li.querySelector("[data-rh]");
    if(!tipo) db.ref(ROOT).update({ [`restr/p${id}`]: null });
    else { const r = { pareja:id, tipo }; if(tipo === "despues") r.hora = (h && h.value) || "18:00"; db.ref(ROOT).update({ [`restr/p${id}`]: r }); }
  }
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if(!b) return;
  const act = b.dataset.act, id = b.dataset.id, card = b.closest(".pcard");
  if(act === "filtro"){ UI.filtro = b.dataset.f; UI.filtrosAbiertos = false; renderAll(); }
  else if(act === "toggle-filtros"){ UI.filtrosAbiertos = !UI.filtrosAbiertos; renderAll(); }
  else if(act === "pago"){ const k = b.dataset.k, d = S.pagos[k] || {}; db.ref(ROOT).update({ [`pagos/${k}/pago`]: !d.pago }); }
  else if(act === "pfiltro"){ UI.pfiltro = b.dataset.f; renderAll(); }
  else if(act === "editar"){ UI.edit = UI.edit === id ? null : id; renderAll(); }
  else if(act === "cancelar-edit"){ UI.edit = null; renderAll(); }
  else if(act === "guardar-edit"){
    const m = S.partidos[id], q = k => card.querySelector(`[data-e=${k}]`);
    const hora = q("hora").value, cancha = +q("cancha").value; if(!hora){ alert("Escribe la hora."); return; }
    const camb = { [id]: { hora, cancha } }, up = { [`${pr(id)}/hora`]: hora, [`${pr(id)}/cancha`]: cancha };
    if(m.fase !== "grupo"){
      ["a","b"].forEach(f => { const v = q(f).value;
        if(v){ camb[id][f] = +v; up[`${pr(id)}/${f}`] = +v; up[`${pr(id)}/edit/${f}`] = true; }
        else { up[`${pr(id)}/edit/${f}`] = null; } });
    }
    const nuevos = conNuevosConflictos(camb);
    if(nuevos.length && !confirm("Este cambio genera conflictos:\n\n• " + nuevos.slice(0,6).join("\n• ") + "\n\n¿Guardar de todos modos?")) return;
    UI.edit = null; db.ref(ROOT).update(up);
  }
  else if(act === "lock"){
    const [a,c] = leerMarcador(card);
    if(!marcadorValido(a,c,gamesCfg())){ alert(msgMarcador(gamesCfg())); return; }
    delete UI.draft[id]; db.ref(pr(id) ? ROOT + "/" + pr(id) : ROOT).update({ sa:+a, sb:+c, locked:true, live:false });
  }
  else if(act === "borrar-marcador"){
    const m = S.partidos[id]; if(!m) return;
    const sig = k => Object.keys(BR_FEED).filter(p => BR_FEED[p].includes(k));
    const bloqueado = m.fase === "grupo" ? Object.values(S.partidos).some(x => x.fase !== "grupo" && isLocked(x))
      : (function rec(k){ return sig(k).some(p => (S.partidos[p] && isLocked(S.partidos[p])) || rec(p)); })(id);
    if(bloqueado){ alert("Ya hay partidos posteriores con marcador guardado. Borra primero los marcadores de las fases siguientes."); return; }
    const txt = (m.a != null ? nom(m.a) : "—") + " vs " + (m.b != null ? nom(m.b) : "—");
    if(!confirm("¿Borrar el marcador de " + txt + "?\n\nEl partido volverá a quedar pendiente.")) return;
    delete UI.draft[id];
    db.ref(ROOT + "/" + pr(id)).update({ sa:null, sb:null, locked:false, live:false });
  }
  else if(act === "borrar-todos"){
    const ms = todosPartidos().filter(m => m.locked || m.sa != null || m.sb != null);
    if(!ms.length){ alert("No hay marcadores para borrar."); return; }
    if(!confirm("¿Borrar " + (ms.length === 1 ? "el marcador guardado" : "los " + ms.length + " marcadores guardados") + "?\n\nSe conservan los grupos y los horarios.")) return;
    if(!confirm("Confirma de nuevo: se borran todos los marcadores y el campeón registrado. No se puede deshacer.")) return;
    const up = { resultado:null }; ms.forEach(m => { const p = pr(m.id); up[p + "/sa"] = null; up[p + "/sb"] = null; up[p + "/locked"] = false; up[p + "/live"] = false; });
    UI.draft = {}; db.ref(ROOT).update(up);
  }
  else if(act === "unlock"){ db.ref(ROOT + "/" + pr(id)).update({ locked:false }); }
  else if(act === "live"){ db.ref(ROOT + "/" + pr(id)).update({ live:!S.partidos[id].live }); }
  else if(act === "ord-up" || act === "ord-down"){
    const g = b.dataset.g, ids = tablaGrupo(g).map(r => r.id), i = ids.indexOf(+id), j = act === "ord-up" ? i-1 : i+1;
    if(j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]];
    db.ref(ROOT).update({ [`orden/${g}`]: ids });
  }
  else if(act === "guardar-campeones"){
    const c = document.getElementById("sel-campeon").value, s = document.getElementById("sel-sub").value;
    if(c && s && c === s){ alert("El campeón y el subcampeón no pueden ser la misma pareja."); return; }
    db.ref(ROOT).update({ "resultado/campeon": c ? +c : null, "resultado/subcampeon": s ? +s : null });
  }
  else if(act === "limpiar-campeones"){ db.ref(ROOT).update({ resultado:null }); }
  else if(act === "reset-ko"){
    if(!confirm("¿Volver todos los cruces de la eliminatoria a automático?")) return;
    const up = {}; KO_IDS.forEach(k => { up[`${pr(k)}/edit`] = null; }); db.ref(ROOT).update(up);
  }
  else if(act === "guardar-cfg"){
    const v = k => document.getElementById(k).value;
    const cfg = { inicio:v("cfg-inicio") || "16:00", minutos:Math.max(5, +v("cfg-min") || 20), games:+v("cfg-games"),
      canchas:[ { nombre:v("cfg-c0").trim() || "Cancha 1", desde:v("cfg-d0") || "16:00" }, { nombre:v("cfg-c1").trim() || "Cancha 2", desde:v("cfg-d1") || "16:00" } ] };
    const cambioHorario = JSON.stringify([cfg.inicio, cfg.minutos, cfg.canchas]) !== JSON.stringify([S.cfg.inicio, S.cfg.minutos, S.cfg.canchas]);
    db.ref(ROOT + "/config").set(cfg).then(() => {
      const st = document.getElementById("cfg-status");
      if(cambioHorario && !todosPartidos().some(isLocked)){ S.cfg = Object.assign({}, S.cfg, cfg); reprogramar(true); if(st) st.textContent = "Guardado. Fixture reprogramado con el nuevo horario."; }
      else if(st) st.textContent = cambioHorario ? "Guardado. Hay marcadores guardados: ajusta los horarios a mano con ✏️." : "Guardado.";
    });
  }
  else if(act === "sortear"){
    if(todosPartidos().some(isLocked)){ alert("Ya hay marcadores guardados: no se puede sortear."); return; }
    if(!confirm("¿Sortear de nuevo los grupos? Se reemplaza el fixture actual.")) return;
    const t = construirTorneo(S.cfg, S.restr, Object.keys(S.parejas).map(Number), Math.random);
    if(!t){ alert("No se pudo cumplir las restricciones. Revisa las restricciones en Parejas."); return; }
    db.ref(ROOT).update({ grupos:gruposParaFirebase(t.grupos), partidos:partidosParaFirebase(t.partidos), orden:null, resultado:null });
    showTab("grupos");
  }
  else if(act === "reprogramar"){ if(todosPartidos().some(isLocked)){ alert("Ya hay marcadores guardados."); return; } reprogramar(false); }
  else if(act === "imprimir"){ window.print(); }
  else if(act === "reset"){
    if(!confirm("¿Reiniciar el torneo? Se borran todos los marcadores y se sortean los grupos otra vez.")) return;
    if(!confirm("Confirma de nuevo: esto no se puede deshacer.")) return;
    seeding = false; db.ref(ROOT).set(null);
  }
});
