import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, 
  Users, 
  Settings, 
  Trophy, 
  Play, 
  ChevronRight, 
  AlertCircle,
  BarChart3,
  DollarSign,
  Building2,
  Zap,
  Lock
} from 'lucide-react';
import { FinancialState, Question, GameConfig, Option, Impact } from './types';
import { DEFAULT_CONFIG, MOCK_QUESTIONS } from './constants';

// --- Financial Engine ---
const calculateFinancials = (base: Partial<FinancialState>, impacts: Impact[] = []): FinancialState => {
  const state = { ...base } as FinancialState;

  // Apply impacts
  impacts.forEach(impact => {
    const current = state[impact.field] || 0;
    if (impact.type === 'fixed') {
      (state[impact.field] as number) = current + impact.value;
    } else {
      (state[impact.field] as number) = current * (1 + impact.value / 100);
    }
  });

  // Cascade Logic based on hierarchy
  
  // 1. Quebra Total
  state.quebraTotal = (state.quebraConhecida || 0) + 
                      (state.quebraDesconhecida || 0) + 
                      (state.compensacaoQuebra || 0);

  // 2. Margem Total (Now only Front Office + Marca Própria)
  state.margemTotal = (state.margemFrontOffice || 0) + 
                      (state.marcaPropria || 0);

  // 3. Contribuição Total (CT) (Now includes the items that moved up)
  state.totalContribution = state.margemTotal +
                            (state.descontosComerciais || 0) + 
                            (state.receitasComerciais || 0) + 
                            (state.descontosClientes || 0) + 
                            (state.logisticaSPV || 0) + 
                            state.quebraTotal;

  // 4. Encargos de Funcionamento
  state.operatingCosts = (state.eletricidade || 0) + 
                         (state.limpeza || 0) + 
                         (state.seguranca || 0) + 
                         (state.manutencaoEquip || 0);

  // 5. Outros Encargos Actividade
  state.otherCharges = (state.publicidade || 0) + 
                       (state.dadosInformatica || 0);

  // 6. EBITDA (Resultado Final)
  state.ebitda = state.totalContribution + 
                 (state.personnelCosts || 0) + 
                 state.operatingCosts + 
                 (state.realEstateCosts || 0) + 
                 state.otherCharges;

  return state;
};

// --- Components ---

const FinancialRow = ({ 
  label, 
  value, 
  budget, 
  isTotal = false, 
  depth = 0 
}: { 
  label: string, 
  value: number, 
  budget: number, 
  isTotal?: boolean, 
  depth?: number 
}) => {
  const [highlight, setHighlight] = useState<'positive' | 'negative' | null>(null);
  const prevValue = React.useRef(value);

  useEffect(() => {
    if (value !== prevValue.current) {
      const diff = value - prevValue.current;
      // For costs (negative), a positive diff means cost decreased (good)
      // For revenue (positive), a positive diff means revenue increased (good)
      // So diff > 0 is always positive effect in this model
      setHighlight(diff > 0 ? 'positive' : 'negative');
      const timer = setTimeout(() => setHighlight(null), 1000);
      prevValue.current = value;
      return () => clearTimeout(timer);
    }
  }, [value]);

  const getStatusColor = () => {
    const diff = value - budget;
    const threshold = Math.abs(budget) * 0.02; // 2% threshold
    
    if (value >= budget) return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]';
    if (value >= budget - threshold) return 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)]';
    return 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]';
  };

  return (
    <motion.div 
      initial={false}
      animate={{
        backgroundColor: highlight === 'positive' 
          ? 'rgba(16, 185, 129, 0.15)' 
          : highlight === 'negative' 
          ? 'rgba(244, 63, 94, 0.15)' 
          : isTotal ? 'rgba(24, 24, 27, 0.4)' : 'transparent',
      }}
      transition={{ duration: 0.3 }}
      className={`flex items-center py-1.5 border-b border-zinc-800/30 relative overflow-hidden ${isTotal ? 'font-bold text-emerald-400 px-2 -mx-2 mt-1' : ''} ${depth > 0 ? 'text-zinc-300 text-sm' : 'text-zinc-200'}`} 
      style={{ paddingLeft: `${depth * 1.25}rem` }}
    >
      {highlight && (
        <motion.div
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 0.5, ease: "linear" }}
          className={`absolute inset-0 pointer-events-none opacity-20 bg-gradient-to-r from-transparent ${highlight === 'positive' ? 'via-emerald-400' : 'via-rose-400'} to-transparent`}
        />
      )}
      
      <span className="flex-1 font-mono uppercase tracking-wider text-[10px] opacity-80 flex items-center gap-2">
        {depth > 0 && <span className="text-zinc-600">{'└─ '.repeat(depth)}</span>}
        {label}
      </span>
      <div className="flex gap-8 min-w-[240px] justify-end items-center">
        <div className="flex items-center gap-2 w-24 justify-end">
          <div className={`w-2 h-2 rounded-full transition-colors duration-500 ${getStatusColor()}`} />
          <span className={`font-mono tabular-nums transition-colors duration-300 ${highlight === 'positive' ? 'text-emerald-400' : highlight === 'negative' ? 'text-rose-400' : ''}`}>
            {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(value)}
          </span>
        </div>
        <span className="font-mono tabular-nums w-24 text-right text-zinc-500">
          {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(budget)}
        </span>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [gameState, setGameState] = useState<'start' | 'playing' | 'end' | 'admin'>('start');
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [accumulatedImpacts, setAccumulatedImpacts] = useState<Impact[]>([]);
  const [history, setHistory] = useState<{question: string, description: string}[]>([]);
  const [playerName, setPlayerName] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [showAdminError, setShowAdminError] = useState(false);

  // Derived Financials
  const currentFinancials = useMemo(() => 
    calculateFinancials(config.startingValues, accumulatedImpacts), 
  [config.startingValues, accumulatedImpacts]);

  const budgetFinancials = useMemo(() => 
    calculateFinancials(config.budgetValues, []), 
  [config.budgetValues]);

  const ebitdaGap = budgetFinancials.ebitda - currentFinancials.ebitda;

  const questions = useMemo(() => {
    return [...MOCK_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, config.questionsPerRound);
  }, [config.questionsPerRound, gameState === 'playing']); // Re-shuffle when game starts

  const handleOptionSelect = (option: Option) => {
    const rand = Math.random();
    let cumulativeProb = 0;
    let selectedOutcome = option.outcomes[0];

    for (const outcome of option.outcomes) {
      cumulativeProb += outcome.probability;
      if (rand <= cumulativeProb) {
        selectedOutcome = outcome;
        break;
      }
    }

    const currentEbitdaGap = budgetFinancials.ebitda - currentFinancials.ebitda;
    const boost = currentEbitdaGap > 50000 ? 1.2 : 1.0;

    const boostedImpacts = selectedOutcome.impacts.map(imp => ({
      ...imp,
      value: imp.value > 0 ? imp.value * boost : imp.value
    }));

    setAccumulatedImpacts(prev => [...prev, ...boostedImpacts]);
    setHistory(prev => [...prev, { 
      question: questions[currentQuestionIndex].text, 
      description: selectedOutcome.description 
    }]);

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      setGameState('end');
    }
  };

  const resetGame = () => {
    setAccumulatedImpacts([]);
    setCurrentQuestionIndex(0);
    setHistory([]);
    setGameState('start');
  };

  const handleAdminAccess = () => {
    if (adminCode === '1234') {
      setGameState('admin');
      setShowAdminError(false);
    } else {
      setShowAdminError(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 selection:bg-emerald-500/30">
      {/* Header */}
      <nav className="border-b border-zinc-800 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center">
              <TrendingUp className="text-black w-5 h-5" />
            </div>
            <h1 className="font-bold tracking-tighter text-xl uppercase italic">INSCO <span className="text-emerald-500">FINANCEIRO</span></h1>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setGameState('admin')}
              className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-500 hover:text-zinc-200"
            >
              <Settings size={20} />
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Game Area */}
        <div className="lg:col-span-7 space-y-6">
          <AnimatePresence mode="wait">
            {gameState === 'start' && (
              <motion.div 
                key="start"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center space-y-8"
              >
                <div className="space-y-4">
                  <h2 className="text-4xl font-bold tracking-tight">Pronto para gerir a loja?</h2>
                  <p className="text-zinc-400 max-w-md mx-auto">
                    Assume o controlo da performance financeira. Toma decisões estratégicas para atingir o EBITDA alvo.
                  </p>
                </div>
                <div className="max-w-xs mx-auto space-y-4">
                  <input 
                    type="text" 
                    placeholder="Introduz o teu nome"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all font-mono"
                  />
                  <button 
                    onClick={() => setGameState('playing')}
                    disabled={!playerName}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:hover:bg-emerald-500 text-black font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                  >
                    <Play size={20} fill="currentColor" />
                    INICIAR SIMULAÇÃO
                  </button>
                </div>
              </motion.div>
            )}

            {gameState === 'playing' && (
              <motion.div 
                key="playing"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
                    Decisão {currentQuestionIndex + 1} de {questions.length}
                  </span>
                  <div className="h-1 w-32 bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-500 transition-all duration-500" 
                      style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 space-y-8">
                  <div className="space-y-2">
                    <span className="text-emerald-500 text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-emerald-500/10 rounded">
                      {questions[currentQuestionIndex].category}
                    </span>
                    <h3 className="text-2xl font-medium leading-tight">
                      {questions[currentQuestionIndex].text}
                    </h3>
                  </div>

                  <div className="grid gap-4">
                    {questions[currentQuestionIndex].options.map((option, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleOptionSelect(option)}
                        className="group relative flex items-center justify-between p-6 bg-black/40 border border-zinc-800 rounded-xl hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all text-left"
                      >
                        <span className="text-zinc-200 group-hover:text-white transition-colors">
                          {option.text}
                        </span>
                        <ChevronRight className="text-zinc-600 group-hover:text-emerald-500 transition-colors" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Histórico Recente */}
                {history.length > 0 && (
                  <div className="bg-zinc-900/30 border border-zinc-800/50 rounded-2xl p-6 space-y-4">
                    <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Impacto Recente</h4>
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-emerald-500/10 rounded-lg">
                        <Zap size={16} className="text-emerald-500" />
                      </div>
                      <p className="text-sm text-zinc-400 italic">
                        "{history[history.length - 1].description}"
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {gameState === 'end' && (
              <motion.div 
                key="end"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-12 text-center space-y-8"
              >
                <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto">
                  <Trophy className="text-emerald-500 w-10 h-10" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-4xl font-bold">Simulação Concluída</h2>
                  <p className="text-zinc-400">Bom trabalho, {playerName}! Aqui está o teu resultado final.</p>
                </div>

                <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
                  <div className="bg-black p-6 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 uppercase block mb-1">EBITDA Final</span>
                    <span className={`text-2xl font-mono font-bold ${currentFinancials.ebitda >= budgetFinancials.ebitda ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(currentFinancials.ebitda)}
                    </span>
                  </div>
                  <div className="bg-black p-6 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 uppercase block mb-1">Orçamento</span>
                    <span className="text-2xl font-mono font-bold text-zinc-300">
                      {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(budgetFinancials.ebitda)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 max-w-xs mx-auto">
                  <button 
                    onClick={() => {
                      alert('Resultado submetido para a tabela de líderes!');
                    }}
                    className="w-full bg-emerald-500 text-black font-bold py-4 rounded-xl hover:bg-emerald-400 transition-all"
                  >
                    SUBMETER RESULTADO
                  </button>
                  <button 
                    onClick={resetGame}
                    className="w-full bg-zinc-800 text-white font-bold py-4 rounded-xl hover:bg-zinc-700 transition-all"
                  >
                    JOGAR NOVAMENTE
                  </button>
                </div>
              </motion.div>
            )}

            {gameState === 'admin' && (
              <motion.div 
                key="admin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 space-y-8"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Painel de Administração</h2>
                  <button onClick={() => setGameState('start')} className="text-zinc-500 hover:text-white">Fechar</button>
                </div>

                {adminCode !== '1234' ? (
                  <div className="max-w-xs space-y-4">
                    <p className="text-sm text-zinc-400">Introduz o código de autorização.</p>
                    <div className="flex gap-2">
                      <input 
                        type="password" 
                        value={adminCode}
                        onChange={(e) => setAdminCode(e.target.value)}
                        className="flex-1 bg-black border border-zinc-800 rounded-lg px-4 py-2 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      <button 
                        onClick={handleAdminAccess}
                        className="bg-emerald-500 text-black px-4 py-2 rounded-lg font-bold"
                      >
                        Verificar
                      </button>
                    </div>
                    {showAdminError && <p className="text-rose-500 text-xs flex items-center gap-1"><AlertCircle size={12} /> Código inválido</p>}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-zinc-500 uppercase">Valores Iniciais (Real)</h3>
                      <div className="max-h-[400px] overflow-y-auto pr-2 space-y-2">
                        {Object.entries(config.startingValues).map(([key, val]) => (
                          <div key={key} className="flex items-center justify-between">
                            <label className="text-[10px] font-mono uppercase opacity-70">{key}</label>
                            <input 
                              type="number"
                              value={val}
                              onChange={(e) => setConfig({
                                ...config,
                                startingValues: { ...config.startingValues, [key]: Number(e.target.value) }
                              })}
                              className="w-24 bg-black border border-zinc-800 rounded px-2 py-1 text-right font-mono text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-zinc-500 uppercase">Valores do Orçamento</h3>
                      <div className="max-h-[400px] overflow-y-auto pr-2 space-y-2">
                        {Object.entries(config.budgetValues).map(([key, val]) => (
                          <div key={key} className="flex items-center justify-between">
                            <label className="text-[10px] font-mono uppercase opacity-70">{key}</label>
                            <input 
                              type="number"
                              value={val}
                              onChange={(e) => setConfig({
                                ...config,
                                budgetValues: { ...config.budgetValues, [key]: Number(e.target.value) }
                              })}
                              className="w-24 bg-black border border-zinc-800 rounded px-2 py-1 text-right font-mono text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-4">
                        <h3 className="text-sm font-bold text-zinc-500 uppercase">Definições do Jogo</h3>
                        <div className="space-y-2">
                          <label className="text-xs block">Perguntas por Ronda</label>
                          <input 
                            type="number"
                            value={config.questionsPerRound}
                            onChange={(e) => setConfig({ ...config, questionsPerRound: Number(e.target.value) })}
                            className="w-full bg-black border border-zinc-800 rounded px-4 py-2 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Column: Financial Table */}
        <div className="lg:col-span-5">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden sticky top-24">
            <div className="p-6 border-b border-zinc-800 bg-zinc-900/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 size={18} className="text-emerald-500" />
                <h3 className="font-bold text-sm uppercase tracking-widest">Conta de Exploração</h3>
              </div>
              <div className="flex gap-8 min-w-[240px] justify-end">
                <span className="text-[10px] font-mono text-zinc-500 uppercase w-24 text-right">Real</span>
                <span className="text-[10px] font-mono text-zinc-500 uppercase w-24 text-right">Orçamento</span>
              </div>
            </div>
            
            <div className="p-6 space-y-0.5 max-h-[70vh] overflow-y-auto">
              <FinancialRow label="EBITDA (Resultado Final)" value={currentFinancials.ebitda} budget={budgetFinancials.ebitda} isTotal />
              
              <FinancialRow label="Contribuição Total (CT)" value={currentFinancials.totalContribution} budget={budgetFinancials.totalContribution} isTotal />
              <FinancialRow label="Margem Total" value={currentFinancials.margemTotal} budget={budgetFinancials.margemTotal} depth={1} />
              <FinancialRow label="Margem Front-office" value={currentFinancials.margemFrontOffice} budget={budgetFinancials.margemFrontOffice} depth={2} />
              <FinancialRow label="Marca Própria" value={currentFinancials.marcaPropria} budget={budgetFinancials.marcaPropria} depth={2} />
              
              <FinancialRow label="Descontos Comerciais" value={currentFinancials.descontosComerciais} budget={budgetFinancials.descontosComerciais} depth={1} />
              <FinancialRow label="Receitas Comerciais" value={currentFinancials.receitasComerciais} budget={budgetFinancials.receitasComerciais} depth={1} />
              <FinancialRow label="Descontos a Clientes" value={currentFinancials.descontosClientes} budget={budgetFinancials.descontosClientes} depth={1} />
              <FinancialRow label="Logística e SPV" value={currentFinancials.logisticaSPV} budget={budgetFinancials.logisticaSPV} depth={1} />
              
              <FinancialRow label="Quebra Total" value={currentFinancials.quebraTotal} budget={budgetFinancials.quebraTotal} depth={1} />
              <FinancialRow label="Quebra Conhecida" value={currentFinancials.quebraConhecida} budget={budgetFinancials.quebraConhecida} depth={2} />
              <FinancialRow label="Quebra Desconhecida" value={currentFinancials.quebraDesconhecida} budget={budgetFinancials.quebraDesconhecida} depth={2} />
              <FinancialRow label="Compensação de Quebra" value={currentFinancials.compensacaoQuebra} budget={budgetFinancials.compensacaoQuebra} depth={2} />

              <FinancialRow label="Encargos com Pessoal" value={currentFinancials.personnelCosts} budget={budgetFinancials.personnelCosts} isTotal />
              
              <FinancialRow label="Encargos de Funcionamento" value={currentFinancials.operatingCosts} budget={budgetFinancials.operatingCosts} isTotal />
              <FinancialRow label="Eletricidade" value={currentFinancials.eletricidade} budget={budgetFinancials.eletricidade} depth={1} />
              <FinancialRow label="Limpeza" value={currentFinancials.limpeza} budget={budgetFinancials.limpeza} depth={1} />
              <FinancialRow label="Segurança" value={currentFinancials.seguranca} budget={budgetFinancials.seguranca} depth={1} />
              <FinancialRow label="Manutenção Equip." value={currentFinancials.manutencaoEquip} budget={budgetFinancials.manutencaoEquip} depth={1} />

              <FinancialRow label="Imobiliário (Rendas/IMI)" value={currentFinancials.realEstateCosts} budget={budgetFinancials.realEstateCosts} isTotal />
              
              <FinancialRow label="Outros Encargos Actividade" value={currentFinancials.otherCharges} budget={budgetFinancials.otherCharges} isTotal />
              <FinancialRow label="Publicidade" value={currentFinancials.publicidade} budget={budgetFinancials.publicidade} depth={1} />
              <FinancialRow label="Dados e Informática" value={currentFinancials.dadosInformatica} budget={budgetFinancials.dadosInformatica} depth={1} />
            </div>

            <div className="bg-black/50 p-6 border-t border-zinc-800 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Diferença para o Orçamento</span>
                <span className={`font-mono text-sm ${currentFinancials.ebitda >= budgetFinancials.ebitda ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', signDisplay: 'always' }).format(currentFinancials.ebitda - budgetFinancials.ebitda)}
                </span>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-1000 ${currentFinancials.ebitda >= budgetFinancials.ebitda ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, Math.max(0, (currentFinancials.ebitda / budgetFinancials.ebitda) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto p-6 border-t border-zinc-800 mt-12">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] text-zinc-500 font-mono uppercase tracking-widest">
          <p>© 2025 SIMULADOR FINANCEIRO INSCO</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-emerald-500 transition-colors">Documentação</a>
            <a href="#" className="hover:text-emerald-500 transition-colors">Privacidade</a>
            <a href="#" className="hover:text-emerald-500 transition-colors">Suporte</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
