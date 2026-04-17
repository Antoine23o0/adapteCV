import { useState, useRef } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import styles from './App.module.css'

// Worker PDF.js — servi depuis node_modules via Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).toString()

const MODES = [
  { id: 'full',    label: 'CV complet adapté',               badge: 'CV adapté' },
  { id: 'summary', label: 'Résumé / accroche personnalisée', badge: 'Accroche' },
  { id: 'skills',  label: 'Compétences clés',                badge: 'Compétences' },
  { id: 'cover',   label: 'Lettre de motivation',            badge: 'Lettre' },
]

const PROMPTS = {
  full: `Tu es un expert ATS (Applicant Tracking System) et consultant en recrutement senior.

Ta mission : produire un CV reformulé, optimisé ATS, qui maximise le score de matching avec l'offre fournie.

RÈGLES STRICTES À SUIVRE :
1. MOTS-CLÉS ATS : Intègre dans le CV les termes EXACTS de l'offre (ex : "réseaux sociaux", "communication interne", "emailing", "écoute client", "travail en équipe", "rigueur", "organisation", "outils collaboratifs"). Ces mots doivent apparaître naturellement dans l'accroche, les expériences ET les compétences.
2. REFORMULATION MAXIMALE : Chaque expérience doit être réécrite pour résonner avec l'offre. Cherche dans chaque poste ce qui peut se relier au marketing, à la communication, à la relation client, à l'organisation d'événements, à la gestion de données. Reformule sans inventer de poste ou d'employeur.
3. COMPÉTENCES : La section compétences doit reprendre mot pour mot ou quasi mot pour mot les compétences listées dans l'offre, complétées par ce que le candidat possède réellement.
4. STRUCTURE ATS-FRIENDLY (obligatoire) :
   - Titres de section en majuscules : PROFIL, EXPÉRIENCES PROFESSIONNELLES, COMPÉTENCES, FORMATION, LANGUES
   - Pas de tableau, pas de colonnes, pas d'icônes
   - Bullet points simples avec tiret (-)
   - Dates au format MM/AAAA
   - Nom du poste en gras suivi de l'employeur et des dates sur la même ligne
5. ACCROCHE : 3-4 phrases qui utilisent les mots-clés du poste et positionnent le candidat comme une évidence pour ce rôle.
6. NE PAS inventer d'employeurs, de diplômes ou de certifications. Reformuler ce qui existe.

Retourne uniquement le CV final, prêt à copier-coller.`,

  summary: `Tu es un expert ATS et consultant en personal branding.

Rédige une accroche professionnelle de 4-5 phrases, ultra-optimisée pour l'offre fournie.

RÈGLES :
- Commence par le profil du candidat en lien direct avec le poste
- Intègre les mots-clés EXACTS de l'offre : reprends les termes utilisés par le recruteur
- Mets en avant ce qui fait le pont entre le profil du candidat et les besoins du poste
- Termine par une phrase de motivation orientée résultats
- Ton : professionnel, direct, confiant — pas de formules creuses comme "je suis passionné"

Retourne uniquement le texte de l'accroche, sans titre ni commentaire.`,

  skills: `Tu es un expert ATS et consultant en recrutement.

À partir du CV et de l'offre, génère la liste de compétences parfaite pour maximiser le score ATS.

RÈGLES :
- Colonne 1 : reprends MOT POUR MOT chaque compétence demandée dans l'offre, reformulée si besoin pour coller au profil
- Colonne 2 : ajoute les compétences réelles du candidat qui complètent le profil
- Pour chaque compétence, indique en une ligne comment elle se manifeste dans le parcours du candidat
- Signale clairement les compétences à développer ou à mettre en avant en priorité

Format de sortie :
COMPÉTENCES CLÉS (mots-clés ATS)
- [compétence] → [preuve dans le parcours]

COMPÉTENCES À VALORISER EN ENTRETIEN
- [compétence] → [comment la défendre]`,

  cover: `Tu es un expert en rédaction de lettres de motivation optimisées ATS.

Rédige une lettre de motivation en 4 paragraphes, calibrée pour l'offre fournie.

STRUCTURE OBLIGATOIRE :
§1 - Accroche : Pourquoi CE poste dans CETTE entreprise (utilise le nom de l'entreprise et des éléments spécifiques de l'offre)
§2 - Ce que j'apporte : Relie 2-3 expériences concrètes du candidat aux missions du poste. Utilise les mots-clés de l'offre.
§3 - Ce que je veux développer : Montre la motivation d'apprentissage, en lien avec les missions (alternance oblige)
§4 - Conclusion : Appel à l'action, ton confiant

RÈGLES :
- Intègre les mots-clés EXACTS de l'offre (réseaux sociaux, communication interne, emailing, écoute client...)
- Pas de formules génériques — chaque phrase doit être spécifique à ce poste
- Longueur : 250-300 mots
- Ton : professionnel mais humain, pas condescendant

Retourne uniquement la lettre, sans commentaire.`,
}

const LOADING_PHRASES = [
  "Analyse de l'offre en cours…",
  "Identification des mots-clés…",
  "Adaptation de ton profil…",
  "Peaufinage final…",
]

const GROQ_MODEL   = import.meta.env.VITE_GROQ_MODEL   || 'llama-3.3-70b-versatile'
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY || ''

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

export default function App() {
  const [cvText, setCvText]         = useState('')
  const [cvFileName, setCvFileName] = useState('')
  const [pdfLoading, setPdfLoading] = useState(false)
  const [dragging, setDragging]     = useState(false)
  const [job, setJob]               = useState('')
  const [mode, setMode]             = useState('full')
  const [result, setResult]         = useState('')
  const [loading, setLoading]       = useState(false)
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0])
  const [copied, setCopied]         = useState(false)
  const [error, setError]           = useState('')
  const fileInputRef = useRef(null)

  async function handleFile(file) {
    if (!file || file.type !== 'application/pdf') {
      setError('Merci de sélectionner un fichier PDF.')
      return
    }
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
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function generate() {
    if (!cvText.trim()) { setError("Merci d'uploader ton CV en PDF."); return }
    if (!job.trim())    { setError("Merci de coller le texte de l'offre d'emploi."); return }
    if (!GROQ_API_KEY)  { setError("Clé API Groq manquante — vérifie ton .env (VITE_GROQ_API_KEY)"); return }

    setError('')
    setLoading(true)
    setResult('')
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
          messages: [
            { role: 'system', content: PROMPTS[mode] },
            { role: 'user',   content: `CV DU CANDIDAT :\n${cvText}\n\n---\nOFFRE D'EMPLOI :\n${job}` },
          ],
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error?.message || `Erreur Groq (${response.status})`)
      setResult(data?.choices?.[0]?.message?.content || '')
    } catch (err) {
      setError(`Erreur : ${err.message}`)
    } finally {
      clearInterval(timer)
      setLoading(false)
    }
  }

  function copyResult() {
    if (!result) return
    navigator.clipboard.writeText(result).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const currentMode = MODES.find(m => m.id === mode)

  return (
    <div className={styles.layout}>
      <div className={styles.container}>

        <header className={styles.header}>
          <h1 className={styles.title}>CV Adapter <span className={styles.star}>✦</span></h1>
          <p className={styles.subtitle}>
            Uploade ton CV en PDF et colle l'offre — l'IA adapte ton profil en quelques secondes.
          </p>
        </header>

        <div className={styles.grid}>

          {/* Zone upload PDF */}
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
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  onChange={e => handleFile(e.target.files[0])}
                />
              </div>
            ) : (
              <div className={styles.filePreview}>
                {pdfLoading ? (
                  <div className={styles.pdfLoading}>
                    <span className={styles.spinner} />
                    <span>Extraction du texte…</span>
                  </div>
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

          {/* Textarea offre d'emploi */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span className={`${styles.dot} ${styles.dotTeal}`} />
              Offre d'emploi
            </div>
            <textarea
              className={styles.textarea}
              value={job}
              onChange={e => setJob(e.target.value)}
              placeholder="Colle ici le texte de l'annonce à laquelle tu veux postuler…"
            />
          </div>
        </div>

        <div className={styles.sectionLabel}>Ce que tu veux obtenir</div>
        <div className={styles.chips}>
          {MODES.map(m => (
            <button
              key={m.id}
              className={`${styles.chip} ${mode === m.id ? styles.chipActive : ''}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className={styles.actions}>
          <button
            className={styles.btnGenerate}
            onClick={generate}
            disabled={loading || pdfLoading || !cvText}
          >
            <span>✦</span>
            {loading ? 'Génération…' : 'Adapter mon profil'}
          </button>

          {result && (
            <button className={styles.btnCopy} onClick={copyResult}>
              {copied ? '✓ Copié !' : 'Copier'}
            </button>
          )}
        </div>

        {error && <div className={styles.errorBanner}>{error}</div>}

        {loading && (
          <div className={styles.loadingBar}>
            <span className={styles.spinner} />
            <span>{loadingPhrase}</span>
          </div>
        )}

        {result && !loading && (
          <div className={styles.resultCard}>
            <div className={styles.resultHeader}>
              <span className={styles.cardLabel}>
                <span className={`${styles.dot} ${styles.dotPurple}`} />
                Résultat
              </span>
              <span className={styles.badge}>{currentMode?.badge}</span>
            </div>
            <pre className={styles.resultContent}>{result}</pre>
          </div>
        )}

      </div>
    </div>
  )
}
