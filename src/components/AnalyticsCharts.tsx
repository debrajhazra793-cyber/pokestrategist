import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TeamAnalysisResult } from '../types/pokemon';
import { capitalizeType, TYPE_COLORS } from '../engine/typeChart';
import { AlertTriangle, CheckCircle2, Shield, Sparkles } from 'lucide-react';

export const ScoreKpiRow: React.FC<{ analysis: TeamAnalysisResult }> = ({ analysis }) => {
  const threatStyles: Record<
    TeamAnalysisResult['threatLevel'],
    { text: string; badge: string; bar: string; pct: number }
  > = {
    Low: {
      text: 'text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
      bar: 'bg-emerald-500',
      pct: 25,
    },
    Moderate: {
      text: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
      bar: 'bg-amber-500',
      pct: 55,
    },
    High: {
      text: 'text-orange-600 dark:text-orange-400',
      badge: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/35',
      bar: 'bg-orange-500',
      pct: 78,
    },
    Critical: {
      text: 'text-rose-600 dark:text-rose-400',
      badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35',
      bar: 'bg-rose-500',
      pct: 95,
    },
  };

  const tStyle = threatStyles[analysis.threatLevel];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Team Synergy
            </span>
          </div>
          <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-sm font-bold text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300">
            {analysis.synergyGrade}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
            {analysis.synergyScore}
          </span>
          <span className="text-xs text-slate-400">/ 100</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-blue-600 dark:bg-blue-400 transition-all duration-500"
            style={{ width: `${analysis.synergyScore}%` }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {analysis.synergyExplanation}
        </p>
      </div>

      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Team Balance
            </span>
          </div>
          <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-sm font-bold text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300">
            {analysis.balanceGrade}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
            {analysis.balanceScore}
          </span>
          <span className="text-xs text-slate-400">/ 100</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-500"
            style={{ width: `${analysis.balanceScore}%` }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {analysis.balanceExplanation}
        </p>
      </div>

      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {analysis.threatLevel === 'Low' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className={`h-4 w-4 ${tStyle.text}`} />
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Meta Threat Level
            </span>
          </div>
          <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${tStyle.badge}`}>
            {analysis.threatLevel}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className={`font-mono text-3xl font-extrabold ${tStyle.text}`}>
            {analysis.encounterPredictions.topCorebreakers.filter((c) => c.isCorebreaker).length}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">corebreakers found</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-500 ${tStyle.bar}`}
            style={{ width: `${tStyle.pct}%` }}
          />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {analysis.threatExplanation}
        </p>
      </div>
    </div>
  );
};

export const TeamRadarChart: React.FC<{ analysis: TeamAnalysisResult }> = ({ analysis }) => {
  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="mb-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Team Profile Radar</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Five-axis summary of offense, bulk/defense, synergy, flexibility, and consistency.
        </p>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={analysis.radarMetrics} outerRadius="72%">
            <PolarGrid stroke="#cbd5e1" strokeOpacity={0.5} />
            <PolarAngleAxis dataKey="metric" tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }} />
            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
            <Radar
              name="Team Score"
              dataKey="score"
              stroke="#2563eb"
              strokeWidth={2.2}
              fill="#3b82f6"
              fillOpacity={0.22}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#334155',
                borderRadius: '10px',
                color: '#f8fafc',
                fontSize: '12px',
              }}
              formatter={(value, _name, item) => [
                `${value}/100`,
                (item?.payload as { explanation?: string })?.explanation ?? 'Score',
              ]}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const OffensiveDefensiveChart: React.FC<{ analysis: TeamAnalysisResult }> = ({ analysis }) => {
  const chartData = analysis.typeCoverage.map((tc) => ({
    name: capitalizeType(tc.type).slice(0, 4),
    fullName: capitalizeType(tc.type),
    offense: tc.offensiveHits,
    defense: tc.defensiveResists,
  }));

  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Offensive vs Defensive Coverage (18 Types)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Super-effective attacks compared against defensive type resistances across your roster.
        </p>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} vertical={false} />
            <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 10 }} interval={0} />
            <YAxis allowDecimals={false} domain={[0, 3]} tick={{ fill: '#64748b', fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#334155',
                borderRadius: '10px',
                color: '#f8fafc',
                fontSize: '12px',
              }}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName ?? _label}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Bar dataKey="offense" name="SE Attacks" fill="#2563eb" radius={[4, 4, 0, 0]} />
            <Bar dataKey="defense" name="Resistances" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const WeaknessDistributionChart: React.FC<{ analysis: TeamAnalysisResult }> = ({ analysis }) => {
  const data = analysis.typeCoverage
    .filter((tc) => tc.defensiveWeaknesses > 0 || tc.defensiveResists > 0)
    .sort((a, b) => b.defensiveWeaknesses - a.defensiveWeaknesses || a.defensiveResists - b.defensiveResists)
    .slice(0, 12)
    .map((tc) => ({
      type: tc.type,
      name: capitalizeType(tc.type),
      weaknesses: tc.defensiveWeaknesses,
      resists: tc.defensiveResists,
      unmitigated: tc.defensiveWeaknesses >= 2 && tc.defensiveResists === 0,
    }));

  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Weakness Distribution
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Red bars indicate shared weaknesses with no resisting teammate to safely absorb attacks.
        </p>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.45} vertical={false} />
            <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 10 }} interval={0} />
            <YAxis allowDecimals={false} domain={[0, 3]} tick={{ fill: '#64748b', fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#334155',
                borderRadius: '10px',
                color: '#f8fafc',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Bar dataKey="weaknesses" name="Members Weak" radius={[4, 4, 0, 0]}>
              {data.map((entry) => (
                <Cell
                  key={entry.type}
                  fill={
                    entry.unmitigated
                      ? '#dc2626'
                      : entry.weaknesses >= 2
                      ? '#d97706'
                      : TYPE_COLORS[entry.type].hex
                  }
                />
              ))}
            </Bar>
            <Bar dataKey="resists" name="Members Resisting" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
