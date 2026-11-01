import { useEffect, useState } from 'react'
import { ImagePlus, Save, Trash2, Upload } from 'lucide-react'
import { request, useResource } from '../lib/api'
import { ErrorState, LoadingState, Notice, PageHeader, Panel } from '../components/Shared'

const initialProfile = {
  name: '',
  tagline: '',
  email: '',
  phone: '',
  address: '',
  sauna_session_price_ksh: '',
  massage_session_price_ksh: '',
  full_package_price_ksh: '',
  logo_data_url: '',
}

async function resizeLogo(file) {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 512 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.84)
}

export default function CompanyProfile() {
  const { data, loading, error, reload } = useResource('/company-profile')
  const [form, setForm] = useState(initialProfile)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [logoError, setLogoError] = useState('')

  useEffect(() => {
    if (!data) return
    setForm({
      name: data.name || '',
      tagline: data.tagline || '',
      email: data.email || '',
      phone: data.phone || '',
      address: data.address || '',
      sauna_session_price_ksh: data.sauna_session_price_ksh ?? '',
      massage_session_price_ksh: data.massage_session_price_ksh ?? '',
      full_package_price_ksh: data.full_package_price_ksh ?? '',
      logo_data_url: data.logo_data_url || '',
    })
  }, [data])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function chooseLogo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setLogoError('Choose an image file.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setLogoError('Choose an image smaller than 10 MB.')
      return
    }

    try {
      setLogoError('')
      const logo_data_url = await resizeLogo(file)
      setForm((current) => ({ ...current, logo_data_url }))
    } catch {
      setLogoError('This image could not be opened. Try a PNG, JPEG, or WebP file.')
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setNotice('')
    setSaveError('')
    try {
      const savedProfile = await request('/company-profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      setForm({ ...initialProfile, ...savedProfile, logo_data_url: savedProfile.logo_data_url || '' })
      window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: savedProfile }))
      setNotice('Company profile saved.')
      reload()
    } catch (requestError) {
      setSaveError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Workspace / Branding" title="Company profile" description="Manage the business details and logo shown in the workspace." />
      <Notice tone="success">{notice}</Notice>
      <Notice>{saveError}</Notice>
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading ? <LoadingState label="Loading company profile" /> : data && (
        <form onSubmit={saveProfile}>
          <Panel title="Company details" detail="These details are stored with your local business profile." className="company-profile-panel">
            <div className="company-profile-layout">
              <div className="company-logo-editor">
                <div className="company-logo-preview">
                  {form.logo_data_url ? <img src={form.logo_data_url} alt="Company logo preview" /> : <ImagePlus size={32} strokeWidth={1.4} />}
                </div>
                <div className="company-logo-caption"><strong>Company logo</strong><span>Square images work best. The image is resized before saving.</span></div>
                <div className="company-logo-actions">
                  <label className="button button-secondary" htmlFor="company-logo"><Upload size={15} />Choose image</label>
                  <input id="company-logo" className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} />
                  {form.logo_data_url && <button className="icon-button icon-danger" type="button" title="Remove logo" aria-label="Remove logo" onClick={() => setForm((current) => ({ ...current, logo_data_url: '' }))}><Trash2 size={16} /></button>}
                </div>
                {logoError && <span className="logo-error" role="alert">{logoError}</span>}
              </div>

              <div className="form-grid company-fields">
                <label>Company name<input name="name" value={form.name} onChange={updateField} required maxLength="100" placeholder="Company name" /></label>
                <label>Tagline<input name="tagline" value={form.tagline} onChange={updateField} maxLength="120" placeholder="Short description" /></label>
                <label>Contact email<input name="email" type="email" value={form.email} onChange={updateField} placeholder="hello@example.com" /></label>
                <label>Phone number<input name="phone" type="tel" value={form.phone} onChange={updateField} placeholder="Business phone" /></label>
                <label>Sauna session price (KSh)<input name="sauna_session_price_ksh" type="number" min="0" step="50" value={form.sauna_session_price_ksh} onChange={updateField} placeholder="1500" /></label>
                <label>Massage session price (KSh)<input name="massage_session_price_ksh" type="number" min="0" step="50" value={form.massage_session_price_ksh} onChange={updateField} placeholder="2500" /></label>
                <label>Full package price (KSh)<input name="full_package_price_ksh" type="number" min="0" step="50" value={form.full_package_price_ksh} onChange={updateField} placeholder="4000" /></label>
                <label className="field-wide">Address<textarea name="address" value={form.address} onChange={updateField} rows="3" placeholder="Business address" /></label>
                <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}><Save size={15} />{saving ? 'Saving…' : 'Save profile'}</button></div>
              </div>
            </div>
          </Panel>
        </form>
      )}
    </div>
  )
}