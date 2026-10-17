// Serveur MCP (transport Streamable HTTP, sans état) exposant le moteur de simulation ALEMBEX
// Endpoint : POST /mcp — messages JSON-RPC 2.0, réponses en application/json
// Accès réservé aux appels portant "Authorization: Bearer <clé>", clé listée dans MCP_API_KEYS

import { createHash, timingSafeEqual } from 'node:crypto';
import { PARAMS_DEFAUT, genererTrades, creerRandomSeede, simulerAlembex } from '../../src/simulation.js';

const VERSIONS_PROTOCOLE = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_TRADES = 10000;
const MAX_TRADES_HISTORIQUE = 1000;
const NOM_OUTIL = 'simuler_alembex';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
};

const OUTIL = {
  name: NOM_OUTIL,
  title: 'Simulation ALEMBEX',
  description:
    "Simule la stratégie de money management ALEMBEX sur une suite de trades et renvoie les statistiques " +
    "(capital final, gain total, max drawdown, win rate, capital minimum...) et l'historique trade par trade. " +
    "Règles : une séquence démarre à 1 unité de base ; après un gain, mise = |cumul de séquence du trade " +
    "d'avant le précédent| + 1 unité ; après une perte, retour à 1 unité ; deux gains consécutifs ferment la " +
    "séquence ; si resetSeqApres > 0, la séquence est abandonnée (cumul remis à 0) après ce nombre de trades. " +
    "Les trades sont tirés au hasard selon probGain (rejouables avec le même seed), ou imposés via 'trades'.",
  inputSchema: {
    type: 'object',
    properties: {
      probGain: { type: 'number', minimum: 0, maximum: 100, default: PARAMS_DEFAUT.probGain, description: 'Probabilité de gain en %' },
      ratioGainPerte: { type: 'number', exclusiveMinimum: 0, default: PARAMS_DEFAUT.ratioGainPerte, description: 'Gain = mise × ratio, perte = mise' },
      numTrades: { type: 'integer', minimum: 1, maximum: MAX_TRADES, default: PARAMS_DEFAUT.numTrades, description: 'Nombre de trades tirés au hasard (ignoré si trades est fourni)' },
      uniteBase: { type: 'number', exclusiveMinimum: 0, default: PARAMS_DEFAUT.uniteBase, description: 'Unité de base en $' },
      capitalDepart: { type: 'number', exclusiveMinimum: 0, default: PARAMS_DEFAUT.capitalDepart, description: 'Capital de départ en $' },
      resetSeqApres: { type: ['integer', 'null'], minimum: 0, default: PARAMS_DEFAUT.resetSeqApres, description: 'Abandonne la séquence après N trades sans fermeture. 0 ou null = jamais' },
      seed: { type: 'integer', minimum: 0, maximum: 4294967295, description: 'Graine du tirage aléatoire, pour rejouer exactement la même suite de trades. Générée si absente et renvoyée dans la réponse' },
      trades: {
        type: 'array',
        items: { type: 'string', enum: ['Gain', 'Perte'] },
        minItems: 1,
        maxItems: MAX_TRADES,
        description: 'Suite de trades imposée. Si fournie, probGain, numTrades et seed sont ignorés',
      },
      inclureHistorique: { type: 'boolean', default: false, description: `Inclure l'historique trade par trade dans la réponse (possible jusqu'à ${MAX_TRADES_HISTORIQUE} trades)` },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const arrondi2 = (x) => Math.round(x * 100) / 100;

class ErreurParametre extends Error {}

function lireNombre(args, cle, { entier = false, min, max, minExclu } = {}) {
  const valeur = args[cle] ?? PARAMS_DEFAUT[cle];
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) {
    throw new ErreurParametre(`'${cle}' doit être un nombre`);
  }
  if (entier && !Number.isInteger(valeur)) throw new ErreurParametre(`'${cle}' doit être un entier`);
  if (min !== undefined && valeur < min) throw new ErreurParametre(`'${cle}' doit être >= ${min}`);
  if (max !== undefined && valeur > max) throw new ErreurParametre(`'${cle}' doit être <= ${max}`);
  if (minExclu !== undefined && valeur <= minExclu) throw new ErreurParametre(`'${cle}' doit être > ${minExclu}`);
  return valeur;
}

function lireArguments(args = {}) {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    throw new ErreurParametre('Les arguments doivent être un objet JSON');
  }
  const inconnus = Object.keys(args).filter(cle => !(cle in OUTIL.inputSchema.properties));
  if (inconnus.length > 0) {
    throw new ErreurParametre(`Paramètre(s) inconnu(s) : ${inconnus.join(', ')}`);
  }

  const params = {
    probGain: lireNombre(args, 'probGain', { min: 0, max: 100 }),
    ratioGainPerte: lireNombre(args, 'ratioGainPerte', { minExclu: 0 }),
    numTrades: lireNombre(args, 'numTrades', { entier: true, min: 1, max: MAX_TRADES }),
    uniteBase: lireNombre(args, 'uniteBase', { minExclu: 0 }),
    capitalDepart: lireNombre(args, 'capitalDepart', { minExclu: 0 }),
    resetSeqApres: lireNombre(args, 'resetSeqApres', { entier: true, min: 0 }),
  };

  const inclureHistorique = args.inclureHistorique ?? false;
  if (typeof inclureHistorique !== 'boolean') throw new ErreurParametre("'inclureHistorique' doit être un booléen");

  if (args.trades !== undefined) {
    const { trades } = args;
    if (!Array.isArray(trades) || trades.length < 1 || trades.length > MAX_TRADES) {
      throw new ErreurParametre(`'trades' doit être un tableau de 1 à ${MAX_TRADES} éléments`);
    }
    if (trades.some(t => t !== 'Gain' && t !== 'Perte')) {
      throw new ErreurParametre("'trades' ne doit contenir que \"Gain\" ou \"Perte\"");
    }
    params.numTrades = trades.length;
  }

  if (inclureHistorique && params.numTrades > MAX_TRADES_HISTORIQUE) {
    throw new ErreurParametre(
      `L'historique n'est disponible que jusqu'à ${MAX_TRADES_HISTORIQUE} trades : réduire numTrades ou passer inclureHistorique à false`,
    );
  }

  if (args.trades !== undefined) {
    return { params, trades: args.trades, seed: null, inclureHistorique };
  }

  const seed = args.seed ?? Math.floor(Math.random() * 4294967296);
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
    throw new ErreurParametre("'seed' doit être un entier entre 0 et 4294967295");
  }
  const trades = genererTrades(params.numTrades, params.probGain, creerRandomSeede(seed));
  return { params, trades, seed, inclureHistorique };
}

function executerSimulation(args) {
  const { params, trades, seed, inclureHistorique } = lireArguments(args);
  const simulation = simulerAlembex(params, trades);
  const { historique } = simulation;

  const resultat = {
    parametres: { ...params, seed, tradesImposes: seed === null },
    statistiques: {
      capitalFinal: arrondi2(simulation.capitalFinal),
      gainTotal: arrondi2(simulation.gainTotal),
      maxDrawdown: arrondi2(simulation.maxDrawdown),
      winRate: arrondi2(simulation.winRate),
      nombreTrades: trades.length,
      nombreGains: simulation.nombreGains,
      nombrePertes: trades.length - simulation.nombreGains,
      nombreSequences: simulation.nombreSequences,
      miseMax: Math.max(...historique.map(t => t.mise)),
      capitalMin: Math.min(params.capitalDepart, ...historique.map(t => t.cumulTotal)),
    },
  };
  if (inclureHistorique) resultat.historique = historique;
  return resultat;
}

function appelerOutil(params = {}) {
  if (params.name !== NOM_OUTIL) {
    return { erreur: { code: -32602, message: `Outil inconnu : ${params.name}` } };
  }
  try {
    const resultat = executerSimulation(params.arguments);
    return {
      result: {
        content: [{ type: 'text', text: JSON.stringify(resultat) }],
        structuredContent: resultat,
      },
    };
  } catch (e) {
    if (!(e instanceof ErreurParametre)) throw e;
    return {
      result: {
        content: [{ type: 'text', text: JSON.stringify({ erreur: e.message }) }],
        isError: true,
      },
    };
  }
}

function traiterMessage(message) {
  const estRequete = message && typeof message === 'object' && message.jsonrpc === '2.0' && typeof message.method === 'string';
  if (!estRequete) {
    // Réponses envoyées par le client ou message invalide sans id : rien à renvoyer
    if (message && typeof message === 'object' && 'id' in message && !('result' in message || 'error' in message)) {
      return { jsonrpc: '2.0', id: message.id ?? null, error: { code: -32600, message: 'Requête JSON-RPC invalide' } };
    }
    return null;
  }
  // Notification (pas d'id) : pas de réponse
  if (message.id === undefined) return null;

  const repondre = (result) => ({ jsonrpc: '2.0', id: message.id, result });
  const erreur = (code, msg) => ({ jsonrpc: '2.0', id: message.id, error: { code, message: msg } });

  switch (message.method) {
    case 'initialize': {
      const demandee = message.params?.protocolVersion;
      return repondre({
        protocolVersion: VERSIONS_PROTOCOLE.includes(demandee) ? demandee : VERSIONS_PROTOCOLE[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'alembex-simulator', title: 'ALEMBEX Simulator', version: '1.0.0' },
        instructions: `Utilise l'outil ${NOM_OUTIL} pour simuler la stratégie ALEMBEX. Passe un seed pour rejouer le même tirage avec d'autres paramètres.`,
      });
    }
    case 'ping':
      return repondre({});
    case 'tools/list':
      return repondre({ tools: [OUTIL] });
    case 'tools/call': {
      const { result, erreur: err } = appelerOutil(message.params);
      return err ? erreur(err.code, err.message) : repondre(result);
    }
    default:
      return erreur(-32601, `Méthode inconnue : ${message.method}`);
  }
}

const reponseJson = (corps, status = 200, headers = {}) =>
  new Response(JSON.stringify(corps), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS, ...headers },
  });

const empreinte = (valeur) => createHash('sha256').update(valeur).digest();

// Comparaison à temps constant sur les empreintes, pour ne rien révéler de la clé ni de sa longueur
function cleAutorisee(req, clesAutorisees) {
  const [schema, cle] = (req.headers.get('authorization') ?? '').split(' ');
  if (schema !== 'Bearer' || !cle) return false;
  const recue = empreinte(cle);
  return clesAutorisees.some(autorisee => timingSafeEqual(recue, empreinte(autorisee)));
}

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  // Sans clé configurée, l'endpoint reste fermé plutôt que public
  const clesAutorisees = (process.env.MCP_API_KEYS ?? '').split(',').map(c => c.trim()).filter(Boolean);
  if (clesAutorisees.length === 0) {
    return reponseJson({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Serveur MCP non configuré' } }, 503);
  }
  if (!cleAutorisee(req, clesAutorisees)) {
    return reponseJson(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Clé API manquante ou invalide' } },
      401,
      { 'WWW-Authenticate': 'Bearer' },
    );
  }
  if (req.method !== 'POST') {
    // Pas de flux SSE ni de session : seul POST est supporté
    return reponseJson(
      { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Méthode HTTP non autorisée, utiliser POST' } },
      405,
      { Allow: 'POST, OPTIONS' },
    );
  }

  let corps;
  try {
    corps = await req.json();
  } catch {
    return reponseJson({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON invalide' } }, 400);
  }

  const messages = Array.isArray(corps) ? corps : [corps];
  const reponses = messages.map(traiterMessage).filter(Boolean);

  if (reponses.length === 0) {
    return new Response(null, { status: 202, headers: CORS });
  }
  return reponseJson(Array.isArray(corps) ? reponses : reponses[0]);
};

export const config = {
  path: '/mcp',
  // Limite de débit appliquée par Netlify avant l'exécution de la fonction (réponse 429 au-delà)
  rateLimit: {
    windowLimit: 60,
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
};
