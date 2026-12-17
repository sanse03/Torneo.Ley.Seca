/* =========================================================================
   Torneo Suma 12 · El Club Espinal
   Lógica compartida entre index.html (admin) y seguimiento.html (solo lectura)
   ========================================================================= */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAl3mtoAILvDECAF5XtYg2alPnNSP66Ri8",
  authDomain: "torneo-ley.firebaseapp.com",
  databaseURL: "https://torneo-ley-default-rtdb.firebaseio.com",
  projectId: "torneo-ley",
  storageBucket: "torneo-ley.firebasestorage.app",
  messagingSenderId: "202554467520",
  appId: "1:202554467520:web:2a98f0aa70db5eb6e9b925"
};
// Cada torneo usa su propio nodo de Firebase. Para otro torneo: ?t=nombre
const TID = (new URLSearchParams(location.search).get("t") || "").replace(/[.#$\[\]\/]/g, "-");
const ROOT = "suma12parejas" + (TID ? "-" + TID : "");

/* ---------- Datos iniciales ---------- */
const NOMBRES_INICIALES = [
  "Arturo / Suárez","Andrade / Leonardo Andrade","JP / Sebastián 🐒","AA / CC","Sacer / Jean Felipe",
  "Melo / Parodi","Samir / Sanse","Sergio M. / Juan M.","Hela / Petri","Paola / Sabogal",
  "Nieto / S. Correa","José L. / Mati","Toy / Jhony","Mono / Pinilla"
];
const GTAM = { A:3, B:3, C:4, D:4 };
const LETRAS = Object.keys(GTAM);
const RESTR_INICIALES = {
  3:  { tipo:"temprano" },                  // JP / Sebastián: primeros turnos, desde las 4:00 PM
  6:  { tipo:"despues", hora:"18:00" },     // Melo / Parodi
  7:  { tipo:"despues", hora:"18:00" },     // Samir / Sanse
  8:  { tipo:"ultimo" },                    // Sergio M. / Juan M.
  2:  { tipo:"despues", hora:"19:00" }      // Andrade / Leonardo Andrade
};
const CFG_INICIAL = {
  inicio:"16:00", minutos:25, games:0, holgura:1.5, desfase:[[7,5]],
  canchas:[ {nombre:"El Club", desde:"16:00"}, {nombre:"Pijaos", desde:"16:00"} ]
};
const PREMIOS = { campeones:"$600.000", finalistas:"$200.000" };
const KO_IDS = ["q1","q2","q3","q4","s1","s2","f"];
const KO_INFO = {
  q1:["Cuartos",1],q2:["Cuartos",2],q3:["Cuartos",3],q4:["Cuartos",4],s1:["Semifinal",1],s2:["Semifinal",2],f:["Final",1]
};
const KO_PH = {
  q1:["Siembra 1 (mejor 1°)","Siembra 8"],q2:["Siembra 4","Siembra 5"],
  q3:["Siembra 3","Siembra 6"],q4:["Siembra 2","Siembra 7"],
  s1:["Ganador Cuartos 1","Ganador Cuartos 2"],s2:["Ganador Cuartos 3","Ganador Cuartos 4"],f:["Ganador Semifinal 1","Ganador Semifinal 2"]
};
const FASES = [["cuartos","Cuartos de final",["q1","q2","q3","q4"]],["semi","Semifinales",["s1","s2"]],["final","Final",["f"]]];

/* ---------- Utilidades ---------- */
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
const toMin = h => { const [a,b] = String(h || "0:0").split(":").map(Number); return (a||0)*60 + (b||0); };
const pad2 = n => String(n).padStart(2,"0");
const minToHM = m => pad2(Math.floor(m/60)) + ":" + pad2(m%60);   // pasada la medianoche queda 24:20, 25:00…
const horaTxt = h => { const m = toMin(h), hh = Math.floor(m/60)%24, ap = hh>=12?"PM":"AM"; return ((hh+11)%12+1) + ":" + pad2(m%60) + " " + ap; };
const arr = x => Array.isArray(x) ? x.filter(v => v != null) : Object.values(x || {});
function shuffle(a, rng){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

/* ---------- Estado ---------- */
let S = { parejas:{}, grupos:{}, restr:{}, cfg:CFG_INICIAL, partidos:{}, orden:{}, resultado:{} };
function normalizar(v){
  v = v || {};
  const out = { parejas:{}, grupos:{}, restr:{}, cfg:Object.assign({}, CFG_INICIAL, v.config || {}), partidos:{}, orden:{}, resultado:v.resultado || {}, pagos:v.pagos || {}, pagosValor:+v.pagosValor || 0 };
  out.cfg.canchas = arr(out.cfg.canchas).length ? arr(out.cfg.canchas) : CFG_INICIAL.canchas;
  Object.values(v.parejas || {}).forEach(p => { if(p && p.id != null) out.parejas[p.id] = { id:+p.id, nombre:p.nombre || ("Pareja " + p.id) }; });
  Object.entries(v.grupos || {}).forEach(([g,l]) => out.grupos[g] = arr(l).map(Number));
  Object.values(v.restr || {}).forEach(r => { if(r && r.pareja != null && r.tipo) out.restr[r.pareja] = { tipo:r.tipo, hora:r.hora || "18:00" }; });
  Object.entries(v.partidos || {}).forEach(([k,m]) => { if(m) out.partidos[k] = Object.assign({ id:k }, m); });
  Object.entries(v.orden || {}).forEach(([g,l]) => out.orden[g] = arr(l).map(Number));
  return out;
}
const nom = id => id == null ? null : (S.parejas[id] ? S.parejas[id].nombre : "Pareja " + id);
const canchaNom = i => (S.cfg.canchas[i] || {}).nombre || ("Cancha " + (+i + 1));
const isLocked = m => m && m.locked && m.sa != null && m.sb != null;
const ganador = m => isLocked(m) && +m.sa !== +m.sb ? (+m.sa > +m.sb ? m.a : m.b) : null;
const perdedor = m => isLocked(m) && +m.sa !== +m.sb ? (+m.sa > +m.sb ? m.b : m.a) : null;
const todosPartidos = () => Object.values(S.partidos).sort((x,y) => (x.numero||0)-(y.numero||0));
const gruposIds = g => (S.grupos[g] || []);
function marcadorValido(a,b,G){
  a = Number(a); b = Number(b);
  if(!Number.isInteger(a) || !Number.isInteger(b) || a<0 || b<0 || a===b) return false;
  if(!G) return true;
  const mx = Math.max(a,b), mn = Math.min(a,b);
  return (mx===G && mn<=G-2) || (mx===G+1 && (mn===G-1 || mn===G));
}
const msgMarcador = G => G ? `Marcador no válido. A ${G} games: ${G}-0 a ${G}-${G-2}, ${G+1}-${G-1} o ${G+1}-${G}. No puede haber empate.` : "Marcador no válido: usa números enteros y no puede haber empate.";

/* =========================================================================
   SORTEO Y PROGRAMACIÓN
   ========================================================================= */
// Turnos disponibles: cada turno = hora + canchas ya habilitadas a esa hora.
function crearTurnos(cfg, nPartidos, desdeTurno){
  const dur = +cfg.minutos || 20, ini = toMin(cfg.inicio), turnos = [];
  let left = nPartidos, s = desdeTurno || 0, guard = 0;
  while(left > 0 && guard++ < 500){
    const t = ini + s*dur + (cfg.desfase || []).reduce((a,d) => a + (s >= d[0] ? d[1] : 0), 0);   // desfase: [[turno, minutos]] pausa extra desde ese turno
    const courts = cfg.canchas.map((c,i) => toMin(c.desde) <= t ? i : -1).filter(i => i >= 0);
    if(courts.length){ const use = courts.slice(0, Math.min(left, courts.length)); turnos.push({ s, t, courts:use }); left -= use.length; }
    s++;
  }
  return turnos;
}
function generarPartidosGrupo(grupos){
  const ms = [];
  LETRAS.forEach(g => { const l = grupos[g]; let k = 1; for(let i=0;i<l.length;i++) for(let j=i+1;j<l.length;j++) ms.push({ id:"g"+g+(k++), g, a:l[i], b:l[j] }); });
  return ms;
}
function asignarTurnos(ms, turnos, restr, rng, iters){
  const L = turnos.length, cap = turnos.map(t => t.courts.length), cnt = {};
  ms.forEach(m => { cnt[m.a] = (cnt[m.a]||0)+1; cnt[m.b] = (cnt[m.b]||0)+1; });
  const ok = (m,k) => [m.a,m.b].every(p => { const r = restr[p]; if(!r) return true;
    if(r.tipo==="despues") return turnos[k].t >= toMin(r.hora);
    if(r.tipo==="ultimo") return k >= L - 1 - 2*(cnt[p]-1);
    if(r.tipo==="temprano") return k <= 2*(cnt[p]-1);
    return true; });
  const opts = ms.map(m => turnos.map((_,k) => k).filter(k => ok(m,k)));
  if(opts.some(o => o.length === 0)) return null;
  const share = (x,y) => x.a===y.a || x.a===y.b || x.b===y.a || x.b===y.b;
  for(let intento=0; intento<6; intento++){
    const order = ms.map((_,i) => i).sort((x,y) => opts[x].length - opts[y].length || rng()-0.5);
    const asg = new Array(ms.length).fill(-1), used = turnos.map(() => []);
    let nodes = 0;
    const dfs = pos => {
      if(pos === order.length) return true;
      if(++nodes > 30000) return false;
      const mi = order[pos];
      for(const k of shuffle(opts[mi].slice(), rng)){
        if(used[k].length >= cap[k] || used[k].some(j => share(ms[j], ms[mi]))) continue;
        used[k].push(mi); asg[mi] = k;
        if(dfs(pos+1)) return true;
        used[k].pop(); asg[mi] = -1;
      }
      return false;
    };
    if(!dfs(0)) continue;
    // Mejora: cada pareja debe descansar exactamente 1 partido (jugar en el turno t y volver en t+2).
    // Penaliza seguidos (descanso 0) y esperas largas (descanso 2 o más).
    const pen = g => g <= 1 ? 25 : (g === 2 ? 0 : (g === 3 ? 1 : 6 + (g - 4) * 24));
    const costo = a => { const por = {}; ms.forEach((m,i) => { (por[m.a] = por[m.a]||[]).push(a[i]); (por[m.b] = por[m.b]||[]).push(a[i]); });
      let c = 0; const ocup = new Array(L).fill(0); a.forEach(k => ocup[k]++); const ult = Math.max(...a); for(let k=0;k<ult;k++) if(!ocup[k]) c += 1000;   // sin turnos vacíos en medio
      Object.values(por).forEach(l => { l.sort((x,y)=>x-y); for(let i=1;i<l.length;i++) c += pen(l[i]-l[i-1]); });
      Object.keys(restr).forEach(p => { if(!por[p]) return;
        if(restr[p].tipo === "ultimo" && Math.max(...por[p]) !== L-1) c += 1000;
        if(restr[p].tipo === "temprano" && Math.min(...por[p]) !== 0) c += 1000; }); return c; };
    let cur = costo(asg), best = cur, bestAsg = asg.slice();
    const ITER = iters || 25000;
    for(let it=0; it<ITER && best>0; it++){
      const T = 3 * (1 - it/ITER) + 0.05;
      const i = Math.floor(rng()*ms.length), j = Math.floor(rng()*ms.length);
      if(rng() < 0.3){   // mover un partido a un turno con cancha libre
        const ki0 = asg[i], kn = opts[i][Math.floor(rng()*opts[i].length)];
        if(kn === ki0 || used[kn].length >= cap[kn] || used[kn].some(x => share(ms[x], ms[i]))) continue;
        asg[i] = kn; const n0 = costo(asg);
        if(n0 <= cur || rng() < Math.exp((cur - n0) / T)){ cur = n0; used[ki0] = used[ki0].filter(x => x!==i); used[kn].push(i);
          if(n0 < best){ best = n0; bestAsg = asg.slice(); } }
        else asg[i] = ki0;
        continue;
      }
      if(i===j || asg[i]===asg[j]) continue;
      const ki = asg[i], kj = asg[j];
      if(!opts[i].includes(kj) || !opts[j].includes(ki)) continue;
      const otrosI = used[kj].filter(x => x!==j), otrosJ = used[ki].filter(x => x!==i);
      if(otrosI.some(x => share(ms[x], ms[i])) || otrosJ.some(x => share(ms[x], ms[j]))) continue;
      asg[i] = kj; asg[j] = ki;
      const n = costo(asg);
      if(n <= cur || rng() < Math.exp((cur - n) / T)){ cur = n; used[ki] = otrosJ.concat([j]); used[kj] = otrosI.concat([i]);
        if(n < best){ best = n; bestAsg = asg.slice(); } }
      else { asg[i] = ki; asg[j] = kj; }
    }
    if(best >= 1000) continue;
    return { asg:bestAsg, costo:best };
  }
  return null;
}
function sortearGrupos(ids, restr, rng){
  const grupos = {}; LETRAS.forEach(g => grupos[g] = []);
  const restringidas = shuffle(ids.filter(id => restr[id]), rng), libres = shuffle(ids.filter(id => !restr[id]), rng);
  const orden = shuffle(LETRAS.slice(), rng);
  restringidas.forEach(id => {
    const ult = restr[id].tipo === "ultimo";
    const cands = orden.filter(g => grupos[g].length < GTAM[g] && !(ult && GTAM[g] > 3) && !grupos[g].some(x => restr[x]));
    const pool = cands.length ? cands : orden.filter(g => grupos[g].length < GTAM[g]);
    grupos[pool[Math.floor(rng()*pool.length)]].push(id);
  });
  libres.forEach(id => { const g = orden.filter(g => grupos[g].length < GTAM[g]).sort((x,y) => grupos[x].length - grupos[y].length || rng()-0.5)[0]; grupos[g].push(id); });
  LETRAS.forEach(g => grupos[g] = shuffle(grupos[g], rng));
  return grupos;
}
function programarKO(cfg, desdeTurno){
  // Cuartos (4) → semis (2) → final (1); cada ronda empieza en un turno nuevo.
  const out = {}; let cur = desdeTurno;
  FASES.forEach(([,,ids]) => {
    const turnos = crearTurnos(cfg, ids.length, cur); let k = 0;
    turnos.forEach(tn => tn.courts.forEach(c => { out[ids[k++]] = { hora:minToHM(tn.t), cancha:c }; }));
    cur = turnos[turnos.length-1].s + 1;
  });
  return out;
}
// Devuelve { grupos, partidos } listo para guardar en Firebase, o null si no hay forma de cumplir las restricciones.
function construirTorneo(cfg, restr, ids, rng, gruposFijos){
  let mejor = null, ok = 0;
  for(let att=0; att<600 && ok<14; att++){
    const grupos = gruposFijos || sortearGrupos(ids, restr, rng);
    const ms = generarPartidosGrupo(grupos), turnos = crearTurnos(cfg, ms.length + Math.round(2*(+cfg.holgura || 0)), 0);
    const r = asignarTurnos(ms, turnos, restr, rng, gruposFijos ? 150000 : 25000);
    if(r){ ok++; if(!mejor || r.costo < mejor.costo) mejor = { grupos, ms, turnos, asg:r.asg, costo:r.costo }; }
    if(gruposFijos && ok >= 8) break;
  }
  if(!mejor) return null;
  const partidos = {}, porTurno = {};
  mejor.ms.forEach((m,i) => (porTurno[mejor.asg[i]] = porTurno[mejor.asg[i]] || []).push(m));
  let num = 1;
  mejor.turnos.forEach((tn,k) => (porTurno[k] || []).forEach((m,idx) => {
    partidos[m.id] = { fase:"grupo", g:m.g, ronda:"Grupo " + m.g, a:m.a, b:m.b, hora:minToHM(tn.t), cancha:tn.courts[(idx + k) % tn.courts.length], numero:num++, sa:null, sb:null, locked:false, live:false };
  }));
  const ultimoUsado = Math.max(...Object.keys(porTurno).map(Number));
  const ko = programarKO(cfg, mejor.turnos[ultimoUsado].s + 1);
  KO_IDS.forEach(k => { const info = KO_INFO[k];
    partidos[k] = { fase:FASES.find(f => f[2].includes(k))[0], ronda:info[0], rn:info[1], a:null, b:null, hora:ko[k].hora, cancha:ko[k].cancha, numero:num++, sa:null, sb:null, locked:false, live:false }; });
  return { grupos:mejor.grupos, partidos, costo:mejor.costo };
}
function partidosParaFirebase(partidos){ const o = {}; Object.entries(partidos).forEach(([k,m]) => { const c = Object.assign({}, m); delete c.id; o[k] = c; }); return o; }
function gruposParaFirebase(g){ const o = {}; Object.entries(g).forEach(([k,l]) => o[k] = l); return o; }

/* ---------- Conflictos de horario ---------- */
function conflictos(){
  const dur = +S.cfg.minutos || 20, ms = todosPartidos(), msgs = [], ids = new Set();
  const lbl = m => `#${m.numero} ${m.fase==="grupo" ? "Grupo " + m.g : m.ronda + " " + (m.rn||"")}`.trim();
  for(let i=0;i<ms.length;i++) for(let j=i+1;j<ms.length;j++){
    const x = ms[i], y = ms[j];
    if(Math.abs(toMin(x.hora) - toMin(y.hora)) >= dur) continue;
    if(+x.cancha === +y.cancha){ msgs.push(`${lbl(x)} y ${lbl(y)} usan la misma cancha (${canchaNom(x.cancha)}) a la misma hora.`); ids.add(x.id); ids.add(y.id); }
    const px = [x.a,x.b].filter(v => v != null);
    if(px.some(p => p === y.a || p === y.b)){ msgs.push(`${lbl(x)} y ${lbl(y)}: una misma pareja juega a la vez.`); ids.add(x.id); ids.add(y.id); }
  }
  const grupoMs = ms.filter(m => m.fase === "grupo");
  const lastTimes = {};
  ms.forEach(m => {
    const c = S.cfg.canchas[m.cancha];
    if(c && toMin(m.hora) < toMin(c.desde)){ msgs.push(`${lbl(m)} está antes de la hora habilitada de ${c.nombre} (${horaTxt(c.desde)}).`); ids.add(m.id); }
    [m.a,m.b].forEach(p => { const r = S.restr[p]; if(p == null || !r) return;
      if(r.tipo === "despues" && toMin(m.hora) < toMin(r.hora)){ msgs.push(`${lbl(m)}: ${nom(p)} solo puede después de las ${horaTxt(r.hora)}.`); ids.add(m.id); }
    });
  });
  Object.keys(S.restr).filter(p => S.restr[p].tipo === "temprano").forEach(p => {
    p = +p; const suyos = grupoMs.filter(m => m.a === p || m.b === p); if(!suyos.length) return;
    const tiempos = [...new Set(grupoMs.map(m => toMin(m.hora)))].sort((a,b) => a-b);
    const primeros = tiempos.slice(0, 2*suyos.length - 1);
    suyos.forEach(m => { if(!primeros.includes(toMin(m.hora))){ msgs.push(`${lbl(m)}: ${nom(p)} debe jugar en los primeros turnos.`); ids.add(m.id); } });
    if(!suyos.some(m => toMin(m.hora) === tiempos[0])){ msgs.push(`${nom(p)} debe jugar su primer partido en el primer turno.`); suyos.forEach(m => ids.add(m.id)); }
  });
  Object.keys(S.restr).filter(p => S.restr[p].tipo === "ultimo").forEach(p => {
    p = +p; const suyos = grupoMs.filter(m => m.a === p || m.b === p);
    const tiempos = [...new Set(grupoMs.map(m => toMin(m.hora)))].sort((a,b) => a-b);
    const ultimos = tiempos.slice(-(2*suyos.length - 1));
    suyos.forEach(m => { if(!ultimos.includes(toMin(m.hora))){ msgs.push(`${lbl(m)}: ${nom(p)} debe jugar en los últimos turnos de grupos.`); ids.add(m.id); } });
    if(suyos.length && !suyos.some(m => toMin(m.hora) === tiempos[tiempos.length-1])){ msgs.push(`${nom(p)} debe jugar su último partido en el último turno de grupos.`); suyos.forEach(m => ids.add(m.id)); }
  });
  return { msgs:[...new Set(msgs)], ids };
}

/* =========================================================================
   TABLAS Y CLASIFICACIÓN
   ========================================================================= */
function tablaGrupo(g){
  const ids = gruposIds(g), ms = Object.values(S.partidos).filter(m => m.fase === "grupo" && m.g === g);
  const row = {}; ids.forEach(id => row[id] = { id, g, pj:0, pg:0, pp:0, gf:0, gc:0, pts:0 });
  ms.filter(isLocked).forEach(m => { const A = row[m.a], B = row[m.b]; if(!A || !B) return;
    A.pj++; B.pj++; A.gf += +m.sa; A.gc += +m.sb; B.gf += +m.sb; B.gc += +m.sa;
    if(+m.sa > +m.sb){ A.pg++; B.pp++; A.pts += 3; } else { B.pg++; A.pp++; B.pts += 3; } });
  const rows = Object.values(row); rows.forEach(r => r.dg = r.gf - r.gc);
  rows.sort((x,y) => y.pts-x.pts || y.dg-x.dg || y.gf-x.gf || x.id-y.id);
  const same = (x,y) => x.pts===y.pts && x.dg===y.dg && x.gf===y.gf;
  const out = []; let i = 0;
  while(i < rows.length){
    let j = i+1; while(j < rows.length && same(rows[i], rows[j])) j++;
    let run = rows.slice(i,j);
    if(run.length > 1){
      const idsRun = run.map(r => r.id), mini = {}; run.forEach(r => mini[r.id] = { p:0, d:0 });
      ms.filter(isLocked).filter(m => idsRun.includes(m.a) && idsRun.includes(m.b)).forEach(m => {
        const w = +m.sa > +m.sb ? m.a : m.b; mini[w].p += 3; mini[m.a].d += +m.sa - +m.sb; mini[m.b].d += +m.sb - +m.sa; });
      run.sort((x,y) => mini[y.id].p - mini[x.id].p || mini[y.id].d - mini[x.id].d || x.id - y.id);
      const eq = (x,y) => mini[x.id].p === mini[y.id].p && mini[x.id].d === mini[y.id].d;
      // marcar los que siguen empatados tras el enfrentamiento directo
      for(let a=0;a<run.length;a++) if((a>0 && eq(run[a-1],run[a])) || (a<run.length-1 && eq(run[a],run[a+1]))) run[a].emp = true;
      const man = S.orden[g];
      if(man && run.some(r => r.emp)){
        const emps = run.filter(r => r.emp), pos = run.map((r,idx) => r.emp ? idx : -1).filter(x => x >= 0);
        emps.sort((x,y) => { const ix = man.indexOf(x.id), iy = man.indexOf(y.id); return (ix<0?99:ix) - (iy<0?99:iy); });
        pos.forEach((p,k) => run[p] = emps[k]);
        run.forEach(r => { if(r.emp) r.man = true; });
      }
    }
    out.push(...run); i = j;
  }
  out.forEach((r,idx) => r.pos = idx + 1);
  const done = ms.length > 0 && ms.every(isLocked);
  out.forEach(r => r.done = done);
  return out;
}
const grupoTerminado = g => { const ms = Object.values(S.partidos).filter(m => m.fase === "grupo" && m.g === g); return ms.length > 0 && ms.every(isLocked); };
const gruposTerminados = () => LETRAS.every(grupoTerminado);
// Ranking normalizado por partido jugado (equitativo entre grupos de 3 y de 4).
function rankingNorm(pos){
  const list = [];
  LETRAS.forEach(g => { const t = tablaGrupo(g), r = t[pos]; if(!r) return;
    const pj = r.pj || 1;
    list.push(Object.assign({}, r, { done:grupoTerminado(g), ppj:r.pts/pj, dgpj:r.dg/pj, gfpj:r.gf/pj })); });
  const e = (a,b) => Math.abs(a-b) < 1e-9;
  list.sort((x,y) => !e(x.ppj,y.ppj) ? y.ppj-x.ppj : !e(x.dgpj,y.dgpj) ? y.dgpj-x.dgpj : !e(x.gfpj,y.gfpj) ? y.gfpj-x.gfpj : x.id-y.id);
  list.forEach((r,i) => { r.rk = i+1;
    const n = list[i+1], p = list[i-1]; const eq = o => o && e(o.ppj,r.ppj) && e(o.dgpj,r.dgpj) && e(o.gfpj,r.gfpj); r.emp = eq(n) || eq(p); });
  return list;
}
// Siembra de cuartos: 1° de grupo = siembras 1-4 y 2° de grupo = siembras 5-8 (ranking por partido jugado).
// Cuartos 1 v 8, 4 v 5 | 3 v 6, 2 v 7. Regla: el 1° y el 2° de un mismo grupo quedan en mitades opuestas del cuadro
// (solo pueden verse en la final). Mitad de arriba: 1° #1 y #4; mitad de abajo: 1° #3 y #2.
// Dentro de cada mitad se respeta lo más posible el cruce "mejor 1° contra peor 2°".
let _cacheCuartos = { k:null, v:null };
function emparejarCuartos(f, s){
  const key = f.map(x => x.id).join(",") + "|" + s.map(x => x.id).join(",");
  if(_cacheCuartos.k === key) return _cacheCuartos.v;
  const slotsF = [0,3,2,1], arriba = [true,true,false,false];   // 1° de q1,q2,q3,q4 → posición en el ranking de primeros
  const perms = []; (function p(cur){ if(cur.length === 4){ perms.push(cur); return; } for(let i=0;i<4;i++) if(!cur.includes(i)) p(cur.concat(i)); })([]);
  const ideal = [3,0,1,2];   // índice del 2° ideal para q1,q2,q3,q4 (q1: peor 2°, q2: mejor 2°, q3: 3°, q4: 2°)
  let mejor = null;
  perms.forEach(pm => {
    let costo = 0;
    for(let i=0;i<4;i++){
      const A = f[slotsF[i]], B = s[pm[i]];
      costo += Math.abs(pm[i] - ideal[i]) * (i === 0 || i === 3 ? 3 : 1);
      if(A.g === B.g) costo += 100000;
      // el 2° de un grupo no puede estar en la misma mitad que el 1° de su grupo
      for(let j=0;j<4;j++) if(f[slotsF[j]].g === B.g && arriba[j] === arriba[i]) costo += 10000;
    }
    if(!mejor || costo < mejor.costo) mejor = { pm, costo };
  });
  const v = mejor.pm.map((ib,i) => [f[slotsF[i]], s[ib]]);
  _cacheCuartos = { k:key, v };
  return v;
}
function derivarKO(){
  const d = {}; KO_IDS.forEach(k => d[k] = { a:null, b:null });
  if(gruposTerminados()){
    const f = rankingNorm(0), s = rankingNorm(1);
    if(f.length === 4 && s.length === 4) emparejarCuartos(f, s).forEach(([x,y],i) => { d["q"+(i+1)] = { a:x.id, b:y.id }; });
  }
  const w = k => ganador(S.partidos[k]);
  d.s1.a = w("q1"); d.s1.b = w("q2"); d.s2.a = w("q3"); d.s2.b = w("q4"); d.f.a = w("s1"); d.f.b = w("s2");
  return d;
}
// Diferencias entre lo derivado y lo guardado (respeta lo editado a mano y los partidos ya jugados).
function cambiosKO(){
  const d = derivarKO(), up = {};
  KO_IDS.forEach(k => { const m = S.partidos[k]; if(!m || m.locked) return;
    ["a","b"].forEach(f => { if(m.edit && m.edit[f]) return; const want = d[k][f] ?? null, have = m[f] ?? null; if(want !== have) up[`partidos/${k}/${f}`] = want; }); });
  return up;
}
function campeones(){
  const f = S.partidos.f, man = S.resultado || {};
  const c = man.campeon != null ? +man.campeon : ganador(f), s = man.subcampeon != null ? +man.subcampeon : perdedor(f);
  return { campeon: c ?? null, sub: s ?? null, manual: man.campeon != null || man.subcampeon != null };
}
function estadoPareja(id){
  const ms = todosPartidos(), g = Object.keys(S.grupos).find(k => S.grupos[k].includes(id));
  if(g == null) return { txt:"Sin grupo", cls:"" };
  const cp = campeones();
  if(cp.campeon === id) return { txt:"🏆 Campeones", cls:"ok" };
  if(cp.sub === id) return { txt:"🥈 Finalistas", cls:"ok" };
  const ko = ms.filter(m => m.fase !== "grupo" && (m.a === id || m.b === id));
  const ultimoPerdido = ko.filter(m => isLocked(m) && perdedor(m) === id).pop();
  if(ultimoPerdido) return { txt:"Eliminada · " + ultimoPerdido.ronda.toLowerCase(), cls:"out" };
  if(ko.length){ const m = ko[ko.length-1]; return { txt:"Clasificada · " + m.ronda.toLowerCase(), cls:"ok" }; }
  const t = tablaGrupo(g), r = t.find(x => x.id === id);
  if(!grupoTerminado(g)) return { txt:"En fase de grupos", cls:"" };
  if(r.pos > 2) return { txt:"Eliminada · grupos", cls:"out" };
  if(!gruposTerminados()) return { txt:"Clasificada (" + r.pos + "° del grupo " + g + ")", cls:"ok" };
  return { txt:"Clasificada", cls:"ok" };
}

/* =========================================================================
   VISTAS (HTML)
   ========================================================================= */
const UI = { edit:null, draft:{}, filtro:"todos", filtrosAbiertos:false, mode:"pub" };
const FASE_CLS = { grupo:"", cuartos:"k", semi:"k", final:"k" };

function phTxt(m, lado){ const p = KO_PH[m.id]; return p ? p[lado] : "Por definir"; }
function filaEquipo(m, id, lado){
  const k = lado === 0 ? "sa" : "sb", n = id != null ? nom(id) : null, sc = m[k];
  const win = ganador(m) === id && id != null;
  const admin = UI.mode === "admin", listo = m.a != null && m.b != null;
  let right;
  if(admin && listo && !m.locked){
    const d = UI.draft[m.id] || {}, v = d[k] !== undefined ? d[k] : (sc ?? "");
    right = `<input type="number" inputmode="numeric" min="0" max="99" value="${esc(v)}" data-r="${k}" data-id="${m.id}" aria-label="Games ${esc(n)}">`;
  } else right = `<span class="sc">${isLocked(m) ? esc(sc) : (m.live && sc != null ? esc(sc) : "–")}</span>`;
  return `<div class="prow ${win ? "win" : ""}"><span class="team ${n ? "" : "ph"}">${n ? esc(n) : esc(phTxt(m, lado))}</span>${right}</div>`;
}
function editorPartido(m){
  const esKO = m.fase !== "grupo";
  const opts = sel => `<option value="">(automático)</option>` + Object.values(S.parejas).sort((x,y)=>x.id-y.id).map(p => `<option value="${p.id}" ${sel===p.id?"selected":""}>${p.id}. ${esc(p.nombre)}</option>`).join("");
  return `<div class="editor">
    <div class="grid2">
      <div><label class="f">Hora</label><input type="time" data-e="hora" value="${esc(m.hora)}"></div>
      <div><label class="f">Cancha</label><select data-e="cancha">${S.cfg.canchas.map((c,i) => `<option value="${i}" ${+m.cancha===i?"selected":""}>${esc(c.nombre)}</option>`).join("")}</select></div>
    </div>
    ${esKO ? `<div class="grid2" style="margin-top:8px"><div><label class="f">Pareja 1</label><select data-e="a">${opts(m.edit && m.edit.a ? m.a : null)}</select></div>
      <div><label class="f">Pareja 2</label><select data-e="b">${opts(m.edit && m.edit.b ? m.b : null)}</select></div></div>` : ""}
    <div class="editor-btns"><button class="btn" data-act="guardar-edit" data-id="${m.id}">Guardar</button><button class="btn alt" data-act="cancelar-edit">Cancelar</button></div>
  </div>`;
}
function cardPartido(m, confl){
  const admin = UI.mode === "admin", listo = m.a != null && m.b != null;
  const warn = confl && confl.ids.has(m.id);
  const etiqueta = m.fase === "grupo" ? `Grupo ${m.g}` : (m.ronda + (m.fase === "final" ? "" : " " + m.rn));
  let foot = "";
  if(admin){
    foot = `<div class="pfoot"><div>${listo && !m.locked ? `<button class="livebtn ${m.live ? "on" : ""}" data-act="live" data-id="${m.id}">${m.live ? "● En vivo" : "En vivo"}</button>` : (m.live ? `<span class="livetag">● En vivo</span>` : "")}</div>
      <div class="acts"><button class="mini" data-act="editar" data-id="${m.id}" title="Editar horario o cruce">✏️</button>
      ${(m.locked || m.sa != null || m.sb != null) ? `<button class="mini del" data-act="borrar-marcador" data-id="${m.id}" title="Borrar marcador">🗑️</button>` : ""}
      ${listo ? `<button class="lockbtn ${m.locked ? "on" : ""}" data-act="${m.locked ? "unlock" : "lock"}" data-id="${m.id}" title="${m.locked ? "Desbloquear para corregir" : "Guardar marcador"}">${m.locked ? "🔒" : "✔"}</button>` : ""}</div></div>`;
  } else if(m.live && !m.locked) foot = `<div class="pfoot"><span class="livetag">● En vivo</span></div>`;
  else if(isLocked(m)) foot = `<div class="pfoot"><span class="fin">Finalizado</span></div>`;
  return `<div class="pcard ${admin && UI.edit === m.id ? "editing" : ""} ${m.live && !m.locked ? "live" : ""} ${isLocked(m) ? "done" : ""} ${warn ? "warn" : ""}">
    <div class="pcard-top"><span><b class="gtag ${FASE_CLS[m.fase]}">${esc(etiqueta)}</b> #${m.numero}</span><span>${horaTxt(m.hora)} · ${esc(canchaNom(m.cancha))}</span></div>
    ${filaEquipo(m, m.a, 0)}${filaEquipo(m, m.b, 1)}${foot}
    ${admin && UI.edit === m.id ? editorPartido(m) : ""}</div>`;
}
function filtroOk(m){
  const f = UI.filtro; if(f === "todos") return true;
  if(f === "vivo") return m.live && !m.locked;
  if(f === "pend") return !m.locked;
  if(LETRAS.includes(f)) return m.fase === "grupo" && m.g === f;
  return m.fase === f;
}
function vFixture(){
  const ms = todosPartidos(), total = ms.length, hechos = ms.filter(isLocked).length;
  if(!total) return `<div class="block"><p class="status">El sorteo aún no se ha realizado.</p></div>`;
  const confl = conflictos();
  const chips = [["todos","Todos"],["pend","Pendientes"],["vivo","En vivo"]].concat(LETRAS.map(g => [g,"Grupo " + g])).concat([["cuartos","Cuartos"],["semi","Semis"],["final","Final"]]);
  let html = `<div class="block"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>${hechos} de ${total}</b> <span class="status" style="margin:0">jugados · ${Math.round(hechos/total*100)}%</span></span><button class="fbtn ${UI.filtro!=="todos"?"on":""}" data-act="toggle-filtros">⚙ Filtros${UI.filtro!=="todos" ? ": " + esc((chips.find(c => c[0]===UI.filtro)||[,""])[1]) : ""}</button></div>
    ${UI.filtrosAbiertos ? `<div class="chips" style="margin:8px 0 2px">${chips.map(([k,t]) => `<button class="chip ${UI.filtro===k?"sel":""}" data-act="filtro" data-f="${k}">${t}</button>`).join("")}</div>` : ""}
    <div class="progress"><div style="width:${hechos/total*100}%"></div></div></div>`;
  if(UI.mode === "admin" && confl.msgs.length) html += `<div class="block warnbox"><b>⚠ Conflictos de horario (${confl.msgs.length})</b><ul>${confl.msgs.slice(0,12).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  html += `<div class="courthead" style="--c:${S.cfg.canchas.length}">${S.cfg.canchas.map(c => `<span>${esc(c.nombre)}</span>`).join("")}</div>`;
  const porHora = {};
  ms.filter(filtroOk).forEach(m => (porHora[m.hora] = porHora[m.hora] || []).push(m));
  const horas = Object.keys(porHora).sort((a,b) => toMin(a)-toMin(b));
  if(!horas.length) html += `<div class="block"><p class="status">No hay partidos con este filtro.</p></div>`;
  horas.forEach(h => {
    const lista = porHora[h].sort((x,y) => x.cancha - y.cancha);
    html += `<div class="turno"><div class="turno-h"><span class="t">${horaTxt(h)}</span></div><div class="courts" style="--c:${S.cfg.canchas.length}">`;
    S.cfg.canchas.forEach((c,i) => { const m = lista.find(x => +x.cancha === i); html += m ? cardPartido(m, confl) : `<div class="pcard empty"><span class="status">${esc(c.nombre)}: ${toMin(h) < toMin(c.desde) ? "habilitada desde las " + horaTxt(c.desde) : "libre"}</span></div>`; });
    html += `</div></div>`;
  });
  return html;
}
function filaTabla(r, extra){
  const est = r.done ? (r.pos <= 2 ? "q" : "") : "";
  return `<tr class="${est}"><td class="num">${r.pos}</td><td>${esc(nom(r.id))}${extra || ""}</td>
    <td class="num">${r.pj}</td><td class="num">${r.pg}</td><td class="num">${r.dg > 0 ? "+" : ""}${r.dg}</td><td class="num"><b>${r.pts}</b></td></tr>`;
}
function vGrupos(){
  if(!Object.keys(S.grupos).length) return `<div class="block"><p class="status">El sorteo aún no se ha realizado.</p></div>`;
  let html = `<div class="groups gmin">`;
  LETRAS.forEach(g => {
    const t = tablaGrupo(g), done = grupoTerminado(g), admin = UI.mode === "admin";
    const ms = Object.values(S.partidos).filter(m => m.fase === "grupo" && m.g === g);
    const hechos = ms.filter(isLocked).length;
    const hayEmp = t.some(r => r.emp && !r.man) && done;
    const flechas = r => admin && hayEmp && r.emp ? `<span class="ord"><button data-act="ord-up" data-g="${g}" data-id="${r.id}" title="Subir">↑</button><button data-act="ord-down" data-g="${g}" data-id="${r.id}" title="Bajar">↓</button></span>` : "";
    html += `<div class="block"><div class="gtitle"><span class="gb">${g}</span><b>Grupo ${g}</b><span class="status" style="margin:0 0 0 auto">${hechos}/${ms.length}</span></div>
      <table class="st"><thead><tr><th></th><th></th><th class="num">PJ</th><th class="num">G</th><th class="num">DG</th><th class="num">Pts</th></tr></thead><tbody>
      ${t.map(r => filaTabla(r, flechas(r))).join("")}</tbody></table>
      ${hayEmp ? `<div class="err">Empate sin resolver${admin ? ": usa ↑ ↓" : ""}</div>` : ""}</div>`;
  });
  return html + `</div>`;
}
function tablaRank(list, directos, titulo, sub){
  if(!list.length) return "";
  const listos = list.every(x => x.done);
  return `<div class="block"><h2 style="margin-bottom:2px">${titulo}</h2>${sub ? `<div class="status" style="margin:0 0 6px">${sub}</div>` : ""}<ul class="rklist">
  ${list.map(r => { const dir = directos && r.rk <= directos;
    return `<li class="rk ${dir ? "star" : ""}"><span class="rn">${r.rk}</span><div class="rm">
      <div class="rtop"><b class="rname">${esc(nom(r.id))}</b>${r.emp && r.done ? `<span class="tiewarn" title="Empate técnico">⚠</span>` : ""}<span class="rg">Grupo ${r.g}</span>${dir ? `<span class="pill ${listos ? "ok" : ""}">⭐ Siembra ${r.rk}</span>` : ""}</div>
      <div class="rstats"><span><b>${r.pj}</b> PJ</span><span><b>${r.ppj.toFixed(2)}</b> Pts/PJ</span><span><b>${(r.dgpj>0?"+":"")+r.dgpj.toFixed(2)}</b> DG/PJ</span><span><b>${r.gfpj.toFixed(2)}</b> GF/PJ</span></div></div></li>`; }).join("")}</ul></div>`;
}
function vClasificacion(){
  if(!Object.keys(S.grupos).length) return `<div class="block"><p class="status">El sorteo aún no se ha realizado.</p></div>`;
  const f = rankingNorm(0), s = rankingNorm(1), todos = gruposTerminados();
  let html = `<div class="block" style="padding:10px 14px"><details><summary><b>¿Cómo se ordenan?</b>${todos ? "" : ` <span class="status" style="margin:0">· provisional</span>`}</summary><div class="status" style="margin-top:6px">Clasifican los 2 primeros de cada grupo (8 parejas). Como los Grupos C y D tienen un partido más, los primeros se comparan por partido jugado: puntos, diferencia de games y games a favor. Lo mismo con los segundos. Los 4 primeros son las siembras 1 a 4 y los 4 segundos las siembras 5 a 8.${todos ? "" : " La tabla es provisional hasta que terminen todos los grupos."}</div></details></div>`;
  html += tablaRank(f, 4, "Primeros de grupo", "Siembras 1 a 4 de los cuartos de final.");
  html += tablaRank(s, 0, "Segundos de grupo", "Siembras 5 a 8 de los cuartos de final.");
  if(todos && f.length === 4 && s.length === 4){
    html += `<div class="block"><h2>Cuartos de final</h2><div class="status" style="margin:-6px 0 8px">Mejor 1° contra peor 2°, evitando que un 1° y un 2° del mismo grupo se crucen antes de la final.</div><ol class="seedlist">${emparejarCuartos(f, s).map(([x,y],i) => `<li><b>Cuartos ${i+1}:</b> ${esc(nom(x.id))} <span class="status">· 1° G${x.g}</span> vs ${esc(nom(y.id))} <span class="status">· 2° G${y.g}</span></li>`).join("")}</ol></div>`;
  }
  return html;
}

/* Bracket: filas [inicio,fin) en una escala de 8 unidades; columnas Cuartos | Semis | Final */
const BR_ROWS = {q1:[0,2],q2:[2,4],q3:[4,6],q4:[6,8],s1:[0,4],s2:[4,8],f:[0,8]};
const BR_COL = {q:1,s:3,f:5};
const BR_FEED = {s1:["q1","q2"],s2:["q3","q4"],f:["s1","s2"]};
function bracketKO(confl){
  const col = k => BR_COL[k.replace(/\d+$/,"")];
  const titulos = [["Cuartos",1],["Semifinales",3],["Final",5]];
  let h = `<div class="block bracket-block"><div class="status" style="margin:0 0 8px">Desliza hacia los lados para ver todo el cuadro →</div><div class="bracket-wrap"><div class="bracket">`;
  titulos.forEach(([t,c]) => h += `<div class="bh" style="grid-column:${c};grid-row:1">${t}</div>`);
  Object.keys(BR_ROWS).forEach(k => {
    const m = S.partidos[k]; if(!m) return;
    const [r0,r1] = BR_ROWS[k];
    h += `<div class="bcell" style="grid-column:${col(k)};grid-row:${r0+2}/${r1+2}">${cardPartido(m, confl)}</div>`;
  });
  Object.keys(BR_FEED).forEach(k => {
    const [r0,r1] = BR_ROWS[k], H = r1 - r0, pc = (((r0+r1)/2) - r0) / H * 100;
    const fs = BR_FEED[k].map(f => { const [a,b] = BR_ROWS[f]; return (((a+b)/2) - r0) / H * 100; });
    const all = fs.concat([pc]), top = Math.min(...all), bot = Math.max(...all);
    h += `<div class="bconn" style="grid-column:${col(k)-1};grid-row:${r0+2}/${r1+2}">
      ${fs.map(y => `<i class="hl" style="top:${y}%;left:0;width:50%"></i>`).join("")}
      <i class="vl" style="top:${top}%;height:${bot-top}%"></i><i class="hl" style="top:${pc}%;left:50%;width:50%"></i></div>`;
  });
  return h + `</div></div></div>`;
}
function vElim(){
  if(!Object.keys(S.partidos).length) return `<div class="block"><p class="status">El sorteo aún no se ha realizado.</p></div>`;
  const cp = campeones(), confl = conflictos();
  let html = "";
  if(cp.campeon != null) html += `<div class="crown"><div class="big">🏆</div><div><div class="status" style="color:#cfd6ee;margin:0">Campeones</div><div class="who">${esc(nom(cp.campeon))}</div>${cp.sub != null ? `<div style="color:#cfd6ee;font-size:14px;margin-top:2px">🥈 Finalistas: <b>${esc(nom(cp.sub))}</b></div>` : ""}</div></div>`;
  if(!gruposTerminados()) html += `<div class="block"><p class="status" style="margin:0">La eliminatoria se arma sola cuando terminan los 18 partidos de grupos. Los cruces se actualizan con cada resultado.</p></div>`;
  html += `<div class="block premios"><b>🏆 Premios</b><div class="status" style="margin:2px 0 0">Campeones <b>${PREMIOS.campeones}</b> · Finalistas <b>${PREMIOS.finalistas}</b></div></div>`;
  html += bracketKO(confl);
  if(UI.mode === "admin"){
    const opts = sel => `<option value="">— sin definir —</option>` + Object.values(S.parejas).sort((x,y)=>x.id-y.id).map(p => `<option value="${p.id}" ${sel===p.id?"selected":""}>${p.id}. ${esc(p.nombre)}</option>`).join("");
    html += `<div class="block"><h2>Registrar campeones y finalistas</h2><div class="status" style="margin:-6px 0 8px">Se llenan solos con el resultado de la final. Úsalo solo si necesitas registrarlos a mano.</div>
      <div class="grid2"><div><label class="f">Campeones</label><select id="sel-campeon">${opts(S.resultado.campeon != null ? +S.resultado.campeon : null)}</select></div>
      <div><label class="f">Finalistas</label><select id="sel-sub">${opts(S.resultado.subcampeon != null ? +S.resultado.subcampeon : null)}</select></div></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn" data-act="guardar-campeones">Guardar</button><button class="btn alt" data-act="limpiar-campeones">Volver a automático</button></div></div>
      <div class="block"><b>Cruces editados a mano</b><div class="status">Con ✏️ en cada partido puedes cambiar hora, cancha y parejas. Las parejas editadas no se sobrescriben solas.</div>
      <button class="btn alt" style="margin-top:8px" data-act="reset-ko">Volver todos los cruces a automático</button></div>`;
  }
  return html;
}
function vParejas(){
  const ps = Object.values(S.parejas).sort((x,y) => x.id-y.id);
  if(!ps.length) return `<div class="block"><p class="status">Sin parejas.</p></div>`;
  return `<div class="block"><h2>Estado de las parejas</h2><ul class="plist">${ps.map(p => { const g = Object.keys(S.grupos).find(k => S.grupos[k].includes(p.id)); const e = estadoPareja(p.id);
    return `<li><span class="n">${p.id}</span><span style="flex:1;min-width:0">${esc(p.nombre)}${g ? ` <span class="status" style="margin:0">· Grupo ${g}</span>` : ""}</span><span class="pill ${e.cls}">${esc(e.txt)}</span></li>`; }).join("")}</ul></div>`;
}
