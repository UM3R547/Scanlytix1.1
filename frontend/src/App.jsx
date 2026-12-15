import { useEffect, useState } from 'react'
import { LayoutDashboard, Upload, Images, FileText, LogOut, Sun, Moon, ScanLine, Download, CheckCircle2, AlertTriangle } from 'lucide-react'
import { api, setToken, getToken } from './api'

const fmt = (d) => (d ? new Date(d.endsWith('Z') || d.includes('+') ? d : d + 'Z').toLocaleString() : '')
const Badge = ({ s }) => <span className={'badge ' + (s || 'none')}>{(s || 'not analysed').replace('_', ' ')}</span>
const Disclaimer = () => (
  <div className="note"><AlertTriangle size={16} /> AI-generated decision support only. Current analysis output is <b>simulated</b> and must be reviewed by a qualified doctor.</div>
)

function useImage(id) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let u; api(`/scans/${id}/image`, { raw: true }).then((r) => r.blob()).then((b) => { u = URL.createObjectURL(b); setUrl(u) }).catch(() => {})
    return () => u && URL.revokeObjectURL(u)
  }, [id])
  return url
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'patient' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setError('')
    try { const r = await api(mode === 'login' ? '/login' : '/register', { json: f }); setToken(r.token); onAuth(r.user) }
    catch (x) { setError(x.message) }
  }
  return (
    <div className="auth">
      <form className="card" onSubmit={submit}>
        <div className="brand big"><ScanLine /> ScanLytix</div>
        <p className="muted">See Beyond Scans</p>
        <h2>{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
        {mode === 'register' && <>
          <label>Full name<input value={f.name} onChange={set('name')} required /></label>
          <label>Role<select value={f.role} onChange={set('role')}><option value="patient">Patient</option><option value="doctor">Doctor</option><option value="radiologist">Radiologist</option></select></label>
        </>}
        <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>Password<input type="password" minLength={mode === 'register' ? 8 : 1} value={f.password} onChange={set('password')} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn">{mode === 'login' ? 'Sign in' : 'Register'}</button>
        <a className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}</a>
      </form>
    </div>
  )
}

function Dashboard({ go }) {
  const [s, setS] = useState(null), [scans, setScans] = useState([])
  useEffect(() => { api('/stats').then(setS); api('/scans').then((r) => setScans(r.scans.slice(0, 5))) }, [])
  return <>
    <h1>Dashboard</h1><Disclaimer />
    <div className="grid3">
      {[['Total scans', s?.total], ['Analysed', s?.analyzed], ['Reports awaiting review', s?.pending]].map(([l, v]) => <div className="card stat" key={l}><div className="muted">{l}</div><div className="num">{v ?? '–'}</div></div>)}
    </div>
    <div className="card"><h3>Recent scans</h3>
      {scans.length === 0 ? <p className="muted">No scans yet. <a className="link" onClick={() => go('upload')}>Upload your first CT image</a>.</p> :
        scans.map((x) => <div className="row" key={x.scan_id} onClick={() => go('scan', x.scan_id)}><span>#{x.scan_id} · {x.file_name}</span><Badge s={x.review_status} /></div>)}
    </div>
  </>
}

function UploadPage({ user, go }) {
  const [file, setFile] = useState(null), [email, setEmail] = useState(''), [notes, setNotes] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    const form = new FormData(); form.append('file', file); form.append('patient_email', email); form.append('notes', notes)
    try { const r = await api('/scans', { form }); go('scan', r.scan_id) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  return <>
    <h1>Upload CT scan</h1>
    <form className="card" onSubmit={submit}>
      <label>Chest CT image (JPG, max 4 MB)<input type="file" accept=".jpg,.jpeg,image/jpeg" onChange={(e) => setFile(e.target.files[0])} required /></label>
      {user.role_name !== 'patient' && <label>Patient email (optional, must be registered)<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
      <label>Notes (optional)<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      {error && <div className="error">{error}</div>}
      <button className="btn" disabled={busy}><Upload size={16} /> {busy ? 'Uploading…' : 'Upload scan'}</button>
    </form>
  </>
}

function Scans({ go }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { api('/scans').then((r) => setRows(r.scans)) }, [])
  return <>
    <h1>Scan history</h1>
    <div className="card">{!rows ? 'Loading…' : rows.length === 0 ? <p className="muted">No scans uploaded yet.</p> :
      <table><thead><tr><th>ID</th><th>File</th><th>Patient</th><th>Uploaded</th><th>Status</th><th>Review</th></tr></thead>
        <tbody>{rows.map((x) => <tr key={x.scan_id} onClick={() => go('scan', x.scan_id)}><td>#{x.scan_id}</td><td>{x.file_name}</td><td>{x.patient_name || '–'}</td><td>{fmt(x.upload_date)}</td><td>{x.scan_status}</td><td><Badge s={x.review_status} /></td></tr>)}</tbody></table>}
    </div>
  </>
}

function ScanDetail({ id, user }) {
  const [d, setD] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState('')
  const img = useImage(id)
  const load = () => api('/scans/' + id).then(setD).catch((x) => setError(x.message))
  useEffect(() => { load() }, [id])
  const analyze = async () => { setBusy(true); setError(''); try { await api(`/scans/${id}/analyze`); await load() } catch (x) { setError(x.message) } finally { setBusy(false) } }
  const review = async (status) => { try { await api(`/reports/${d.report.report_id}/review`, { json: { status, note } }); await load() } catch (x) { setError(x.message) } }
  const download = async () => {
    const r = await api(`/reports/${d.report.report_id}/download`, { raw: true }); const u = URL.createObjectURL(await r.blob())
    Object.assign(document.createElement('a'), { href: u, download: `ScanLytix_Report_${d.report.report_id}.txt` }).click()
  }
  if (!d) return error ? <div className="error">{error}</div> : <p>Loading…</p>
  const clinician = user.role_name !== 'patient'
  return <>
    <h1>Scan #{id}</h1>
    {error && <div className="error">{error}</div>}
    <div className="split">
      <div className="card">
        <div className="imgwrap">{img && <img src={img} alt="CT scan" />}
          {d.findings.filter((f) => f.image_region).map((f) => { const [x, y, w, h] = f.image_region.split(',').map(Number)
            return <div key={f.finding_id} className="box" title={f.location_description} style={{ left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' }} /> })}
        </div>
        {d.findings.length > 0 && <p className="muted small">Highlighted boxes are simulated regions of interest, not real detections.</p>}
        <p className="muted small">{d.scan.file_name} · {d.scan.scan_type} · {fmt(d.scan.upload_date)}{d.scan.patient_name ? ' · Patient: ' + d.scan.patient_name : ''}</p>
      </div>
      <div>
        <Disclaimer />
        {!d.run ? <div className="card"><h3>Not analysed yet</h3><button className="btn" onClick={analyze} disabled={busy}><ScanLine size={16} /> {busy ? 'Analysing…' : 'Run AI analysis'}</button></div> : <>
          <div className="card"><h3>AI results</h3>
            <p className="muted small">{d.run.model_name} v{d.run.model_version}</p>
            {d.predictions.map((p) => <div key={p.prediction_id} className="pred"><div className="between"><b>{p.disease_name}</b><span>{Number(p.confidence_score).toFixed(2)}% · {p.severity_level}</span></div>
              <div className="bar"><i style={{ width: p.confidence_score + '%' }} /></div></div>)}
            {d.findings.map((f) => <p key={f.finding_id} className="small">📍 {f.location_description}: {f.finding_description}</p>)}
            <p className="muted small">Preprocessing: {d.run.preprocessing}</p>
            <button className="btn ghost" onClick={analyze} disabled={busy}>{busy ? 'Analysing…' : 'Re-run analysis'}</button>
          </div>
          {d.report && <div className="card"><div className="between"><h3>Report</h3><Badge s={d.report.review_status} /></div>
            <pre>{d.report.report_content}</pre>
            {d.report.review_note && <p className="small"><b>Reviewer note:</b> {d.report.review_note} {d.report.reviewer && `(${d.report.reviewer})`}</p>}
            <button className="btn" onClick={download}><Download size={16} /> Download report</button>
            {clinician && <div className="review"><h4>Doctor review</h4><textarea rows={2} placeholder="Review note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn" onClick={() => review('approved')}><CheckCircle2 size={16} /> Approve</button> <button className="btn ghost" onClick={() => review('needs_revision')}>Needs revision</button></div>}
          </div>}
        </>}
      </div>
    </div>
  </>
}

function Reports({ go }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { api('/reports').then((r) => setRows(r.reports)) }, [])
  return <>
    <h1>Report centre</h1>
    <div className="card">{!rows ? 'Loading…' : rows.length === 0 ? <p className="muted">No reports yet. Analyse a scan to generate one.</p> :
      rows.map((r) => <div className="row" key={r.report_id} onClick={() => go('scan', r.scan_id)}><span>{r.report_title}<br /><span className="muted small">{fmt(r.report_date)}</span></span><Badge s={r.review_status} /></div>)}</div>
  </>
}

export default function App() {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false)
  const [view, setView] = useState({ name: 'dashboard' })
  const [theme, setTheme] = useState(() => localStorage.getItem('sl_theme') || 'light')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('sl_theme', theme) }, [theme])
  useEffect(() => { if (!getToken()) return setReady(true); api('/me').then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setReady(true)) }, [])
  const go = (name, id) => setView({ name, id })
  if (!ready) return null
  if (!user) return <Auth onAuth={setUser} />
  const nav = [['dashboard', 'Dashboard', LayoutDashboard], ['upload', 'Upload', Upload], ['scans', 'Scans', Images], ['reports', 'Reports', FileText]]
  return (
    <div className="app">
      <aside>
        <div className="brand"><ScanLine /> ScanLytix</div>
        {nav.map(([k, l, I]) => <a key={k} className={view.name === k ? 'on' : ''} onClick={() => go(k)}><I size={18} /> {l}</a>)}
        <div className="grow" />
        <div className="who small">{user.full_name}<br /><span className="muted">{user.role_name}</span></div>
        <a onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />} Theme</a>
        <a onClick={() => { setToken(null); setUser(null) }}><LogOut size={18} /> Sign out</a>
      </aside>
      <main>
        {view.name === 'dashboard' && <Dashboard go={go} />}
        {view.name === 'upload' && <UploadPage user={user} go={go} />}
        {view.name === 'scans' && <Scans go={go} />}
        {view.name === 'scan' && <ScanDetail id={view.id} user={user} />}
        {view.name === 'reports' && <Reports go={go} />}
      </main>
    </div>
  )
}
