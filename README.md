# CV Adapter ✦

Adapte ton CV à chaque offre d'emploi grâce à l'IA (Claude / Anthropic).

## Fonctionnalités

- **CV complet adapté** — reformule et réorganise ton CV pour coller à l'offre
- **Résumé / accroche** — génère une accroche percutante de 3-5 phrases
- **Compétences clés** — identifie ce que tu dois mettre en avant (et ce qui manque)
- **Lettre de motivation** — rédige une lettre personnalisée

---

## Installation & lancement en local

### 1. Cloner le repo

```bash
git clone https://github.com/TON_USERNAME/cv-adapter.git
cd cv-adapter
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configurer la clé API

```bash
cp .env.example .env
```

Ouvre le fichier `.env` et remplace la valeur par ta vraie clé API Anthropic.

**Obtenir une clé API :**
1. Va sur [console.anthropic.com](https://console.anthropic.com)
2. Crée un compte (gratuit)
3. Va dans **Settings → API Keys**
4. Clique sur **Create Key**
5. Copie la clé dans ton `.env`

> ⚠️ Ne commite jamais ton fichier `.env` — il est dans le `.gitignore`.

### 4. Lancer l'appli

```bash
npm run dev
```

L'appli tourne sur [http://localhost:3000](http://localhost:3000)

---

## Déploiement

```bash
npm run build
```

Le dossier `dist/` contient l'appli prête à déployer (Vercel, Netlify, GitHub Pages...).

> ⚠️ En production, ne pas exposer la clé API côté client. Préférer un backend (ex: Edge Function) pour les appels API.

---

## Stack

- [React 18](https://react.dev)
- [Vite 5](https://vitejs.dev)
- [Anthropic Claude API](https://docs.anthropic.com)
