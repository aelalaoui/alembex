import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function AlembexSimulator() {
  const [params, setParams] = useState({
    probGain: 50,
    ratioGainPerte: 1,
    numTrades: 20,
    uniteBase: 100,
    capitalDepart: 5000,
    resetSeqApres: 0,
  });

  const [results, setResults] = useState(null);
  const [keepPrevious, setKeepPrevious] = useState(false);
  const [previousData, setPreviousData] = useState(null);

  const generateRandomTrades = (numTrades, probGain) => {
    const trades = [];
    for (let i = 0; i < numTrades; i++) {
      trades.push(Math.random() * 100 < probGain ? 'Gain' : 'Perte');
    }
    return trades;
  };

  const runSimulation = () => {
    let trades;
    
    if (keepPrevious && previousData) {
      trades = previousData.trades;
    } else {
      trades = generateRandomTrades(params.numTrades, params.probGain);
      setPreviousData({ trades });
    }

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
          ? parseFloat(historique[historique.length - 2].cumulSeq)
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

      historique.push({
        num: i + 1,
        seq: seqNum,
        mise: mise.toFixed(2),
        result: trades[i],
        pnl: pnl.toFixed(2),
        cumulSeq: cumulSeq.toFixed(2),
        cumulTotal: cumulTotal.toFixed(2),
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

      // Drawdown
      if (cumulTotal > maxCapital) {
        maxCapital = cumulTotal;
      }
      const drawdown = maxCapital - cumulTotal;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    }

    // Préparer les données pour le graphique
    let totalAccum = params.capitalDepart;
    let maxCap = params.capitalDepart;
    const chartData = [{ trade: 0, gain: params.capitalDepart, drawdown: 0 }];

    for (let i = 0; i < historique.length; i++) {
      totalAccum = parseFloat(historique[i].cumulTotal);
      if (totalAccum > maxCap) maxCap = totalAccum;
      const currentDrawdown = maxCap - totalAccum;
      chartData.push({
        trade: i + 1,
        gain: totalAccum,
        drawdown: currentDrawdown,
      });
    }

    setResults({
      historique,
      chartData,
      maxDrawdown: maxDrawdown.toFixed(2),
      finalCapital: cumulTotal.toFixed(2),
      totalGain: (cumulTotal - params.capitalDepart).toFixed(2),
      winRate: ((trades.filter(t => t === 'Gain').length / trades.length) * 100).toFixed(2),
    });
  };

  const handleParamChange = (param, value) => {
    setParams({ ...params, [param]: parseFloat(value) });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-8">Simulateur ALEMBEX</h1>

        {/* Paramètres */}
        <div className="bg-slate-700 rounded-lg p-6 mb-8">
          <h2 className="text-2xl font-bold text-white mb-6">Paramètres</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="block text-white font-semibold mb-2">Probabilité de gain (%)</label>
              <input
                type="number"
                value={params.probGain}
                onChange={(e) => handleParamChange('probGain', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="0"
                max="100"
              />
            </div>
            <div>
              <label className="block text-white font-semibold mb-2">Ratio Gain/Perte</label>
              <input
                type="number"
                value={params.ratioGainPerte}
                onChange={(e) => handleParamChange('ratioGainPerte', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="0.1"
                step="0.1"
              />
            </div>
            <div>
              <label className="block text-white font-semibold mb-2">Nombre de trades</label>
              <input
                type="number"
                value={params.numTrades}
                onChange={(e) => handleParamChange('numTrades', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="1"
              />
            </div>
            <div>
              <label className="block text-white font-semibold mb-2">Unité de base ($)</label>
              <input
                type="number"
                value={params.uniteBase}
                onChange={(e) => handleParamChange('uniteBase', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="1"
              />
            </div>
            <div>
              <label className="block text-white font-semibold mb-2">Capital de départ ($)</label>
              <input
                type="number"
                value={params.capitalDepart}
                onChange={(e) => handleParamChange('capitalDepart', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="1"
              />
            </div>
            <div>
              <label className="block text-white font-semibold mb-2">Reset Cumul Seq après N trades</label>
              <input
                type="number"
                value={Number.isNaN(params.resetSeqApres) ? '' : params.resetSeqApres}
                onChange={(e) => handleParamChange('resetSeqApres', e.target.value)}
                className="w-full px-4 py-2 rounded bg-slate-600 text-white border border-slate-500 focus:border-blue-400"
                min="0"
                step="1"
                placeholder="0 = jamais"
              />
            </div>
          </div>

          {/* Checkbox */}
          <div className="mt-6 flex items-center">
            <input
              type="checkbox"
              id="keepPrevious"
              checked={keepPrevious}
              onChange={(e) => setKeepPrevious(e.target.checked)}
              className="w-5 h-5 rounded"
            />
            <label htmlFor="keepPrevious" className="ml-3 text-white font-semibold">
              Conserver les mêmes données de la simulation précédente
            </label>
          </div>

          {/* Boutons */}
          <div className="mt-6 flex gap-4">
            <button
              onClick={runSimulation}
              className="px-6 py-3 bg-green-500 hover:bg-green-600 text-white font-bold rounded transition"
            >
              ▶ Lancer Simulation
            </button>
            <button
              onClick={() => {
                setPreviousData(null);
                setResults(null);
                setKeepPrevious(false);
              }}
              className="px-6 py-3 bg-slate-600 hover:bg-slate-500 text-white font-bold rounded transition"
            >
              ↻ Réinitialiser
            </button>
          </div>
        </div>

        {/* Résultats */}
        {results && (
          <>
            {/* Statistiques */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-slate-700 p-4 rounded">
                <p className="text-slate-300 text-sm">Capital Final</p>
                <p className={`text-2xl font-bold ${parseFloat(results.finalCapital) >= params.capitalDepart ? 'text-green-400' : 'text-red-400'}`}>
                  ${results.finalCapital}
                </p>
              </div>
              <div className="bg-slate-700 p-4 rounded">
                <p className="text-slate-300 text-sm">Gain Total</p>
                <p className={`text-2xl font-bold ${parseFloat(results.totalGain) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  ${results.totalGain}
                </p>
              </div>
              <div className="bg-slate-700 p-4 rounded">
                <p className="text-slate-300 text-sm">Max Drawdown</p>
                <p className="text-2xl font-bold text-yellow-400">${results.maxDrawdown}</p>
              </div>
              <div className="bg-slate-700 p-4 rounded">
                <p className="text-slate-300 text-sm">Win Rate</p>
                <p className="text-2xl font-bold text-blue-400">{results.winRate}%</p>
              </div>
            </div>

            {/* Graphiques */}
            <div className="bg-slate-700 rounded-lg p-6 mb-8">
              <h2 className="text-2xl font-bold text-white mb-6">Courbes de Performance</h2>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={results.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis dataKey="trade" stroke="#cbd5e1" />
                  <YAxis stroke="#cbd5e1" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#334155', border: 'none', borderRadius: '8px', color: '#e2e8f0' }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="gain" stroke="#10b981" name="Capital" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="drawdown" stroke="#ef4444" name="Drawdown" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Historique des trades */}
            <div className="bg-slate-700 rounded-lg p-6 overflow-x-auto">
              <h2 className="text-2xl font-bold text-white mb-6">Historique des Trades</h2>
              <table className="w-full text-sm text-slate-200">
                <thead className="bg-slate-600 text-white">
                  <tr>
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left">Seq</th>
                    <th className="px-4 py-3 text-right">Mise</th>
                    <th className="px-4 py-3 text-left">Résultat</th>
                    <th className="px-4 py-3 text-right">P&L</th>
                    <th className="px-4 py-3 text-right">Cumul Seq</th>
                    <th className="px-4 py-3 text-right">Cumul Total</th>
                  </tr>
                </thead>
                <tbody>
                  {results.historique.map((trade, idx) => (
                    <tr key={idx} className={`border-t border-slate-600 ${idx % 2 === 0 ? 'bg-slate-800' : 'bg-slate-700'}`}>
                      <td className="px-4 py-3">{trade.num}</td>
                      <td className="px-4 py-3">{trade.seq}</td>
                      <td className="px-4 py-3 text-right font-semibold">${trade.mise}</td>
                      <td className="px-4 py-3">
                        <span className={trade.result === 'Gain' ? 'text-green-400' : 'text-red-400'}>
                          {trade.result === 'Gain' ? '📈' : '📉'} {trade.result}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-right font-semibold ${parseFloat(trade.pnl) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${trade.pnl}
                      </td>
                      <td className={`px-4 py-3 text-right font-semibold ${parseFloat(trade.cumulSeq) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${trade.cumulSeq}
                      </td>
                      <td className={`px-4 py-3 text-right font-semibold ${parseFloat(trade.cumulTotal) >= params.capitalDepart ? 'text-green-400' : 'text-red-400'}`}>
                        ${trade.cumulTotal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto mt-12 pt-8 border-t border-slate-700">
        <div className="text-center">
          <p className="text-slate-300 mb-3">
            Développé par <span className="font-semibold text-white">Adil EL ALAOUI</span>
          </p>
          <div className="flex justify-center items-center gap-6 mb-4">
            <a
              href="https://portfolio-adil-el-alaoui.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 transition font-medium flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 0C4.477 0 0 4.477 0 10c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0110 4.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C17.137 18.163 20 14.418 20 10c0-5.523-4.477-10-10-10z"/>
              </svg>
              Portfolio
            </a>
            <a
              href="mailto:adil.el.alaoui.89@gmail.com"
              className="text-green-400 hover:text-green-300 transition font-medium flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Me contacter
            </a>
          </div>
          <p className="text-slate-400 text-sm">
            © {new Date().getFullYear()} - Tous droits réservés
          </p>
        </div>
      </footer>
    </div>
  );
}