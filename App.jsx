import { useState } from 'react'
import styles from './App.module.css'

const MODES = [
  { id: 'full',    label: 'CV complet adapté',            badge: 'CV adapté' },
  { id: 'summary', label: 'Résumé / accroche personnalisée', badge: 'Accroche' },
  { id: 'skills',  label: 'Compétences clés',             badge: 'Compétences' },
  { id: 'cover',   label: 'Lettre de motivation',          badge: 'Lettre' },
]

const PROMPTS = {
  full: `Tu es un expert en recrutement et rédaction de CV. Adapte le CV suivant pour l'offre d'emploi fournie.
Réorganise, reformule et mets en avant les expériences et compétences les plus pertinentes pour cette offre.
Utilise les mots-clés de l'annonce. Garde un style professionnel et concis.
Fournis le CV adapté complet, structuré et prêt à l'emploi.`,

  summary: `Tu es un expert en recrutement. Rédige un résumé/accroche professionnelle (3-5 phrases) parfaitement adapté à cette offre d'emploi, basé sur le CV fourni. L'accroche doit capter l'attention du recruteur et mettre en avant les points les plus pertinents.`,

  skills: `Tu es un expert en recrutement. À partir du CV et de l'offre d'emploi, liste les compétences et expériences clés à mettre en avant, en expliquant brièvement pourquoi chacune est pertinente pour ce poste. Identifie aussi les éventuels manques à combler.`,

  cover: `Tu es un expert en recrutement. Rédige une lettre de motivation professionnelle, personnalisée et convaincante pour cette offre d'emploi, en te basant sur le CV fourni. Longueur : 3-4 paragraphes. Ton : professionnel mais humain.`,
}

const LOADING_PHRASES = [
  "Analyse de l'offre en cours…",
  "Identification des mots-clés…",
  "Adaptation de ton profil…",
  "Peaufinage final…",
]

export default function App() {
  const [cv, setCv] = useState('')
  const [job, setJob] = useState('')
  const [mode, setMode] = useState('full')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0])
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY

  async function generate() {
    if (!cv.trim() || !job.trim()) {
      setError('Merci de remplir ton CV et l\'offre d\'emploi 😊')
      return
    }
    if (!apiKey) {
      setError('Clé API manquante — vérifie ton fichier .env (VITE_ANTHROPIC_API_KEY)')
      return
    }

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
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 2000,
          messages: [
            {
              role: 'user',
              content: `${PROMPTS[mode]}\n\n---\nCV DU CANDIDAT :\n${cv}\n\n---\nOFFRE D'EMPLOI :\n${job}`,
            },
          ],
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error?.message || `Erreur API (${response.status})`)
      }

      const text = data.content?.map(b => b.text || '').join('') || ''
      setResult(text)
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
            Colle ton CV et l'offre d'emploi — l'IA adapte ton profil pour maximiser tes chances.
          </p>
        </header>

        <div className={styles.grid}>
          <div className={styles.card}>
            <label className={styles.cardLabel}>
              <span className={`${styles.dot} ${styles.dotPurple}`} />
              Ton CV de base
            </label>
            <textarea
              className={styles.textarea}
              value={cv}
              onChange={e => setCv(e.target.value)}
              placeholder="Colle ici ton CV complet (expériences, compétences, formations…)"
            />
          </div>

          <div className={styles.card}>
            <label className={styles.cardLabel}>
              <span className={`${styles.dot} ${styles.dotTeal}`} />
              Offre d'emploi
            </label>
            <textarea
              className={styles.textarea}
              value={job}
              onChange={e => setJob(e.target.value)}
              placeholder="Colle ici l'annonce à laquelle tu veux postuler…"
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
            disabled={loading}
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

        {error && (
          <div className={styles.errorBanner}>{error}</div>
        )}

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
