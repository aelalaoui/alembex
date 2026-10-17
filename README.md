# 📊 ALEMBEX Simulator

Un simulateur interactif de la stratégie de trading **ALEMBEX** - un système de gestion de risque basé sur les séquences et les unités de base.

![React](https://img.shields.io/badge/React-18-blue?logo=react)
![Recharts](https://img.shields.io/badge/Recharts-2.x-green)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.x-38B2AC?logo=tailwind-css)

## 🎯 À propos

ALEMBEX Simulator est une application web React qui simule et analyse les performances d'une stratégie de trading mécanique. Elle permet de tester différents paramètres et d'observer l'impact sur votre capital grâce à des visualisations en temps réel.

## ✨ Fonctionnalités

- **Simulation paramétrable** : Ajustez la probabilité de gain, le ratio gain/perte, le nombre de trades, etc.
- **Logique ALEMBEX** : Implémentation complète du système de séquences et d'augmentation des mises
- **Visualisations graphiques** : Courbes de capital et de drawdown en temps réel
- **Historique détaillé** : Tableau complet de tous les trades avec statistiques
- **Statistiques clés** : Capital final, Gain total, Maximum Drawdown, Win Rate
- **Persistence des données** : Conservez les mêmes résultats aléatoires pour comparer différents paramètres

## 🚀 Installation

### Prérequis
- Node.js (v14+)
- npm ou yarn

### Étapes

```bash
# Cloner le repository
git clone https://github.com/yourusername/alembex.git
cd alembex

# Installer les dépendances
npm install

# Lancer l'application
npm start
```

L'application s'ouvrira automatiquement à `http://localhost:3000`

## 📖 Utilisation

### Paramètres de simulation

| Paramètre | Description | Défaut |
|-----------|-------------|--------|
| **Probabilité de gain (%)** | Pourcentage de trades gagnants | 50% |
| **Ratio Gain/Perte** | Rapport entre gains et pertes | 1.0 |
| **Nombre de trades** | Nombre total de trades à simuler | 20 |
| **Unité de base ($)** | Mise initiale de base | 100$ |
| **Capital de départ ($)** | Capital initial | 5000$ |
| **Reset Cumul Seq après N trades** | Abandonne la séquence en cours après N trades sans fermeture (Cumul Seq repart à 0). 0 ou vide = jamais | 0 |

### Logique ALEMBEX

La stratégie ALEMBEX fonctionne selon les règles suivantes :

1. **Nouvelle séquence** : La première mise est égale à l'unité de base
2. **Après un gain** : La mise = |cumul du trade précédent| + 1 unité de base
3. **Après une perte** : Retour à l'unité de base
4. **Fermeture de séquence** : Deux gains consécutifs ferment la séquence et en démarrent une nouvelle

### Actions disponibles

| Bouton | Description |
|--------|-------------|
| **▶ Lancer Simulation** | Exécute une nouvelle simulation |
| **↻ Réinitialiser** | Réinitialise tous les paramètres et résultats |
| **☑ Conserver les données** | Réutilise les mêmes trades pour comparer |

## 📊 Résultats affichés

### Statistiques

- **Capital Final** : Votre capital après tous les trades
- **Gain Total** : Différence entre capital final et initial
- **Max Drawdown** : Perte maximale depuis un sommet
- **Win Rate** : Pourcentage de trades gagnants

### Graphiques

- **Courbe de Capital** : Évolution du capital (vert)
- **Courbe de Drawdown** : Perte par rapport au plus haut (rouge)

### Historique des trades

Tableau détaillé avec : N° du trade, Séquence, Mise, Résultat, P&L, Cumul séquence, Cumul total

## 🤖 Serveur MCP (pour agents IA)

Le simulateur est exposé comme serveur [MCP](https://modelcontextprotocol.io) (transport Streamable HTTP) via une Netlify Function :

```
https://<ton-site>.netlify.app/mcp
```

### Accès

L'endpoint est protégé par clé API :

1. Dans Netlify (*Site configuration > Environment variables*), créer `MCP_API_KEYS` avec une ou plusieurs clés séparées par des virgules (une par agent, pour pouvoir en révoquer une seule). Sans cette variable, `/mcp` refuse tous les appels (503).
2. Chaque agent envoie `Authorization: Bearer <clé>` ; sinon il reçoit une 401.

Exemple de configuration client (Claude Code) :

```bash
claude mcp add --transport http alembex https://<ton-site>.netlify.app/mcp --header "Authorization: Bearer <clé>"
```

Une limite de débit Netlify s'applique en plus : 60 appels par minute et par IP (réponse 429 au-delà).

### Outil `simuler_alembex`

Entrée JSON (tous les champs sont optionnels, valeurs par défaut identiques à l'interface) :

```json
{
  "probGain": 50,
  "ratioGainPerte": 1,
  "numTrades": 100,
  "uniteBase": 100,
  "capitalDepart": 5000,
  "resetSeqApres": 8,
  "seed": 42,
  "inclureHistorique": false
}
```

- `seed` : rejoue exactement le même tirage (pratique pour comparer des paramètres). Généré et renvoyé s'il est absent.
- `trades` : tableau de `"Gain"` / `"Perte"` pour imposer la suite de trades (remplace `probGain`, `numTrades` et `seed`).
- `inclureHistorique` : `false` par défaut ; l'historique n'est disponible que jusqu'à 1 000 trades.
- Maximum 10 000 trades par appel.

Réponse JSON : `parametres` (paramètres effectifs + seed), `statistiques` (capital final, gain total, max drawdown, win rate, nombre de séquences, mise max, capital min…) et `historique` (trade par trade, si demandé).

## 🛠 Technologies

- **React** - Interface utilisateur
- **Recharts** - Graphiques interactifs
- **Tailwind CSS** - Styling

## 📁 Structure

```
alembex/
├── src/
│   ├── AlembexSimulator.jsx   # Composant principal
│   ├── App.jsx                # Application racine
│   └── index.css              # Styles Tailwind
├── public/
├── package.json
└── README.md
```

## 📝 Licence

MIT License

---

⚠️ **Disclaimer** : Ce simulateur est à titre éducatif uniquement. Le trading comporte des risques.

