import { useState, useRef } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import styles from './App.module.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).toString()

const GROQ_MODEL   = import.meta.env.VITE_GROQ_MODEL   || 'llama-3.3-70b-versatile'
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY || ''

const LOADING_PHRASES = [
  "Analyse de l'offre en cours…",
  "Extraction des mots-clés ATS…",
  "Adaptation de ton profil…",
  "Mise en page du CV…",
]

// L'IA retourne du JSON structuré pour qu'on puisse faire un vrai rendu visuel
const SYSTEM_PROMPT = `Tu es un expert ATS (Applicant Tracking System) et consultant en recrutement senior.

Ta mission : analyser le CV et l'offre d'emploi, puis retourner un CV optimisé ATS en JSON UNIQUEMENT.

RÈGLES STRICTES :
1. Intègre les mots-clés EXACTS de l'offre dans le profil, les expériences et les compétences.
2. Reformule chaque expérience pour résonner avec l'offre sans inventer d'employeur ni de poste.
3. La section compétences reprend les termes exacts demandés dans l'offre.
4. N'invente aucune certification, diplôme ou entreprise.

Retourne UNIQUEMENT ce JSON (aucun texte avant ou après) :
{
  "prenom": "...",
  "nom": "...",
  "titre": "Titre du poste visé (reprend le titre de l'offre)",
  "email": "...",
  "telephone": "...",
  "adresse": "...",
  "linkedin": "...",
  "profil": "Accroche 3-4 phrases avec mots-clés ATS du poste",
  "experiences": [
    {
      "poste": "...",
      "entreprise": "...",
      "lieu": "...",
      "debut": "MM/AAAA",
      "fin": "MM/AAAA ou Présent",
      "missions": ["mission 1 reformulée avec mots-clés", "mission 2", "mission 3"]
    }
  ],
  "formations": [
    {
      "diplome": "...",
      "etablissement": "...",
      "annee": "AAAA ou AAAA-AAAA"
    }
  ],
  "competences": ["compétence 1", "compétence 2", "..."],
  "langues": [{"langue": "...", "niveau": "..."}],
  "interets": ["..."]
}`

async function extractTextFromPDF(file) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(content.items.map(item => item.str).join(' '))
  }
  return pages.join('\n')
}

// Composant rendu visuel du CV
function CVPreview({ data }) {
  const accent = '#2563EB'

  return (
    <div id="cv-preview" style={{
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      background: '#fff',
      color: '#1a1a1a',
      maxWidth: '794px',
      margin: '0 auto',
      padding: '48px 52px',
      boxSizing: 'border-box',
      fontSize: '13px',
      lineHeight: '1.6',
    }}>

      {/* En-tête */}
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: '700', margin: 0, color: '#0f172a', letterSpacing: '-0.5px' }}>
          {data.prenom} <span style={{ color: accent }}>{data.nom}</span>
        </h1>
        <p style={{ fontSize: '14px', fontWeight: '500', color: accent, margin: '4px 0 12px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {data.titre}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '12px', color: '#475569' }}>
          {data.email    && <span>✉ {data.email}</span>}
          {data.telephone && <span>✆ {data.telephone}</span>}
          {data.adresse  && <span>⌂ {data.adresse}</span>}
          {data.linkedin && <span>in {data.linkedin}</span>}
        </div>
      </div>

      {/* Ligne décorative */}
      <div style={{ height: '3px', background: `linear-gradient(90deg, ${accent}, #93c5fd)`, borderRadius: '2px', marginBottom: '24px' }} />

      {/* Profil */}
      {data.profil && (
        <Section title="PROFIL" accent={accent}>
          <p style={{ margin: 0, color: '#334155' }}>{data.profil}</p>
        </Section>
      )}

      {/* Expériences */}
      {data.experiences?.length > 0 && (
        <Section title="EXPÉRIENCES PROFESSIONNELLES" accent={accent}>
          {data.experiences.map((exp, i) => (
            <div key={i} style={{ marginBottom: i < data.experiences.length - 1 ? '16px' : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px' }}>
                <span style={{ fontWeight: '600', color: '#0f172a', fontSize: '13.5px' }}>{exp.poste}</span>
                <span style={{ fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap' }}>{exp.debut} – {exp.fin}</span>
              </div>
              <p style={{ margin: '1px 0 6px', fontSize: '12px', color: accent, fontWeight: '500' }}>
                {exp.entreprise}{exp.lieu ? ` · ${exp.lieu}` : ''}
              </p>
              <ul style={{ margin: 0, paddingLeft: '16px', color: '#334155' }}>
                {exp.missions?.map((m, j) => (
                  <li key={j} style={{ marginBottom: '2px' }}>{m}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {/* Compétences */}
      {data.competences?.length > 0 && (
        <Section title="COMPÉTENCES" accent={accent}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {data.competences.map((c, i) => (
              <span key={i} style={{
                background: '#eff6ff',
                color: accent,
                border: `1px solid #bfdbfe`,
                borderRadius: '4px',
                padding: '3px 10px',
                fontSize: '12px',
                fontWeight: '500',
              }}>{c}</span>
            ))}
          </div>
        </Section>
      )}

      {/* Formation */}
      {data.formations?.length > 0 && (
        <Section title="FORMATION" accent={accent}>
          {data.formations.map((f, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: i < data.formations.length - 1 ? '8px' : 0 }}>
              <div>
                <span style={{ fontWeight: '600', color: '#0f172a' }}>{f.diplome}</span>
                <span style={{ color: '#64748b' }}> · {f.etablissement}</span>
              </div>
              <span style={{ fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap' }}>{f.annee}</span>
            </div>
          ))}
        </Section>
      )}

      {/* Langues & Intérêts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {data.langues?.length > 0 && (
          <Section title="LANGUES" accent={accent}>
            {data.langues.map((l, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span style={{ fontWeight: '500' }}>{l.langue}</span>
                <span style={{ color: '#64748b', fontSize: '12px' }}>{l.niveau}</span>
              </div>
            ))}
          </Section>
        )}
        {data.interets?.length > 0 && (
          <Section title="CENTRES D'INTÉRÊT" accent={accent}>
            <p style={{ margin: 0, color: '#334155' }}>{data.interets.join(' · ')}</p>
          </Section>
        )}
      </div>

    </div>
  )
}

function Section({ title, accent, children }) {
  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
        <h2 style={{ margin: 0, fontSize: '11px', fontWeight: '700', letterSpacing: '0.1em', color: accent, textTransform: 'uppercase' }}>
          {title}
        </h2>
        <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
      </div>
      {children}
    </div>
  )
}

// Export PDF via impression navigateur
function exportPDF() {
  const style = document.createElement('style')
  style.id = 'print-style'
  style.textContent = `
    @media print {
      body > * { display: none !important; }
      #cv-print-wrapper { display: block !important; }
      @page { margin: 0; size: A4; }
    }
  `
  document.head.appendChild(style)

  const preview = document.getElementById('cv-preview')
  const wrapper = document.createElement('div')
  wrapper.id = 'cv-print-wrapper'
  wrapper.style.display = 'none'
  wrapper.appendChild(preview.cloneNode(true))
  document.body.appendChild(wrapper)

  window.print()

  setTimeout(() => {
    document.head.removeChild(style)
    document.body.removeChild(wrapper)
  }, 1000)
}

export default function App() {
  const [cvText, setCvText]         = useState('')
  const [cvFileName, setCvFileName] = useState('')
  const [pdfLoading, setPdfLoading] = useState(false)
  const [dragging, setDragging]     = useState(false)
  const [job, setJob]               = useState('')
  const [cvData, setCvData]         = useState(null)
  const [loading, setLoading]       = useState(false)
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0])
  const [error, setError]           = useState('')
  const fileInputRef = useRef(null)

  async function handleFile(file) {
    if (!file || file.type !== 'application/pdf') { setError('Merci de sélectionner un fichier PDF.'); return }
    setError('')
    setPdfLoading(true)
    setCvFileName(file.name)
    setCvText('')
    try {
      const text = await extractTextFromPDF(file)
      if (!text.trim()) throw new Error('Aucun texte trouvé. Le PDF est peut-être scanné (image).')
      setCvText(text)
    } catch (err) {
      setError(`Erreur lecture PDF : ${err.message}`)
      setCvFileName('')
    } finally {
      setPdfLoading(false)
    }
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  function removePdf() {
    setCvText('')
    setCvFileName('')
    setCvData(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function generate() {
    if (!cvText.trim()) { setError("Merci d'uploader ton CV en PDF."); return }
    if (!job.trim())    { setError("Merci de coller le texte de l'offre d'emploi."); return }
    if (!GROQ_API_KEY)  { setError("Clé API Groq manquante — vérifie ton .env (VITE_GROQ_API_KEY)"); return }

    setError('')
    setLoading(true)
    setCvData(null)

    let phraseIdx = 0
    setLoadingPhrase(LOADING_PHRASES[0])
    const timer = setInterval(() => {
      phraseIdx = (phraseIdx + 1) % LOADING_PHRASES.length
      setLoadingPhrase(LOADING_PHRASES[phraseIdx])
    }, 2000)

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          max_tokens: 2000,
          temperature: 0.3,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `CV DU CANDIDAT :\n${cvText}\n\n---\nOFFRE D'EMPLOI :\n${job}` },
          ],
        }),
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data?.error?.message || `Erreur Groq (${response.status})`)

      const raw = data?.choices?.[0]?.message?.content || ''
      // Nettoie les backticks markdown si présents
      const clean = raw.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(clean)
      setCvData(parsed)
    } catch (err) {
      if (err instanceof SyntaxError) {
        setError("Erreur de parsing JSON — réessaie, le modèle a retourné un format inattendu.")
      } else {
        setError(`Erreur : ${err.message}`)
      }
    } finally {
      clearInterval(timer)
      setLoading(false)
    }
  }

  return (
    <div className={styles.layout}>
      <div className={styles.container}>

        <header className={styles.header}>
          <h1 className={styles.title}>CV Adapter <span className={styles.star}>✦</span></h1>
          <p className={styles.subtitle}>Uploade ton CV PDF + colle l'offre → reçois un CV visuel optimisé ATS, prêt à télécharger.</p>
        </header>

        {!cvData && (
          <>
            <div className={styles.grid}>
              {/* Upload PDF */}
              <div className={styles.card}>
                <div className={styles.cardLabel}>
                  <span className={`${styles.dot} ${styles.dotPurple}`} />
                  Ton CV (PDF)
                </div>
                {!cvFileName ? (
                  <div
                    className={`${styles.dropzone} ${dragging ? styles.dropzoneOver : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                  >
                    <div className={styles.dropIcon}>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                        <polyline points="14,2 14,8 20,8"/>
                        <line x1="12" y1="18" x2="12" y2="12"/>
                        <line x1="9" y1="15" x2="15" y2="15"/>
                      </svg>
                    </div>
                    <p className={styles.dropTitle}>Glisse ton PDF ici</p>
                    <p className={styles.dropSub}>ou clique pour sélectionner</p>
                    <input ref={fileInputRef} type="file" accept="application/pdf" style={{ display: 'none' }} onChange={e => handleFile(e.target.files[0])} />
                  </div>
                ) : (
                  <div className={styles.filePreview}>
                    {pdfLoading ? (
                      <div className={styles.pdfLoading}><span className={styles.spinner} /><span>Extraction du texte…</span></div>
                    ) : (
                      <>
                        <div className={styles.fileInfo}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D85A30" strokeWidth="1.5" style={{flexShrink:0}}>
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14,2 14,8 20,8"/>
                          </svg>
                          <div>
                            <p className={styles.fileName}>{cvFileName}</p>
                            <p className={styles.fileOk}>✓ {cvText.length.toLocaleString()} caractères extraits</p>
                          </div>
                        </div>
                        <button className={styles.btnRemove} onClick={removePdf}>✕ Changer</button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Offre */}
              <div className={styles.card}>
                <div className={styles.cardLabel}>
                  <span className={`${styles.dot} ${styles.dotTeal}`} />
                  Offre d'emploi
                </div>
                <textarea className={styles.textarea} value={job} onChange={e => setJob(e.target.value)} placeholder="Colle ici le texte de l'annonce…" />
              </div>
            </div>

            <div className={styles.actions}>
              <button className={styles.btnGenerate} onClick={generate} disabled={loading || pdfLoading || !cvText}>
                <span>✦</span>
                {loading ? 'Génération…' : 'Générer mon CV'}
              </button>
            </div>

            {error && <div className={styles.errorBanner}>{error}</div>}

            {loading && (
              <div className={styles.loadingBar}>
                <span className={styles.spinner} />
                <span>{loadingPhrase}</span>
              </div>
            )}
          </>
        )}

        {/* Résultat visuel */}
        {cvData && (
          <div>
            <div className={styles.resultToolbar}>
              <button className={styles.btnBack} onClick={() => setCvData(null)}>← Modifier</button>
              <div className={styles.resultActions}>
                <button className={styles.btnGenerate} onClick={exportPDF}>
                  ↓ Télécharger en PDF
                </button>
              </div>
            </div>

            <div className={styles.cvWrapper}>
              <CVPreview data={cvData} />
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
