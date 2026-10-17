// Moteur de simulation ALEMBEX, partagé entre l'interface React et le serveur MCP (netlify/functions/mcp.mjs)

export const PARAMS_DEFAUT = {
  probGain: 50,
  ratioGainPerte: 1,
  numTrades: 20,
  uniteBase: 100,
  capitalDepart: 5000,
  resetSeqApres: 0,
};

const arrondi2 = (x) => parseFloat(x.toFixed(2));

export function genererTrades(numTrades, probGain, random = Math.random) {
  const trades = [];
  for (let i = 0; i < numTrades; i++) {
    trades.push(random() * 100 < probGain ? 'Gain' : 'Perte');
  }
  return trades;
}

// Générateur pseudo-aléatoire déterministe (mulberry32) : un même seed redonne les mêmes trades
export function creerRandomSeede(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Les lignes de l'historique sont arrondies à 2 décimales ; la mise après un gain relit ces valeurs arrondies
export function simulerAlembex(params, trades) {
  const historique = [];
  let cumulSeq = 0;
  let cumulTotal = params.capitalDepart;
  let seqNum = 1;
  let maxCapital = params.capitalDepart;
  let maxDrawdown = 0;
  let sequenceFermee = false;
  let tradesDansSeq = 0;
  // Index du premier trade de l'historique qu'on peut relire (avance à chaque reset)
  let debutLookback = 0;
  // 0 ou vide : on ne reset jamais le cumul de séquence
  const resetSeqApres = params.resetSeqApres > 0 ? Math.floor(params.resetSeqApres) : 0;

  for (let i = 0; i < trades.length; i++) {
    const isGain = trades[i] === 'Gain';
    let mise = 0;

    // Logique de mise ALEMBEX
    if (cumulSeq === 0 || sequenceFermee) {
      // Nouvelle séquence ou séquence fermée
      mise = params.uniteBase;
      if (sequenceFermee) {
        seqNum++;
        tradesDansSeq = 0;
        sequenceFermee = false;
      }
    } else if (historique.length > 0 && historique[historique.length - 1].result === 'Gain') {
      // Après un gain : mise = |cumul du trade précédent| + 1 unité
      // Après un reset, on ne relit pas le cumul de la séquence abandonnée
      const cumulPrecedent = historique.length - 2 >= debutLookback
        ? historique[historique.length - 2].cumulSeq
        : 0;
      mise = Math.abs(cumulPrecedent) + params.uniteBase;
    } else {
      // Après une perte : revenir à l'unité de base
      mise = params.uniteBase;
    }

    // Calcul du P&L
    const pnl = isGain ? mise * params.ratioGainPerte : -mise;
    cumulSeq += pnl;
    cumulTotal += pnl;
    tradesDansSeq++;

    // Drawdown
    if (cumulTotal > maxCapital) {
      maxCapital = cumulTotal;
    }
    const drawdown = maxCapital - cumulTotal;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }

    historique.push({
      num: i + 1,
      seq: seqNum,
      mise: arrondi2(mise),
      result: trades[i],
      pnl: arrondi2(pnl),
      cumulSeq: arrondi2(cumulSeq),
      cumulTotal: arrondi2(cumulTotal),
      drawdown: arrondi2(drawdown),
    });

    // Vérifier si deux gains consécutifs = fermeture de séquence
    if (historique.length - 2 >= debutLookback &&
        historique[historique.length - 2].result === 'Gain' &&
        isGain) {
      sequenceFermee = true;
      cumulSeq = 0;
    } else if (resetSeqApres > 0 && tradesDansSeq >= resetSeqApres) {
      // Reset de la série perdante : on abandonne la séquence après N trades
      sequenceFermee = true;
      cumulSeq = 0;
      debutLookback = historique.length;
    }
  }

  const nombreGains = trades.filter(t => t === 'Gain').length;

  return {
    historique,
    capitalFinal: cumulTotal,
    gainTotal: cumulTotal - params.capitalDepart,
    maxDrawdown,
    winRate: trades.length > 0 ? (nombreGains / trades.length) * 100 : 0,
    nombreGains,
    nombreSequences: trades.length > 0 ? seqNum : 0,
  };
}
