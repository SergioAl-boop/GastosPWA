'use client';
import { useEffect, useRef, useState } from 'react';

const KEY = 'gastos-pwa-v1';
const CATS = [
  { n: 'Transporte' },
  { n: 'Alimentos' },
  { n: 'Copias' },
  { n: 'Materiales escolares' },
  { n: 'Salario / Beca' },
  { n: 'Otros' },
];
const icon = (c) => c.charAt(0).toUpperCase();
const money = (n) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
const emptyForm = { concepto: '', monto: '', tipo: 'Gasto', categoria: 'Alimentos' };

function dayLabel(iso) {
  const d = new Date(iso), t = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (same(d, t)) return 'Hoy';
  if (same(d, y)) return 'Ayer';
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
}

export default function Home() {
  const [budget, setBudget] = useState(2000);
  const [movs, setMovs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [online, setOnline] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [perm, setPerm] = useState('default');
  const [installEvt, setInstallEvt] = useState(null);
  const [sheet, setSheet] = useState(null); 
  const [budgetInput, setBudgetInput] = useState('2000');
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState('Todos');
  const id = useRef(0);

  const toast = (msg, kind = 'ok') => {
    const t = ++id.current;
    setToasts((l) => [...l, { t, msg, kind }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.t !== t)), 3000);
  };

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d) { setBudget(d.budget); setBudgetInput(String(d.budget)); setMovs(d.movs); }
    } catch {}
    setLoaded(true);
    setOnline(navigator.onLine);
    const on = () => { setOnline(true); };
    const off = () => { setOnline(false); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    if ('Notification' in window) setPerm(Notification.permission);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.error);
    const bip = (e) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener('beforeinstallprompt', bip);
    window.addEventListener('appinstalled', () => setInstallEvt(null));
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('beforeinstallprompt', bip);
    };
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify({ budget, movs }));
  }, [budget, movs, loaded]);

  const ingresos = movs.filter((m) => m.tipo === 'Ingreso').reduce((s, m) => s + m.monto, 0);
  const gastos = movs.filter((m) => m.tipo === 'Gasto').reduce((s, m) => s + m.monto, 0);
  const saldo = ingresos - gastos;
  const pct = budget > 0 ? (gastos / budget) * 100 : 0;
  const restante = budget - gastos;
  const barColor = pct >= 100 ? 'var(--red)' : pct >= 80 ? 'var(--amber)' : 'var(--brand)';

  const checkAlert = async (totalGastos, presupuesto) => {
    const p = presupuesto > 0 ? (totalGastos / presupuesto) * 100 : 0;
    if (p < 80 || !('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.ready;
    reg?.active?.postMessage({ type: 'BUDGET_ALERT', percent: Math.round(p) });
  };

  const enableNotifs = async () => {
    if (!('Notification' in window)) return toast('Tu navegador no soporta notificaciones', 'warn');
    try {
      const r = await Notification.requestPermission();
      setPerm(r);
      r === 'granted' ? toast('Alertas de presupuesto activadas') : toast('Permiso denegado, la app sigue funcionando', 'warn');
    } catch { toast('No se pudo solicitar el permiso', 'warn'); }
  };

  const addMov = (e) => {
    e.preventDefault();
    const monto = parseFloat(form.monto);
    if (!form.concepto.trim() || !(monto > 0)) return toast('Escribe un concepto y un monto válido', 'warn');
    setMovs((l) => [{ id: Date.now(), ...form, concepto: form.concepto.trim(), monto, fecha: new Date().toISOString() }, ...l]);
    if (form.tipo === 'Ingreso') toast(`Ingreso registrado: ${money(monto)}`, 'ok');
    else { toast(`Gasto registrado: ${money(monto)}`, 'warn'); checkAlert(gastos + monto, budget); }
    setForm({ ...emptyForm, tipo: form.tipo, categoria: form.categoria });
    setSheet(null);
  };

  const delMov = (m) => {
    setMovs((l) => l.filter((x) => x.id !== m.id));
    toast(`Eliminado: ${m.concepto}`, 'bad');
  };

  const saveBudget = (e) => {
    e.preventDefault();
    const b = parseFloat(budgetInput);
    if (!(b > 0)) return toast('Presupuesto inválido', 'warn');
    setBudget(b);
    toast(`Presupuesto actualizado: ${money(b)}`, 'ok');
    checkAlert(gastos, b);
    setSheet(null);
  };

  const install = async () => { installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); };

  const list = movs.filter((m) => filter === 'Todos' || m.tipo === (filter === 'Ingresos' ? 'Ingreso' : 'Gasto'));
  const groups = list.reduce((acc, m) => {
    const k = dayLabel(m.fecha);
    (acc[k] = acc[k] || []).push(m);
    return acc;
  }, {});

  if (!loaded) return null;

  return (
    <div className="app">
      <div className="toasts">
        {toasts.map((t) => <div key={t.t} className={`toast t-${t.kind}`}>{t.msg}</div>)}
      </div>

      <header className="top">
        <h1>Mis gastos</h1>
        <span className={`net ${online ? 'on' : 'off'}`}>{online ? 'En línea' : 'Modo Offline'}</span>
      </header>

      <div className="grid">
        <aside className="side stack">
          <section className="hero">
            <small>Saldo disponible</small>
            <div className="big">{money(saldo)}</div>
            <div className="chips">
              <div className="chip"><small>Ingresos</small><b>{money(ingresos)}</b></div>
              <div className="chip"><small>Egresos</small><b>{money(gastos)}</b></div>
            </div>
          </section>

          <section className="card">
            <h2>Presupuesto consumido</h2>
            <div className="bud-head">
              <span className="pct" style={{ color: barColor }}>{pct.toFixed(0)}%</span>
              <button className="link" onClick={() => setSheet('budget')}>Editar límite: {money(budget)}</button>
            </div>
            <div className="bar"><div style={{ width: `${Math.min(pct, 100)}%`, background: barColor }} /></div>
            <div className="bud-foot">
              <span>Gastado {money(gastos)}</span>
              <span>{restante >= 0 ? `Quedan ${money(restante)}` : `Excedido ${money(-restante)}`}</span>
            </div>
          </section>

          {pct >= 100 && <div className="banner bad">Superaste tu presupuesto.</div>}
          {pct >= 80 && pct < 100 && <div className="banner warn">Ya usaste el {pct.toFixed(0)}% de tu presupuesto.</div>}

          {perm !== 'granted' && (
            <div className="banner info">
              <span>Recibe avisos cuando te acerques al límite</span>
              <button onClick={enableNotifs}>Activar</button>
            </div>
          )}
          {installEvt && (
            <div className="banner info">
              <span>Instala la app en tu dispositivo</span>
              <button onClick={install}>Instalar</button>
            </div>
          )}
        </aside>

        <main className="card">
          <h2>Movimientos</h2>
          <div className="tabs">
            {['Todos', 'Ingresos', 'Gastos'].map((f) => (
              <button key={f} className={filter === f ? 'act' : ''} onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>

          {list.length === 0 ? (
            <div className="empty">
                            <p>Aún no hay movimientos.<br />Toca <b>+ Agregar</b> para registrar el primero.</p>
            </div>
          ) : (
            Object.entries(groups).map(([day, items]) => (
              <div key={day}>
                <div className="day">{day}</div>
                {items.map((m) => (
                  <div className="mov" key={m.id}>
                    <div className="ico"><span style={{ fontWeight: 700, color: 'var(--brand)' }}>{icon(m.categoria)}</span></div>
                    <div className="info"><div>{m.concepto}</div><small>{m.categoria}</small></div>
                    <div className={`amt ${m.tipo === 'Ingreso' ? 'i' : 'g'}`}>
                      {m.tipo === 'Ingreso' ? '+' : '-'}{money(m.monto)}
                    </div>
                    <button className="x" aria-label="Eliminar" onClick={() => delMov(m)}>×</button>
                  </div>
                ))}
              </div>
            ))
          )}
        </main>
      </div>

      <button className="fab" onClick={() => setSheet('mov')}>+ Agregar</button>

      {sheet === 'mov' && (
        <div className="overlay" onClick={() => setSheet(null)}>
          <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={addMov}>
            <h3>Nuevo movimiento <button type="button" className="close" onClick={() => setSheet(null)}>×</button></h3>
            <div className="seg">
              {['Gasto', 'Ingreso'].map((t) => (
                <button type="button" key={t} className={form.tipo === t ? (t === 'Gasto' ? 'g' : 'i') : ''} onClick={() => setForm({ ...form, tipo: t })}>
                  {t}
                </button>
              ))}
            </div>
            <div className="field">
              <label>Monto (MXN)</label>
              <input className="amount" type="number" inputMode="decimal" step="0.01" placeholder="$0.00" autoFocus
                value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} />
            </div>
            <div className="field">
              <label>Concepto</label>
              <input placeholder="Ej. Pasaje, tacos, copias…" value={form.concepto}
                onChange={(e) => setForm({ ...form, concepto: e.target.value })} />
            </div>
            <div className="field">
              <label>Categoría</label>
              <div className="cats">
                {CATS.map((c) => (
                  <button type="button" key={c.n} className={`cat ${form.categoria === c.n ? 'act' : ''}`}
                    onClick={() => setForm({ ...form, categoria: c.n })}>
                    {c.n}
                  </button>
                ))}
              </div>
            </div>
            <button className={`submit ${form.tipo === 'Gasto' ? 'g' : ''}`} type="submit">
              Guardar {form.tipo.toLowerCase()}
            </button>
          </form>
        </div>
      )}

      {sheet === 'budget' && (
        <div className="overlay" onClick={() => setSheet(null)}>
          <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={saveBudget}>
            <h3>Presupuesto límite <button type="button" className="close" onClick={() => setSheet(null)}>×</button></h3>
            <div className="field">
              <label>Monto máximo a gastar (MXN)</label>
              <input className="amount" type="number" inputMode="decimal" autoFocus value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)} />
            </div>
            <button className="submit" type="submit">Guardar presupuesto</button>
          </form>
        </div>
      )}
    </div>
  );
}