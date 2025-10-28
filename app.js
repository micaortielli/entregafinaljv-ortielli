const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
const money = (v, cur) => {
  const s = cur === 'USD' ? 'US$' : cur === 'EUR' ? '€' : '$';
  return s + ' ' + Number(v||0).toLocaleString('es-AR', { maximumFractionDigits: 0 });
};

let CATALOGO = { preciosBase:{}, extrasCatalogo:[] };
let lineas = [];
const KEY = 'pf_viajesdemi_presupuesto_v1';

function renderApp(){
  const app = $('#app');
  app.innerHTML = `
    <header>
      <h1>Calculadora de Presupuestos – @viajesdemi_</h1>
      <div class="sub">Proyecto Final – JavaScript</div>
    </header>
    <main class="wrap">
      <section class="card pad">
        <h2>Nueva línea</h2>
        <div class="row">
          <div>
            <label for="tipo">Tipo de pieza</label>
            <select id="tipo">
              <option value="post">Post</option>
              <option value="reel">Reel</option>
              <option value="story">Story</option>
            </select>
          </div>
          <div>
            <label for="horas">Horas estimadas</label>
            <input id="horas" type="number" min="1" value="1" />
          </div>
        </div>
        <div class="row">
          <div>
            <label for="cantidad">Cantidad</label>
            <input id="cantidad" type="number" min="1" value="1" />
          </div>
          <div>
            <label for="cliente">Cliente (opcional)</label>
            <input id="cliente" type="text" placeholder="@marca / nombre" value="@viajesdemi_"/>
          </div>
        </div>
        <label>Extras (opcionales)</label>
        <div class="extras" id="extras"></div>
        <div class="row">
          <div>
            <label for="descuento">Descuento %</label>
            <input id="descuento" type="number" min="0" max="100" value="0" />
          </div>
          <div>
            <label for="impuesto">Impuesto %</label>
            <input id="impuesto" type="number" min="0" max="100" value="0" />
          </div>
        </div>
        <div class="actions" style="margin-top:14px">
          <button class="btn primary" id="agregar">Agregar línea</button>
          <button class="btn ghost" id="limpiarForm">Limpiar</button>
        </div>
      </section>
      <section class="card pad">
        <div class="grid-2">
          <h2>Presupuesto</h2>
          <div class="right"><span class="tag" id="monedaTag">ARS</span></div>
        </div>
        <div class="row">
          <div>
            <label for="moneda">Moneda</label>
            <select id="moneda">
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div>
            <label for="tasaCambio">Tasa de cambio (1 USD/EUR → ARS)</label>
            <input id="tasaCambio" type="number" min="1" value="1000" />
          </div>
        </div>
        <div style="overflow:auto; margin-top:8px">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Detalle</th>
                <th>Horas</th>
                <th>Extras</th>
                <th>Cant.</th>
                <th class="right">Subtotal</th>
                <th class="right">Des/Imp</th>
                <th class="right">Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="tbody"></tbody>
            <tfoot>
              <tr>
                <td colspan="7" class="right">Total general</td>
                <td class="right" id="totalGeneral">$ 0</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div class="actions" style="margin-top:14px">
          <button class="btn" id="guardar">Guardar presupuesto</button>
          <button class="btn" id="exportar">Exportar JSON</button>
          <label class="btn" for="importar">Importar JSON</label>
          <input id="importar" type="file" accept="application/json" style="display:none" />
          <button class="btn danger" id="vaciar">Vaciar</button>
        </div>
      </section>
    </main>
  `;
}

function renderExtras(){
  const wrap = $('#extras');
  wrap.innerHTML = '';
  CATALOGO.extrasCatalogo.forEach(ex => {
    const div = document.createElement('div');
    div.className = 'extra';
    div.innerHTML = `
      <input type="checkbox" id="ex-${ex.id}" data-id="${ex.id}">
      <label for="ex-${ex.id}" style="margin:0">
        <strong>${ex.nombre}</strong><br>
        <small class="muted">+ $${ex.precio.toLocaleString('es-AR')}</small>
      </label>
    `;
    wrap.appendChild(div);
  });
}

function calcularLinea({ tipo, horas, cantidad, extrasIds, descuento, impuesto, cliente }){
  const cfg = CATALOGO.preciosBase[tipo];
  const extrasTotal = extrasIds.reduce((acc,id)=>{
    const ex = CATALOGO.extrasCatalogo.find(e=>e.id===id);
    return acc + (ex? ex.precio:0);
  },0);
  const subtotalUnit = cfg.base + (horas * cfg.porHora) + extrasTotal;
  const subtotal = subtotalUnit * cantidad;
  const totalDesc = subtotal * (descuento/100);
  const totalImp = (subtotal - totalDesc) * (impuesto/100);
  const total = Math.max(0, subtotal - totalDesc + totalImp);
  return { tipo, horas, cantidad, extrasIds, descuento, impuesto, cliente, subtotal, totalDesc, totalImp, total };
}

function renderTabla(){
  const tbody = $('#tbody');
  const moneda = $('#moneda').value;
  const tasa = Number($('#tasaCambio').value) || 1;
  tbody.innerHTML = '';
  let totalGeneral = 0;
  lineas.forEach((ln, i) => {
    const tr = document.createElement('tr');
    const detalle = `${ln.tipo.toUpperCase()}${ln.cliente? ' · ' + ln.cliente : ''}`;
    const extrasTxt = ln.extrasIds.map(id => CATALOGO.extrasCatalogo.find(e=>e.id===id)?.nombre || id).join(', ') || '—';
    const factor = (moneda === 'ARS') ? 1 : 1 / tasa;
    const sub = Math.round(ln.subtotal * factor);
    const desImp = Math.round((ln.totalDesc + ln.totalImp) * factor);
    const tot = Math.round(ln.total * factor);
    totalGeneral += tot;
    tr.innerHTML = `
      <td>${i+1}</td>
      <td>${detalle}</td>
      <td>${ln.horas}</td>
      <td>${extrasTxt}</td>
      <td>${ln.cantidad}</td>
      <td class="right">${money(sub, moneda)}</td>
      <td class="right">${money(desImp, moneda)}</td>
      <td class="right"><strong>${money(tot, moneda)}</strong></td>
      <td class="right"><button class="btn ghost" data-del="${i}">✖</button></td>
    `;
    tbody.appendChild(tr);
  });
  $('#totalGeneral').textContent = money(totalGeneral, moneda);
  $('#monedaTag').textContent = moneda;
  $$('#tbody button[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.del);
      Swal.fire({
        title: '¿Eliminar línea?',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, borrar',
        cancelButtonText: 'Cancelar'
      }).then(res=>{
        if(res.isConfirmed){
          lineas.splice(idx, 1);
          renderTabla();
          persistir();
        }
      });
    });
  });
}

function persistir(){
  localStorage.setItem(KEY, JSON.stringify({ lineas, moneda: $('#moneda').value, tasa: Number($('#tasaCambio').value) }));
}

function restaurar(){
  const raw = localStorage.getItem(KEY);
  if(!raw) return;
  try{
    const data = JSON.parse(raw);
    lineas = Array.isArray(data.lineas) ? data.lineas : [];
    if(data.moneda) $('#moneda').value = data.moneda;
    if(data.tasa) $('#tasaCambio').value = data.tasa;
    renderTabla();
  }catch(e){}
}

function exportarJSON(){
  const payload = { creado: new Date().toISOString(), proyecto: '@viajesdemi_', lineas, moneda: $('#moneda').value, tasa: Number($('#tasaCambio').value) };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'presupuesto_viajesdemi.json'; a.click();
  URL.revokeObjectURL(url);
  Swal.fire({ icon: 'success', title: 'Exportado', text: 'Se descargó el JSON del presupuesto.' });
}

function importarJSON(file){
  const reader = new FileReader();
  reader.onload = (e)=>{
    try{
      const data = JSON.parse(e.target.result);
      if(!Array.isArray(data.lineas)) throw new Error('Formato inválido');
      lineas = data.lineas;
      if(data.moneda) $('#moneda').value = data.moneda;
      if(data.tasa) $('#tasaCambio').value = data.tasa;
      renderTabla();
      persistir();
      Swal.fire({ icon: 'success', title: 'Importado', text: 'Se cargó el presupuesto desde JSON.' });
    }catch(err){
      Swal.fire({ icon: 'error', title: 'Archivo no válido', text: err.message });
    }
  };
  reader.readAsText(file);
}

function wire(){
  $('#agregar').addEventListener('click', ()=>{
    const tipo = $('#tipo').value;
    const horas = Math.max(1, Number($('#horas').value)||1);
    const cantidad = Math.max(1, Number($('#cantidad').value)||1);
    const cliente = $('#cliente').value.trim();
    const descuento = Math.min(100, Math.max(0, Number($('#descuento').value)||0));
    const impuesto = Math.min(100, Math.max(0, Number($('#impuesto').value)||0));
    const extrasIds = $$('#extras input:checked').map(c=>c.dataset.id);
    const ln = calcularLinea({ tipo, horas, cantidad, extrasIds, descuento, impuesto, cliente });
    lineas.push(ln);
    renderTabla();
    persistir();
    Swal.fire({ icon:'success', title:'Línea agregada', timer:1200, showConfirmButton:false });
  });
  $('#limpiarForm').addEventListener('click', ()=>{
    $('#tipo').value = 'post';
    $('#horas').value = 1;
    $('#cantidad').value = 1;
    $('#cliente').value = '@viajesdemi_';
    $('#descuento').value = 0;
    $('#impuesto').value = 0;
    $$('#extras input[type="checkbox"]').forEach(c=> c.checked=false);
    Swal.fire({ icon:'info', title:'Formulario limpio', timer:900, showConfirmButton:false });
  });
  $('#moneda').addEventListener('change', renderTabla);
  $('#tasaCambio').addEventListener('input', renderTabla);
  $('#guardar').addEventListener('click', ()=>{ persistir(); Swal.fire({ icon:'success', title:'Guardado', text:'Presupuesto guardado.' }); });
  $('#vaciar').addEventListener('click', ()=>{
    Swal.fire({ title:'¿Vaciar todas las líneas?', icon:'warning', showCancelButton:true, confirmButtonText:'Vaciar', cancelButtonText:'Cancelar' })
      .then(res=>{ if(res.isConfirmed){ lineas = []; renderTabla(); persistir(); } });
  });
  $('#exportar').addEventListener('click', exportarJSON);
  $('#importar').addEventListener('change', (e)=>{
    const file = e.target.files[0]; if(file) importarJSON(file);
    e.target.value = '';
  });
}

async function init(){
  renderApp();
  try{
    const res = await fetch('./data.json');
    CATALOGO = await res.json();
  }catch(e){
    CATALOGO = { preciosBase: { post:{base:2000,porHora:800}, reel:{base:3000,porHora:1200}, story:{base:1500,porHora:600} }, extrasCatalogo: [] };
  }
  renderExtras();
  wire();
  restaurar();
}

init();
