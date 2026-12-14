import { useState, useEffect } from 'react'

const STATUS_OPTIONS = ['No empezado', 'En guión', 'Grabado', 'En edición', 'Publicado']
const STORE = 'creadero_drafts'

/* ---------- Borradores (se guardan en este dispositivo) ---------- */
function readAll() {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {} } catch { return {} }
}
function writeAll(all) {
  try { localStorage.setItem(STORE, JSON.stringify(all)) } catch {}
}
function saveDraft(key, form) {
  const all = readAll()
  all[key] = { form, open: true, savedAt: Date.now() }
  writeAll(all)
}
function removeDraft(key) {
  const all = readAll()
  if (key in all) { delete all[key]; writeAll(all) }
}
function setDraftOpen(key, open) {
  const all = readAll()
  if (all[key]) { all[key].open = open; writeAll(all) }
}

// Lo usa ProjectsView para reabrir el formulario si la página se recargó
export function findOpenDraftKey() {
  const open = Object.entries(readAll()).filter(([, d]) => d && d.open)
  if (!open.length) return null
  open.sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0))
  return open[0][0]
}

function buildBase(project) {
  const empty = {
    title: '', description: '', workstream_id: '',
    started: new Date().toISOString().split('T')[0],
    due: '', status: 'No empezado', completed: '', script: '',
    video_type: 'Orgánico', monto: '',
  }
  if (!project?.id) return empty
  return {
    ...empty,
    ...project,
    description: project.description || '',
    workstream_id: project.workstream_id || '',
    due: project.due || '',
    completed: project.completed || '',
    script: project.script || '',
    video_type: project.video_type || 'Orgánico',
    monto: project.monto ?? '',
  }
}

export default function ProjectModal({ project, workstreams, onSave, onClose }) {
  const isEdit = !!project?.id
  const draftKey = isEdit ? project.id : 'new'

  const [base] = useState(() => buildBase(project))
  const [draft] = useState(() => readAll()[draftKey]?.form || null)
  const [form, setForm] = useState(() => (draft ? { ...base, ...draft } : base))
  const [recovered, setRecovered] = useState(!!draft)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const isDirty = JSON.stringify(form) !== JSON.stringify(base)

  // Autoguardado: cada cambio se guarda al instante
  useEffect(() => {
    if (isDirty) saveDraft(draftKey, form)
    else removeDraft(draftKey)
  }, [form, isDirty, draftKey])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim()) return setError('El nombre es requerido')
    setLoading(true); setError('')
    try {
      await onSave(form)
      removeDraft(draftKey)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // La X cierra pero CONSERVA el borrador
  function handleMinimize() {
    setDraftOpen(draftKey, false)
    onClose()
  }

  // Cancelar descarta, pero pide confirmación si hay cambios
  function handleCancel() {
    if (isDirty && !window.confirm('¿Descartar lo que escribiste? No se puede deshacer.')) return
    removeDraft(draftKey)
    onClose()
  }

  function discardDraft() {
    const msg = isEdit
      ? '¿Descartar el borrador y volver a la versión guardada?'
      : '¿Descartar el borrador y empezar de cero?'
    if (!window.confirm(msg)) return
    removeDraft(draftKey)
    setForm(base)
    setRecovered(false)
  }

  return (
    // Sin onClick en el fondo: hacer clic afuera ya no cierra ni borra nada
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-title">
          {isEdit ? 'Editar proyecto' : 'Nuevo proyecto'}
          <button className="modal-close" onClick={handleMinimize} title="Cerrar (se guarda el borrador)">×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div className="error-msg">{error}</div>}

          {recovered && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
              padding: '10px 14px', borderRadius: '8px', marginBottom: '14px',
              background: 'var(--accent-bg)', border: '1px solid var(--accent-border)',
              fontSize: '12px', color: 'var(--accent)'
            }}>
              <span>Recuperamos tu borrador sin guardar.</span>
              <button type="button" onClick={discardDraft} style={{
                background: 'none', border: 'none', color: 'var(--text2)',
                textDecoration: 'underline', cursor: 'pointer', flexShrink: 0,
                fontSize: '12px', fontFamily: 'Montserrat, sans-serif'
              }}>Descartar</button>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Nombre *</label>
            <input className="input" value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="Ej: Video sobre tryouts..." />
          </div>

          <div className="form-group">
            <label className="form-label">Descripción</label>
            <textarea className="textarea input" value={form.description || ''}
              onChange={e => set('description', e.target.value)}
              placeholder="¿De qué trata el contenido?" />
          </div>

          <div className="form-group">
            <label className="form-label">Workstream</label>
            <select className="select input" value={form.workstream_id || ''}
              onChange={e => set('workstream_id', e.target.value)}>
              <option value="">Sin workstream</option>
              {workstreams.map(ws => (
                <option key={ws.id} value={ws.id}>{ws.name}</option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Inicio</label>
              <input className="input" type="date" value={form.started || ''}
                onChange={e => set('started', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Vence</label>
              <input className="input" type="date" value={form.due || ''}
                onChange={e => set('due', e.target.value)} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="select input" value={form.status || 'No empezado'}
                onChange={e => set('status', e.target.value)}>
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Completado</label>
              <input className="input" type="date" value={form.completed || ''}
                onChange={e => set('completed', e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Tipo de video</label>
            <select className="select input" value={form.video_type || 'Orgánico'}
              onChange={e => set('video_type', e.target.value)}>
              <option value="Orgánico">Orgánico</option>
              <option value="Campaña pagada">Campaña pagada</option>
              <option value="Colaboración">Colaboración</option>
            </select>
          </div>

          {form.video_type === 'Campaña pagada' && (
            <div className="form-group">
              <label className="form-label">Monto cobrado ($)</label>
              <input className="input" type="number" min="0" step="0.01"
                value={form.monto || ''}
                onChange={e => set('monto', e.target.value)}
                placeholder="Ej: 5000" />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Guion del video</label>
            <textarea className="textarea input" value={form.script || ''}
              onChange={e => set('script', e.target.value)}
              placeholder="Escribe aquí el guion, ideas, estructura del video..."
              style={{ minHeight: '140px' }} />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <button type="button" className="btn btn-ghost btn-full" onClick={handleCancel}>Cancelar</button>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading
                ? <span className="spinner" style={{ width: 16, height: 16 }} />
                : isEdit ? 'Guardar cambios' : 'Crear proyecto'
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
