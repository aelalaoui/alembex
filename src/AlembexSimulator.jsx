import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function AlembexSimulator() {
  const [params, setParams] = useState({
    probGain: 50,
    ratioGainPerte: 1,
    numTrades: 20,
    uniteBase: 100,
    capitalDepart: 5000,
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
    let lastWasTwoConsecutiveGains = false;

    for (let i = 0; i < trades.length; i++) {
      const isGain = trades[i] === 'Gain';
      let mise = 0;

      // Vérifier si deux gains consécutifs arrivent (avant de calculer la mise)
      const willBeTwoConsecutiveGains = historique.length > 0 && 
          historique[historique.length - 1].result === 'Gain' && 
          isGain;

      // Logique de mise ALEMBEX
      if (cumulSeq === 0 || lastWasTwoConsecutiveGains) {
        // Nouvelle séquence ou séquence fermée
        mise = params.uniteBase;
        if (lastWasTwoConsecutiveGains) {
          seqNum++;
          lastWasTwoConsecutiveGains = false;
        }
      } else if (historique.length > 0 && historique[historique.length - 1].result === 'Gain') {
        // Après un gain : mise = |cumul du trade précédent| + 1 unité
        const cumulPrecedent = historique.length > 1 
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
      if (historique.length > 1 && 
          historique[historique.length - 2].result === 'Gain' && 
          isGain) {
        lastWasTwoConsecutiveGains = true;
        cumulSeq = 0;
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
    </div>
  );
}