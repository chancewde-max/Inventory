import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';

const NAV = [
  ['dashboard', 'Dashboard'],
  ['areas', 'Areas'],
  ['materials', 'Materials'],
  ['transactions', 'Orders & Deliveries'],
  ['daily', 'Daily Reports'],
  ['schedule', 'Schedule'],
  ['punch', 'Punch List'],
  ['procurement', 'Procurement'],
  ['crew', 'Crew & Equipment'],
  ['inspections', 'Inspections'],
];

const EMPTY = {
  project: null,
  areas: [],
  materials: [],
  requirements: [],
  transactions: [],
  daily: [],
  schedule: [],
  punch: [],
  vendors: [],
  purchaseOrders: [],
  changeOrders: [],
  crew: [],
  equipment: [],
  inspections: [],
};

const fmt = (value) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(value || 0));
const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value || 0));
const today = () => new Date().toISOString().slice(0, 10);

export default function App() {
  const [session, setSession] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [data, setData] = useState(EMPTY);
  const [view, setView] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: result }) => {
      setSession(result.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    loadProjects();
  }, [session]);

  useEffect(() => {
    if (projectId) loadProject(projectId);
  }, [projectId]);

  async function loadProjects() {
    setLoading(true);
    const { data: rows, error } = await supabase.from('projects').select('*').order('created_at');
    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }
    const list = rows || [];
    setProjects(list);
    setProjectId((current) => current || list[0]?.id || '');
    if (!list.length) setLoading(false);
  }

  async function readTable(table, id, orderColumn = 'created_at') {
    let query = supabase.from(table).select('*').eq('project_id', id);
    if (orderColumn) query = query.order(orderColumn, { ascending: true });
    const { data: rows, error } = await query;
    return error ? [] : rows || [];
  }

  async function loadProject(id) {
    setLoading(true);
    setMessage('');
    const project = projects.find((item) => item.id === id) || null;
    const results = await Promise.all([
      readTable('project_areas', id, 'sequence_number'),
      readTable('materials', id, 'material_code'),
      readTable('material_requirements', id),
      readTable('material_transactions', id),
      readTable('daily_reports', id, 'report_date'),
      readTable('schedule_tasks', id, 'start_date'),
      readTable('punch_items', id),
      readTable('vendors', id),
      readTable('purchase_orders', id),
      readTable('change_orders', id),
      readTable('crew_members', id),
      readTable('equipment_logs', id, 'log_date'),
      readTable('inspections', id, 'inspection_date'),
    ]);
    setData({
      project,
      areas: results[0],
      materials: results[1],
      requirements: results[2],
      transactions: results[3],
      daily: results[4],
      schedule: results[5],
      punch: results[6],
      vendors: results[7],
      purchaseOrders: results[8],
      changeOrders: results[9],
      crew: results[10],
      equipment: results[11],
      inspections: results[12],
    });
    setLoading(false);
  }

  if (!session) return <Login />;
  if (loading && !data.project) return <Centered text="Loading Choate Field Manager…" />;

  return (
    <div className="app-shell">
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <div className="brand-mark">CF</div>
          <div><small>CHOATE USA</small><strong>Field Manager</strong></div>
        </div>
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <nav>
          {NAV.map(([key, label]) => (
            <button key={key} className={view === key ? 'active' : ''} onClick={() => { setView(key); setMenuOpen(false); }}>
              {label}
            </button>
          ))}
        </nav>
        <button className="signout" onClick={() => supabase.auth.signOut()}>Sign Out</button>
      </aside>

      <main>
        <header>
          <button className="menu-button" onClick={() => setMenuOpen((open) => !open)}>☰</button>
          <div>
            <small>{data.project?.job_number || 'PROJECT'} · PHASE 2 INTERACTIVE</small>
            <h1>{NAV.find(([key]) => key === view)?.[1]}</h1>
          </div>
          <button onClick={() => loadProject(projectId)}>Refresh</button>
        </header>
        {message && <div className="notice">{message}</div>}
        <Page view={view} data={data} reload={() => loadProject(projectId)} />
      </main>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError(signInError.message);
  }
  return (
    <div className="login-page">
      <form onSubmit={submit}>
        <div className="brand-mark large">CF</div>
        <small>CHOATE USA</small>
        <h1>Field Manager</h1>
        <p>Landscape and irrigation project controls built for the field.</p>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        {error && <div className="notice error">{error}</div>}
        <button className="primary" type="submit">Sign In</button>
      </form>
    </div>
  );
}

function Page({ view, data, reload }) {
  if (view === 'areas') return <Areas data={data} />;
  if (view === 'materials') return <Materials data={data} />;
  if (view === 'transactions') return <Transactions data={data} reload={reload} />;
  if (view === 'daily') return <DailyReports data={data} reload={reload} />;
  if (view === 'schedule') return <SimpleTable title="Schedule" heads={['Task', 'Area', 'Start', 'Finish', 'Status']} rows={data.schedule.map((item) => [item.task_name || item.name, areaName(data, item.area_id), item.start_date, item.end_date || item.due_date, item.status])} />;
  if (view === 'punch') return <SimpleTable title="Punch List" heads={['Item', 'Area', 'Priority', 'Status', 'Due']} rows={data.punch.map((item) => [item.title || item.description, areaName(data, item.area_id), item.priority, item.status, item.due_date])} />;
  if (view === 'procurement') return <Procurement data={data} />;
  if (view === 'crew') return <Crew data={data} />;
  if (view === 'inspections') return <SimpleTable title="Inspections" heads={['Date', 'Area', 'Type', 'Inspector', 'Result']} rows={data.inspections.map((item) => [item.inspection_date, areaName(data, item.area_id), item.inspection_type, item.inspector, item.result])} />;
  return <Dashboard data={data} />;
}

function Dashboard({ data }) {
  const totals = useMemo(() => calculateProjectTotals(data), [data]);
  const contract = Number(data.project?.irrigation_contract || 0) + Number(data.project?.landscape_contract || 0) + Number(data.project?.turf_soil_contract || 0);
  const committed = data.purchaseOrders.reduce((sum, item) => sum + Number(item.total_amount || 0), 0);
  const openPunch = data.punch.filter((item) => !String(item.status || '').toLowerCase().includes('complete')).length;
  return (
    <div className="page">
      <section className="hero">
        <div><small>ACTIVE PROJECT</small><h2>{data.project?.name}</h2><p>{data.project?.location || 'San Antonio, Texas'}</p></div>
        <div><span>Contract Value</span><strong>{money(contract)}</strong></div>
      </section>
      <div className="kpi-grid">
        <Kpi label="Material Progress" value={`${totals.percent}%`} note={`${fmt(totals.installed)} installed`} />
        <Kpi label="Committed Cost" value={money(committed)} note={`${data.purchaseOrders.length} purchase orders`} />
        <Kpi label="Open Punch" value={openPunch} note={`${data.inspections.length} inspections`} />
        <Kpi label="Daily Reports" value={data.daily.length} note={`${data.crew.length} crew members`} />
      </div>
      <section className="card">
        <div className="section-heading"><h2>Area Progress</h2><span>{data.areas.length} areas</span></div>
        {data.areas.map((area) => {
          const percent = calculateAreaPercent(area.id, data);
          return <div className="progress-row" key={area.id}><div><strong>{area.name}</strong><span>{percent}%</span></div><div className="progress"><i style={{ width: `${percent}%` }} /></div></div>;
        })}
      </section>
    </div>
  );
}

function Areas({ data }) {
  return <div className="card-grid">{data.areas.map((area) => <article className="card" key={area.id}><div className="section-heading"><h3>{area.name}</h3><span>{calculateAreaPercent(area.id, data)}%</span></div><div className="progress"><i style={{ width: `${calculateAreaPercent(area.id, data)}%` }} /></div><p>{data.requirements.filter((item) => item.area_id === area.id).length} material requirements</p></article>)}</div>;
}

function Materials({ data }) {
  const rows = data.requirements.map((requirement) => {
    const material = data.materials.find((item) => item.id === requirement.material_id);
    const totals = transactionTotals(requirement, data.transactions);
    const required = Number(requirement.required_quantity || 0);
    return [areaName(data, requirement.area_id), material?.material_code, material?.description || material?.name, fmt(required), fmt(totals.ordered), fmt(totals.delivered), fmt(totals.installed), fmt(Math.max(required - totals.installed, 0)), material?.unit];
  });
  return <SimpleTable title="Material Control" heads={['Area', 'Code', 'Material', 'Required', 'Ordered', 'Delivered', 'Installed', 'Remaining', 'Unit']} rows={rows} />;
}

function Transactions({ data, reload }) {
  const [form, setForm] = useState({ area_id: '', material_id: '', transaction_type: 'Ordered', quantity: '', transaction_date: today(), notes: '' });
  const [message, setMessage] = useState('');
  async function save(event) {
    event.preventDefault();
    setMessage('Saving…');
    const { error } = await supabase.from('material_transactions').insert({
      user_id: data.project.user_id,
      project_id: data.project.id,
      ...form,
      quantity: Number(form.quantity),
    });
    if (error) return setMessage(error.message);
    setMessage('Saved');
    setForm({ ...form, quantity: '', notes: '' });
    await reload();
  }
  return <div className="two-column"><form className="card form" onSubmit={save}><h2>Log Material Transaction</h2><label>Area<select value={form.area_id} onChange={(event) => setForm({ ...form, area_id: event.target.value })} required><option value="">Select…</option>{data.areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}</select></label><label>Material<select value={form.material_id} onChange={(event) => setForm({ ...form, material_id: event.target.value })} required><option value="">Select…</option>{data.materials.map((item) => <option key={item.id} value={item.id}>{item.material_code} — {item.description || item.name}</option>)}</select></label><label>Type<select value={form.transaction_type} onChange={(event) => setForm({ ...form, transaction_type: event.target.value })}><option>Ordered</option><option>Delivered</option><option>Installed</option></select></label><label>Quantity<input type="number" step="any" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required /></label><label>Date<input type="date" value={form.transaction_date} onChange={(event) => setForm({ ...form, transaction_date: event.target.value })} /></label><label>Notes<textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>{message && <div className="notice">{message}</div>}<button className="primary">Save Transaction</button></form><SimpleTable title="Recent Transactions" heads={['Date', 'Area', 'Material', 'Type', 'Quantity']} rows={[...data.transactions].reverse().map((item) => [item.transaction_date || item.created_at?.slice(0, 10), areaName(data, item.area_id), data.materials.find((material) => material.id === item.material_id)?.description, item.transaction_type || item.type, fmt(item.quantity)])} /></div>;
}

function DailyReports({ data, reload }) {
  const [form, setForm] = useState({ report_date: today(), weather: '', crew: '', work_completed: '', issues: '', notes: '' });
  const [message, setMessage] = useState('');
  async function save(event) {
    event.preventDefault();
    setMessage('Saving…');
    const { error } = await supabase.from('daily_reports').insert({ user_id: data.project.user_id, project_id: data.project.id, manpower: form.crew, ...form });
    if (error) return setMessage(error.message);
    setMessage('Daily report saved');
    setForm({ report_date: today(), weather: '', crew: '', work_completed: '', issues: '', notes: '' });
    await reload();
  }
  return <div className="two-column"><form className="card form" onSubmit={save}><h2>New Daily Report</h2><label>Date<input type="date" value={form.report_date} onChange={(event) => setForm({ ...form, report_date: event.target.value })} /></label><label>Weather<input value={form.weather} onChange={(event) => setForm({ ...form, weather: event.target.value })} /></label><label>Crew / Manpower<input value={form.crew} onChange={(event) => setForm({ ...form, crew: event.target.value })} /></label><label>Work Completed<textarea value={form.work_completed} onChange={(event) => setForm({ ...form, work_completed: event.target.value })} required /></label><label>Issues / Delays<textarea value={form.issues} onChange={(event) => setForm({ ...form, issues: event.target.value })} /></label><label>Notes<textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>{message && <div className="notice">{message}</div>}<button className="primary">Save Daily Report</button></form><section><h2>Report History</h2>{[...data.daily].reverse().map((report) => <article className="card report" key={report.id}><div className="section-heading"><h3>{report.report_date}</h3><span>{report.weather || '—'}</span></div><p><strong>Crew:</strong> {report.crew || report.manpower || '—'}</p><p>{report.work_completed}</p>{report.issues && <p><strong>Issues:</strong> {report.issues}</p>}</article>)}</section></div>;
}

function Procurement({ data }) {
  return <div className="page"><div className="kpi-grid"><Kpi label="Vendors" value={data.vendors.length} note="Supplier records" /><Kpi label="Purchase Orders" value={data.purchaseOrders.length} note={money(data.purchaseOrders.reduce((sum, item) => sum + Number(item.total_amount || 0), 0))} /><Kpi label="Change Orders" value={data.changeOrders.length} note={money(data.changeOrders.reduce((sum, item) => sum + Number(item.amount || 0), 0))} /></div><SimpleTable title="Purchase Orders" heads={['PO', 'Vendor', 'Description', 'Amount', 'Status', 'Required']} rows={data.purchaseOrders.map((item) => [item.po_number, data.vendors.find((vendor) => vendor.id === item.vendor_id)?.name || item.vendor_name, item.description, money(item.total_amount), item.status, item.required_date])} /><SimpleTable title="Change Orders" heads={['CO', 'Description', 'Amount', 'Status']} rows={data.changeOrders.map((item) => [item.co_number, item.description, money(item.amount), item.status])} /></div>;
}

function Crew({ data }) {
  return <div className="two-column"><SimpleTable title="Crew Members" heads={['Name', 'Role', 'Phone', 'Status']} rows={data.crew.map((item) => [item.name, item.role, item.phone, item.status])} /><SimpleTable title="Equipment Log" heads={['Date', 'Equipment', 'Operator', 'Hours', 'Condition']} rows={data.equipment.map((item) => [item.log_date, item.equipment_name, item.operator_name, fmt(item.hours), item.condition])} /></div>;
}

function SimpleTable({ title, heads, rows }) {
  return <section className="card table-card"><div className="section-heading"><h2>{title}</h2><span>{rows.length} records</span></div><div className="table-wrap"><table><thead><tr>{heads.map((head) => <th key={head}>{head}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell ?? '—'}</td>)}</tr>) : <tr><td colSpan={heads.length}>No records yet.</td></tr>}</tbody></table></div></section>;
}

function Kpi({ label, value, note }) {
  return <article className="card kpi"><small>{label}</small><strong>{value}</strong><span>{note}</span></article>;
}

function Centered({ text }) {
  return <div className="centered"><div className="card">{text}</div></div>;
}

function areaName(data, id) {
  return data.areas.find((area) => area.id === id)?.name || 'Project';
}

function transactionTotals(requirement, transactions) {
  const relevant = transactions.filter((item) => item.area_id === requirement.area_id && item.material_id === requirement.material_id);
  const sum = (word) => relevant.filter((item) => String(item.transaction_type || item.type || '').toLowerCase().includes(word)).reduce((total, item) => total + Number(item.quantity || 0), 0);
  return { ordered: sum('order'), delivered: sum('deliver'), installed: sum('install') };
}

function calculateAreaPercent(areaId, data) {
  const requirements = data.requirements.filter((item) => item.area_id === areaId);
  const required = requirements.reduce((sum, item) => sum + Number(item.required_quantity || 0), 0);
  const installed = requirements.reduce((sum, item) => sum + Math.min(Number(item.required_quantity || 0), transactionTotals(item, data.transactions).installed), 0);
  return required ? Math.round((installed / required) * 100) : 0;
}

function calculateProjectTotals(data) {
  const required = data.requirements.reduce((sum, item) => sum + Number(item.required_quantity || 0), 0);
  const installed = data.requirements.reduce((sum, item) => sum + Math.min(Number(item.required_quantity || 0), transactionTotals(item, data.transactions).installed), 0);
  return { required, installed, percent: required ? Math.round((installed / required) * 100) : 0 };
}
