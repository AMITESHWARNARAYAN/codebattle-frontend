import { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import axios from 'axios';
import {
  ChevronLeft, Check, CheckCircle2, XCircle, Clock, AlertCircle,
  Filter, ChevronDown, ChevronUp, ArrowUpDown, Search, Code2,
  ZoomIn, TrendingUp, Copy, X, ExternalLink, Calendar, Zap,
  BarChart3, Award, Sparkles, ChevronRight
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import ThemeToggle from '../components/ThemeToggle';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// ─── PACKED BUBBLE DATA & POSITIONS (Spherical Circle Packing) ───
const BUBBLE_NODES = [
  // Core center (largest)
  { id: 'hash-table', name: 'Hash Table', cx: 160, cy: 160, r: 23, baseCategory: 'Fundamental' },
  { id: 'dp', name: 'Dynamic Programming', cx: 194, cy: 136, r: 21, baseCategory: 'Advanced' },
  { id: 'math', name: 'Math', cx: 128, cy: 132, r: 20, baseCategory: 'Fundamental' },
  { id: 'array', name: 'Array', cx: 126, cy: 174, r: 20, baseCategory: 'Fundamental' },
  { id: 'string', name: 'String', cx: 188, cy: 182, r: 19, baseCategory: 'Fundamental' },
  { id: 'binary-tree', name: 'Binary Tree', cx: 160, cy: 112, r: 18, baseCategory: 'Intermediate' },
  { id: 'greedy', name: 'Greedy', cx: 158, cy: 206, r: 18, baseCategory: 'Intermediate' },

  // Inner ring (medium)
  { id: 'tree', name: 'Tree', cx: 226, cy: 162, r: 17, baseCategory: 'Intermediate' },
  { id: 'two-pointers', name: 'Two Pointers', cx: 96, cy: 154, r: 16, baseCategory: 'Fundamental' },
  { id: 'binary-search', name: 'Binary Search', cx: 112, cy: 106, r: 16, baseCategory: 'Intermediate' },
  { id: 'sorting', name: 'Sorting', cx: 206, cy: 106, r: 16, baseCategory: 'Fundamental' },
  { id: 'stack', name: 'Stack', cx: 110, cy: 202, r: 16, baseCategory: 'Fundamental' },
  { id: 'dfs', name: 'Depth-First Search', cx: 210, cy: 206, r: 16, baseCategory: 'Intermediate' },
  { id: 'bfs', name: 'Breadth-First Search', cx: 160, cy: 74, r: 15, baseCategory: 'Intermediate' },
  { id: 'prefix-sum', name: 'Prefix Sum', cx: 160, cy: 242, r: 15, baseCategory: 'Fundamental' },

  // Outer ring (compact)
  { id: 'bit', name: 'Bit Manipulation', cx: 72, cy: 130, r: 14, baseCategory: 'Fundamental' },
  { id: 'matrix', name: 'Matrix', cx: 248, cy: 132, r: 14, baseCategory: 'Fundamental' },
  { id: 'recursion', name: 'Recursion', cx: 74, cy: 176, r: 14, baseCategory: 'Fundamental' },
  { id: 'sliding-window', name: 'Sliding Window', cx: 246, cy: 188, r: 14, baseCategory: 'Intermediate' },
  { id: 'graph', name: 'Graph', cx: 120, cy: 70, r: 13, baseCategory: 'Advanced' },
  { id: 'backtracking', name: 'Backtracking', cx: 200, cy: 72, r: 13, baseCategory: 'Advanced' },
  { id: 'union-find', name: 'Union Find', cx: 116, cy: 244, r: 13, baseCategory: 'Advanced' },
  { id: 'design', name: 'Design', cx: 204, cy: 244, r: 13, baseCategory: 'Intermediate' },
  { id: 'heap', name: 'Heap', cx: 82, cy: 94, r: 12, baseCategory: 'Intermediate' },
  { id: 'trie', name: 'Trie', cx: 236, cy: 92, r: 12, baseCategory: 'Advanced' },
  { id: 'queue', name: 'Queue', cx: 80, cy: 218, r: 12, baseCategory: 'Fundamental' },
  { id: 'divide-conquer', name: 'Divide & Conquer', cx: 238, cy: 228, r: 12, baseCategory: 'Intermediate' },
  { id: 'counting', name: 'Counting', cx: 160, cy: 46, r: 11, baseCategory: 'Fundamental' },
  { id: 'mono-stack', name: 'Monotonic Stack', cx: 160, cy: 272, r: 11, baseCategory: 'Intermediate' },
  { id: 'geometry', name: 'Geometry', cx: 48, cy: 156, r: 10, baseCategory: 'Intermediate' },
  { id: 'game-theory', name: 'Game Theory', cx: 272, cy: 156, r: 10, baseCategory: 'Advanced' }
];

// ─── CIRCULAR SKILL BUBBLE GRAPH COMPONENT ───
function SkillBubbleGraph({ skills = [], onSelectTag, onOpenModal, selectedTag }) {
  const [hoveredNode, setHoveredNode] = useState(null);

  // Map incoming skill data by name
  const skillMap = useMemo(() => {
    const map = {};
    skills.forEach(s => {
      const key = s.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      map[key] = s;
    });
    return map;
  }, [skills]);

  return (
    <div className="relative flex flex-col items-center">
      {/* Zoom / Fullscreen Button */}
      <div className="absolute top-0 right-0 z-10">
        <button
          onClick={onOpenModal}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition shadow-sm"
          title="Inspect Skill Cloud"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* SVG Canvas for packed bubbles */}
      <div className="w-full max-w-[280px] sm:max-w-[300px] aspect-square relative my-1">
        <svg viewBox="0 0 320 320" className="w-full h-full overflow-visible select-none">
          {/* Subtle Outer Enclosing Boundary Circle */}
          <circle
            cx="160"
            cy="160"
            r="140"
            fill="none"
            stroke="currentColor"
            strokeDasharray="4 4"
            className="text-slate-200/60 dark:text-slate-800/60"
            strokeWidth="1"
          />

          {BUBBLE_NODES.map((node) => {
            const nodeKey = node.name.toLowerCase().replace(/[^a-z0-9]/g, '');
            const skillData = skillMap[nodeKey];
            const solvedCount = skillData ? skillData.solved : 0;
            const isSolved = solvedCount > 0;
            const isHovered = hoveredNode?.id === node.id;
            const isSelected = selectedTag && selectedTag.toLowerCase() === node.name.toLowerCase();

            // Bubble fill & stroke colors
            let fillClass = 'fill-slate-100 dark:fill-slate-800/70';
            let strokeClass = 'stroke-slate-200 dark:stroke-slate-700/60';
            let textClass = 'fill-slate-400 dark:fill-slate-500';

            if (isSolved) {
              if (solvedCount >= 8) {
                fillClass = 'fill-emerald-600 dark:fill-emerald-500';
                strokeClass = 'stroke-emerald-700 dark:stroke-emerald-400';
                textClass = 'fill-white font-semibold';
              } else if (solvedCount >= 3) {
                fillClass = 'fill-emerald-500 dark:fill-emerald-600';
                strokeClass = 'stroke-emerald-600 dark:stroke-emerald-500';
                textClass = 'fill-white font-medium';
              } else {
                fillClass = 'fill-emerald-400/90 dark:fill-emerald-700/90';
                strokeClass = 'stroke-emerald-500 dark:stroke-emerald-600';
                textClass = 'fill-white';
              }
            }

            if (isSelected) {
              strokeClass = 'stroke-orange-500 dark:stroke-orange-400';
            }

            // Word wrap inside circle: if name has 2 words and radius is sufficient
            const words = node.name.split(' ');
            const hasMultipleWords = words.length > 1 && node.r >= 14;

            return (
              <g
                key={node.id}
                className="cursor-pointer transition-transform duration-200 ease-out"
                style={{
                  transformOrigin: `${node.cx}px ${node.cy}px`,
                  transform: isHovered ? 'scale(1.16)' : 'scale(1)',
                }}
                onMouseEnter={() => setHoveredNode({ ...node, solved: solvedCount })}
                onMouseLeave={() => setHoveredNode(null)}
                onClick={() => onSelectTag(node.name)}
              >
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r}
                  className={`${fillClass} ${strokeClass} transition-colors duration-200`}
                  strokeWidth={isSelected ? '2.5' : '1'}
                />

                {/* Text Label inside Circle */}
                {hasMultipleWords ? (
                  <text
                    x={node.cx}
                    y={node.cy - (node.r * 0.16)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`${textClass} pointer-events-none tracking-tighter select-none`}
                    style={{ fontSize: `${Math.max(6, node.r * 0.38)}px` }}
                  >
                    <tspan x={node.cx} dy="-0.2em">{words[0]}</tspan>
                    <tspan x={node.cx} dy="1em">{words.slice(1).join(' ')}</tspan>
                  </text>
                ) : (
                  <text
                    x={node.cx}
                    y={node.cy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`${textClass} pointer-events-none tracking-tighter select-none`}
                    style={{ fontSize: `${Math.max(6, node.r * 0.38)}px` }}
                  >
                    {node.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating tooltip on hover */}
        {hoveredNode && (
          <div
            className="absolute z-20 pointer-events-none px-2.5 py-1.5 rounded-lg bg-slate-900/95 dark:bg-slate-950 text-white text-[11px] shadow-xl border border-slate-700/80 -translate-x-1/2 -translate-y-full -mt-2 transition-all whitespace-nowrap backdrop-blur-sm"
            style={{
              left: `${(hoveredNode.cx / 320) * 100}%`,
              top: `${(hoveredNode.cy / 320) * 100}%`,
            }}
          >
            <div className="font-semibold">{hoveredNode.name}</div>
            <div className="text-[10px] text-emerald-400">
              {hoveredNode.solved > 0 ? `${hoveredNode.solved} Solved` : '0 Solved (Click to practice)'}
            </div>
          </div>
        )}
      </div>

      {selectedTag && (
        <div className="flex items-center gap-2 mt-1 px-3 py-1 bg-orange-500/10 dark:bg-orange-500/20 border border-orange-500/30 rounded-full text-xs text-orange-600 dark:text-orange-400">
          <span>Filtered by: <strong>{selectedTag}</strong></span>
          <button onClick={() => onSelectTag('')} className="hover:text-orange-700 dark:hover:text-orange-300">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── MONTHLY ACTIVITY BAR CHART COMPONENT (100% Real User Data) ───
function MonthlyActivityChart({ monthlyData, selectedYear, selectedMonth, onSelectMonth }) {
  const [activeTab, setActiveTab] = useState('solved'); // 'solved' | 'submissions'
  const [period, setPeriod] = useState('daily'); // 'daily' | 'weekly' | 'monthly'
  const [periodOpen, setPeriodOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState(null);

  const daysInMonth = monthlyData?.daysInMonth || 30;

  // 100% REAL USER DATA ONLY: extract real data from backend API response
  const effectiveDays = useMemo(() => {
    if (Array.isArray(monthlyData?.days) && monthlyData.days.length > 0) {
      return monthlyData.days;
    }
    const emptyList = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      emptyList.push({
        day: d,
        date: dayStr,
        submissions: { total: 0, easy: 0, medium: 0, hard: 0 },
        solved: { total: 0, easy: 0, medium: 0, hard: 0 }
      });
    }
    return emptyList;
  }, [monthlyData, daysInMonth, selectedYear, selectedMonth]);

  // Aggregate based on period (Daily vs Weekly vs Monthly)
  const chartItems = useMemo(() => {
    if (period === 'weekly') {
      const weeks = [];
      for (let i = 0; i < effectiveDays.length; i += 7) {
        const chunk = effectiveDays.slice(i, i + 7);
        const wNum = Math.floor(i / 7) + 1;
        const totalSolved = chunk.reduce((acc, c) => acc + (c.solved?.total || 0), 0);
        const easy = chunk.reduce((acc, c) => acc + (c.solved?.easy || 0), 0);
        const medium = chunk.reduce((acc, c) => acc + (c.solved?.medium || 0), 0);
        const hard = chunk.reduce((acc, c) => acc + (c.solved?.hard || 0), 0);
        const totalSub = chunk.reduce((acc, c) => acc + (c.submissions?.total || 0), 0);

        weeks.push({
          id: `w-${wNum}`,
          label: `W${wNum}`,
          date: `Week ${wNum}`,
          solved: { total: totalSolved, easy, medium, hard },
          submissions: { total: totalSub }
        });
      }
      return weeks;
    }

    if (period === 'monthly') {
      const months = [];
      const currentYear = selectedYear;
      for (let m = 1; m <= 12; m++) {
        const isCurrent = m === selectedMonth;
        const totalSolved = isCurrent ? effectiveDays.reduce((acc, c) => acc + (c.solved?.total || 0), 0) : 0;
        const easy = isCurrent ? effectiveDays.reduce((acc, c) => acc + (c.solved?.easy || 0), 0) : 0;
        const medium = isCurrent ? effectiveDays.reduce((acc, c) => acc + (c.solved?.medium || 0), 0) : 0;
        const hard = isCurrent ? effectiveDays.reduce((acc, c) => acc + (c.solved?.hard || 0), 0) : 0;
        const totalSub = isCurrent ? effectiveDays.reduce((acc, c) => acc + (c.submissions?.total || 0), 0) : 0;

        months.push({
          id: `m-${m}`,
          label: `${m}`,
          date: `${currentYear}-${m}`,
          solved: { total: totalSolved, easy, medium, hard },
          submissions: { total: totalSub }
        });
      }
      return months;
    }

    // Default: 'daily'
    return effectiveDays.map(d => ({
      id: `d-${d.day}`,
      label: d.day,
      date: d.date,
      solved: d.solved || { total: 0, easy: 0, medium: 0, hard: 0 },
      submissions: d.submissions || { total: 0, easy: 0, medium: 0, hard: 0 }
    }));
  }, [period, effectiveDays, selectedYear, selectedMonth]);

  // Calculate real totals for the selected period
  const totals = useMemo(() => {
    let easy = 0, medium = 0, hard = 0, subTotal = 0;
    effectiveDays.forEach(d => {
      easy += d.solved?.easy || 0;
      medium += d.solved?.medium || 0;
      hard += d.solved?.hard || 0;
      subTotal += d.submissions?.total || 0;
    });
    return { easy, medium, hard, subTotal };
  }, [effectiveDays]);

  // Max value for Y scale (matching 10 in screenshot or dynamically scaling)
  const maxScale = useMemo(() => {
    let maxVal = 0;
    effectiveDays.forEach(d => {
      const v = activeTab === 'solved' ? (d.solved?.total || 0) : (d.submissions?.total || 0);
      if (v > maxVal) maxVal = v;
    });
    return Math.max(10, Math.ceil((maxVal + 1) / 5) * 5);
  }, [effectiveDays, activeTab]);

  // Date labels
  const startDayLabel = `${String(selectedMonth).padStart(2, '0')}.01`;
  const endDayLabel = `${String(selectedMonth).padStart(2, '0')}.${String(daysInMonth).padStart(2, '0')}`;

  // Populate months: active months where user has real submissions + recent months
  const availableMonths = useMemo(() => {
    const map = new Map();
    // 1. Add active months from backend where user has submissions
    if (Array.isArray(monthlyData?.activeMonths)) {
      monthlyData.activeMonths.forEach(m => {
        const key = `${m.year}-${m.month}`;
        map.set(key, { year: m.year, month: m.month, count: m.count });
      });
    }
    // 2. Add current and recent 6 months
    const now = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const key = `${y}-${m}`;
      if (!map.has(key)) {
        map.set(key, { year: y, month: m, count: 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
  }, [monthlyData]);

  return (
    <div className="w-full select-none">
      {/* ─── Top Control Row (Pills on left, Dropdowns on right) ─── */}
      <div className="flex items-center justify-between gap-3 mb-6">
        {/* Toggle Pills: Solved | Submissions */}
        <div className="inline-flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium border border-slate-200/60 dark:border-slate-700/50">
          <button
            type="button"
            onClick={() => setActiveTab('solved')}
            className={`px-3.5 py-1 rounded-full transition-all duration-150 ${
              activeTab === 'solved'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Solved
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-3.5 py-1 rounded-full transition-all duration-150 ${
              activeTab === 'submissions'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Submissions
          </button>
        </div>

        {/* Right Selectors: Joined Pill [ D ∨ | 2026-9 ∨ ] */}
        <div className="relative inline-flex items-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs divide-x divide-slate-200 dark:divide-slate-800 shadow-sm">
          {/* Period Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => { setPeriodOpen(!periodOpen); setMonthOpen(false); }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-l-full text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <span className="font-semibold">
                {period === 'daily' ? 'D' : period === 'weekly' ? 'W' : 'M'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {/* Period Dropdown (Matching Image 3) */}
            {periodOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setPeriodOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl py-1.5 z-50 animate-fade-in text-xs">
                  {[
                    { id: 'daily', label: 'Daily' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { setPeriod(opt.id); setPeriodOpen(false); }}
                      className="w-full px-3.5 py-2 text-left flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <span className="font-medium">{opt.label}</span>
                      {period === opt.id && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white" strokeWidth={2.5} />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Month Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => { setMonthOpen(!monthOpen); setPeriodOpen(false); }}
              className="flex items-center gap-1.5 px-3.5 py-1 rounded-r-full text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition font-mono"
            >
              <span className="font-medium">{selectedYear}-{selectedMonth}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {/* Month Dropdown */}
            {monthOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMonthOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-36 max-h-56 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl py-1.5 z-50 animate-fade-in text-xs font-mono">
                  {availableMonths.map(m => {
                    const isSel = m.year === selectedYear && m.month === selectedMonth;
                    return (
                      <button
                        key={`${m.year}-${m.month}`}
                        type="button"
                        onClick={() => {
                          onSelectMonth(m.year, m.month);
                          setMonthOpen(false);
                        }}
                        className="w-full px-3.5 py-2 text-left flex items-center justify-between text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                      >
                        <span>{m.year}-{m.month}</span>
                        {isSel && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ─── Graph Area with Horizontal Lines & Right-Aligned Labels (10, 5, 0) ─── */}
      <div className="relative h-28 w-full select-none mb-1">
        {/* Horizontal Reference Lines (10, 5, 0) */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
          {/* Top Line: 10 */}
          <div className="w-full flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 h-0">
            <span className="invisible">line</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono translate-x-3 -translate-y-2">10</span>
          </div>
          {/* Mid Line: 5 */}
          <div className="w-full flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 h-0">
            <span className="invisible">line</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono translate-x-3 -translate-y-2">5</span>
          </div>
          {/* Bottom Baseline: 0 */}
          <div className="w-full flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 h-0">
            <span className="invisible">line</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono translate-x-3 -translate-y-2">0</span>
          </div>
        </div>

        {/* Vertical Bars Container */}
        <div className="relative h-full flex items-end justify-between z-10 pr-5 pl-1">
          {chartItems.map((item) => {
            const hasSolved = item.solved && item.solved.total > 0;
            const hasSub = item.submissions && item.submissions.total > 0;

            if (activeTab === 'solved') {
              // Stacked order in Image 1:
              // Bottom: Hard (Red)
              // Middle: Medium (Amber)
              // Top: Easy (Cyan)
              const easyH = (item.solved.easy / maxScale) * 100;
              const medH = (item.solved.medium / maxScale) * 100;
              const hardH = (item.solved.hard / maxScale) * 100;

              return (
                <div
                  key={item.id}
                  className="relative flex-1 flex flex-col justify-end items-center h-full group cursor-pointer"
                  onMouseEnter={() => setHoveredDay(item)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  {hasSolved && (
                    <div className="w-[4px] sm:w-[5px] flex flex-col-reverse rounded-t-[2px] overflow-hidden transition-all duration-150 group-hover:brightness-110">
                      {/* 1. Bottom Segment: Hard (Red) */}
                      {item.solved.hard > 0 && (
                        <div
                          style={{ height: `${hardH}%` }}
                          className="w-full bg-[#ff375f] min-h-[3px]"
                        />
                      )}
                      {/* 2. Middle Segment: Med. (Amber/Yellow) */}
                      {item.solved.medium > 0 && (
                        <div
                          style={{ height: `${medH}%` }}
                          className="w-full bg-[#ffb800] min-h-[3px]"
                        />
                      )}
                      {/* 3. Top Segment: Easy (Cyan/Teal) */}
                      {item.solved.easy > 0 && (
                        <div
                          style={{ height: `${easyH}%` }}
                          className="w-full bg-[#00b8a3] min-h-[3px]"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            }

            // activeTab === 'submissions' (Image 2 & 3): Solid Blue Bars
            const subH = Math.min(100, (item.submissions.total / maxScale) * 100);

            return (
              <div
                key={item.id}
                className="relative flex-1 flex flex-col justify-end items-center h-full group cursor-pointer"
                onMouseEnter={() => setHoveredDay(item)}
                onMouseLeave={() => setHoveredDay(null)}
              >
                {hasSub && (
                  <div
                    style={{ height: `${subH}%` }}
                    className="w-[4px] sm:w-[5px] bg-[#007aff] rounded-t-[2px] min-h-[3px] transition-all duration-150 group-hover:brightness-110"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Floating Tooltip */}
        {hoveredDay && (
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-30 bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded-lg shadow-xl pointer-events-none whitespace-nowrap border border-slate-700 animate-fade-in">
            <strong>{hoveredDay.date}</strong>: {activeTab === 'solved' ? hoveredDay.solved.total : hoveredDay.submissions.total}{' '}
            {activeTab === 'solved' ? 'Solved' : 'Submissions'}{' '}
            {activeTab === 'solved' && (
              <span>
                (<span className="text-[#00b8a3]">{hoveredDay.solved.easy} Easy</span>,{' '}
                <span className="text-[#ffb800]">{hoveredDay.solved.medium} Med</span>,{' '}
                <span className="text-[#ff375f]">{hoveredDay.solved.hard} Hard</span>)
              </span>
            )}
          </div>
        )}
      </div>

      {/* ─── X-Axis Date Labels: 09.01 on Left, 09.30 on Right ─── */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 font-mono px-1 pr-5 mb-3">
        <span>{period === 'daily' ? startDayLabel : period === 'weekly' ? 'W1' : '01'}</span>
        <span>{period === 'daily' ? endDayLabel : period === 'weekly' ? `W${chartItems.length}` : '12'}</span>
      </div>

      {/* ─── Bottom Summary (Image 1: Easy 4 Med. 15 Hard 3 | Image 2: Total 37) ─── */}
      {activeTab === 'solved' ? (
        <div className="flex items-center gap-4 text-xs select-none">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="text-[#00b8a3] font-semibold text-sm">Easy</span>
            <span className="text-slate-700 dark:text-slate-300 font-normal text-sm">{totals.easy}</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <span className="text-[#ffb800] font-semibold text-sm">Med.</span>
            <span className="text-slate-700 dark:text-slate-300 font-normal text-sm">{totals.medium}</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <span className="text-[#ff375f] font-semibold text-sm">Hard</span>
            <span className="text-slate-700 dark:text-slate-300 font-normal text-sm">{totals.hard}</span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1 text-sm select-none">
          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Total</span>
          <span className="text-slate-400 dark:text-slate-500 font-normal text-sm ml-1">{totals.subTotal}</span>
        </div>
      )}
    </div>
  );
}

// ─── CODE INSPECT MODAL ───
function CodeModal({ submission, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!submission) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(submission.code || '');
    setCopied(true);
    toast.success('Code copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
              <Code2 className="w-4 h-4 text-orange-500" />
              {submission.problemTitle || 'Submission Code'}
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span className="capitalize">{submission.language}</span>
              <span>•</span>
              <span className="font-medium text-emerald-500">{submission.status}</span>
              <span>•</span>
              <span>{submission.runtime > 0 ? `${submission.runtime} ms` : '0 ms'}</span>
              <span>•</span>
              <span>{submission.memory > 0 ? `${submission.memory} MB` : '0 MB'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1 overflow-auto p-5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed">
          <pre className="whitespace-pre-wrap">{submission.code || '// No code found'}</pre>
        </div>
      </div>
    </div>
  );
}

// ─── SKILL MODAL (Full topic details) ───
function SkillCloudModal({ skills = [], onClose, onSelectTag }) {
  const [filter, setFilter] = useState('');

  const filteredSkills = useMemo(() => {
    return skills.filter(s => s.name.toLowerCase().includes(filter.toLowerCase()));
  }, [skills, filter]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              Topic Proficiency & Skills
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search skill or topic..."
              value={filter}
              onChange={e => setFilter(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* List of Skills */}
        <div className="flex-1 overflow-auto p-4 space-y-2">
          {filteredSkills.map(skill => (
            <div
              key={skill.name}
              onClick={() => {
                onSelectTag(skill.name);
                onClose();
              }}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 hover:border-emerald-500/40 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 transition cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                  skill.solved > 0
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}>
                  {skill.name.charAt(0)}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-emerald-500 transition">
                    {skill.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {skill.solved} / {skill.total} Solved
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className={`text-xs px-2.5 py-1 rounded-md font-semibold ${
                  skill.solved > 0
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}>
                  {skill.solved > 0 ? `${Math.round((skill.solved / Math.max(1, skill.total)) * 100)}%` : '0%'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── MAIN SUBMISSIONS / PRACTICE HISTORY PAGE ───
export default function Submissions() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { isDark } = useThemeStore();

  const [submissions, setSubmissions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters & Table State
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterLanguage, setFilterLanguage] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [sortField, setSortField] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [expandedProblem, setExpandedProblem] = useState(null);

  // Modals & Chart States
  const [codeModalSub, setCodeModalSub] = useState(null);
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [activeActivityTab, setActiveActivityTab] = useState('solved'); // 'solved' | 'submissions'

  // Monthly Activity Chart State
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [monthlyData, setMonthlyData] = useState(null);
  const [hasInitializedMonth, setHasInitializedMonth] = useState(false);

  useEffect(() => {
    fetchSubmissions();
  }, [page, filterStatus, filterLanguage, sortField, sortDir]);

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchMonthlyData(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth]);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      let url = `${API_URL}/submissions?page=${page}&limit=25`;
      if (filterStatus) url += `&status=${filterStatus}`;
      if (filterLanguage) url += `&language=${filterLanguage}`;

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSubmissions(response.data.submissions || []);
      setPagination(response.data.pagination || { total: 0, pages: 1 });
    } catch (error) {
      console.error('Failed to fetch submissions:', error);
      toast.error('Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/submissions/stats/overview`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchMonthlyData = async (year, month) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/submissions/calendar/monthly?year=${year}&month=${month}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMonthlyData(response.data);

      // On initial load, if the requested month has 0 submissions and user has prior submissions,
      // switch to the user's latest active month so their real submissions appear automatically!
      if (!hasInitializedMonth && response.data?.latestActiveMonth) {
        setHasInitializedMonth(true);
        const hasCurrentData = response.data.days?.some(d => d.submissions?.total > 0 || d.solved?.total > 0);
        if (!hasCurrentData && response.data.activeMonths?.length > 0) {
          const latest = response.data.latestActiveMonth;
          if (latest.year !== year || latest.month !== month) {
            setSelectedYear(latest.year);
            setSelectedMonth(latest.month);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch monthly data:', error);
    }
  };

  const handleMonthChange = (step) => {
    let newM = selectedMonth + step;
    let newY = selectedYear;
    if (newM < 1) {
      newM = 12;
      newY -= 1;
    } else if (newM > 12) {
      newM = 1;
      newY += 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
  };

  // ─── Group Submissions by Problem for LeetCode Table ───
  const groupedSubmissions = useMemo(() => {
    const map = new Map();

    submissions.forEach(sub => {
      const pid = sub.problem?._id || sub.problem || 'unknown';
      if (!map.has(pid)) {
        map.set(pid, {
          problemId: pid,
          problemTitle: sub.problem?.title || 'Problem',
          difficulty: sub.problem?.difficulty || 'Medium',
          tags: sub.problem?.tags || [],
          submissions: [],
          lastResult: sub.status,
          lastDate: sub.submittedAt,
          count: 0,
          accepted: false,
        });
      }
      const group = map.get(pid);
      group.submissions.push({
        ...sub,
        problemTitle: sub.problem?.title || group.problemTitle
      });
      group.count++;
      if (sub.status === 'Accepted') group.accepted = true;

      // Keep latest timestamp as row representative
      if (new Date(sub.submittedAt) > new Date(group.lastDate)) {
        group.lastDate = sub.submittedAt;
        group.lastResult = sub.status;
      }
    });

    let list = Array.from(map.values());

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(item => item.problemTitle.toLowerCase().includes(q));
    }

    // Filter by difficulty
    if (filterDifficulty) {
      list = list.filter(item => item.difficulty === filterDifficulty);
    }

    // Filter by selected tag/topic
    if (selectedTag) {
      const t = selectedTag.toLowerCase();
      list = list.filter(item => item.tags && item.tags.some(tag => tag.toLowerCase() === t));
    }

    // Sort
    list.sort((a, b) => {
      if (sortField === 'problem') {
        return sortDir === 'asc'
          ? a.problemTitle.localeCompare(b.problemTitle)
          : b.problemTitle.localeCompare(a.problemTitle);
      }
      if (sortField === 'count') {
        return sortDir === 'asc' ? a.count - b.count : b.count - a.count;
      }
      // default 'date'
      const dateA = new Date(a.lastDate);
      const dateB = new Date(b.lastDate);
      return sortDir === 'asc' ? dateA - dateB : dateB - dateA;
    });

    return list;
  }, [submissions, searchQuery, filterDifficulty, selectedTag, sortField, sortDir]);

  // Date formatting exactly matching LeetCode:
  // "4 minutes ago", "Mon", "Sun", "Sep 5", "Sep 4"
  const formatLeetCodeDate = (date) => {
    if (!date) return '—';
    const d = new Date(date);
    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin} minute${diffMin > 1 ? 's' : ''} ago`;
    if (diffHours < 24 && now.getDate() === d.getDate()) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) {
      return d.toLocaleDateString('en-US', { weekday: 'short' });
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatFullDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const getDifficultyColor = (diff) => {
    switch (diff) {
      case 'Easy':
        return 'text-emerald-500 dark:text-emerald-400';
      case 'Hard':
        return 'text-red-500 dark:text-red-400';
      case 'Medium':
      default:
        return 'text-amber-500 dark:text-amber-400';
    }
  };

  const getStatusDisplay = (status) => {
    switch (status) {
      case 'Accepted':
        return { text: 'Accepted', color: 'text-slate-800 dark:text-slate-200 font-medium' };
      case 'Time Limit Exceeded':
        return { text: 'Time Limit Exceeded', color: 'text-slate-500 dark:text-slate-400' };
      case 'Wrong Answer':
        return { text: 'Wrong Answer', color: 'text-slate-500 dark:text-slate-400' };
      case 'Runtime Error':
        return { text: 'Runtime Error', color: 'text-slate-500 dark:text-slate-400' };
      case 'Compilation Error':
        return { text: 'Compilation Error', color: 'text-slate-500 dark:text-slate-400' };
      default:
        return { text: status, color: 'text-slate-500 dark:text-slate-400' };
    }
  };

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      {/* ─── Top Navbar ─── */}
      <header className="bg-white/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800/80 sticky top-0 z-40 backdrop-blur-md px-4 sm:px-6 py-3">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Go Back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate('/')}>
              <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600 bg-clip-text text-transparent">
                CodeBattle
              </span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-semibold uppercase tracking-wider">
                Practice History
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user && (
              <div
                onClick={() => navigate(`/profile/${user.username}`)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white text-[10px] font-bold">
                  {user.username?.charAt(0).toUpperCase()}
                </div>
                <span>{user.username}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ─── Main Content Layout ─── */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8 items-start">

          {/* ═════════════════════════════════════════════════════════ */}
          {/* ─── LEFT COLUMN: Practice History Table ──────────────── */}
          {/* ═════════════════════════════════════════════════════════ */}
          <div className="flex-1 min-w-0 w-full">
            {/* Table Header Bar */}
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Practice History
              </h1>

              {/* Filter Button */}
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition shadow-sm ${
                  showFilters || filterStatus || filterLanguage || filterDifficulty || searchQuery || selectedTag
                    ? 'border-orange-500 text-orange-600 dark:text-orange-400 bg-orange-50/50 dark:bg-orange-950/20'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filter</span>
                {(filterStatus || filterLanguage || filterDifficulty || searchQuery || selectedTag) && (
                  <span className="w-2 h-2 rounded-full bg-orange-500" />
                )}
              </button>
            </div>

            {/* Collapsible Filter Toolbar */}
            {showFilters && (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 mb-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 animate-fade-in">
                {/* Search problem */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search problem..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                {/* Status select */}
                <select
                  value={filterStatus}
                  onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500"
                >
                  <option value="">All Statuses</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Wrong Answer">Wrong Answer</option>
                  <option value="Time Limit Exceeded">Time Limit Exceeded</option>
                  <option value="Runtime Error">Runtime Error</option>
                  <option value="Compilation Error">Compile Error</option>
                </select>

                {/* Difficulty select */}
                <select
                  value={filterDifficulty}
                  onChange={(e) => setFilterDifficulty(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500"
                >
                  <option value="">All Difficulties</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>

                {/* Language select */}
                <select
                  value={filterLanguage}
                  onChange={(e) => { setFilterLanguage(e.target.value); setPage(1); }}
                  className="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-orange-500"
                >
                  <option value="">All Languages</option>
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                  <option value="cpp">C++</option>
                </select>

                {(filterStatus || filterLanguage || filterDifficulty || searchQuery || selectedTag) && (
                  <div className="sm:col-span-2 md:col-span-4 flex justify-end">
                    <button
                      onClick={() => {
                        setFilterStatus('');
                        setFilterLanguage('');
                        setFilterDifficulty('');
                        setSearchQuery('');
                        setSelectedTag('');
                        setPage(1);
                      }}
                      className="text-xs text-orange-500 hover:text-orange-600 font-semibold"
                    >
                      Clear all filters
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Practice History Table */}
            <div className="border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
              {/* Table Column Headers */}
              <div className="grid grid-cols-12 gap-3 px-6 py-3.5 border-b border-slate-100 dark:border-slate-800/80 text-xs font-semibold text-slate-400 dark:text-slate-500 select-none">
                <div
                  className="col-span-3 sm:col-span-2 flex items-center gap-1 cursor-pointer hover:text-slate-700 dark:hover:text-slate-300"
                  onClick={() => toggleSort('date')}
                >
                  <span>Last Submitted</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
                <div
                  className="col-span-5 sm:col-span-6 flex items-center gap-1 cursor-pointer hover:text-slate-700 dark:hover:text-slate-300"
                  onClick={() => toggleSort('problem')}
                >
                  <span>Problem</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
                <div className="col-span-2 sm:col-span-2">
                  <span>Last Result</span>
                </div>
                <div
                  className="col-span-2 sm:col-span-2 flex items-center justify-center gap-1 cursor-pointer hover:text-slate-700 dark:hover:text-slate-300"
                  onClick={() => toggleSort('count')}
                >
                  <span>Submissions</span>
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </div>

              {/* Table Content */}
              {loading ? (
                <div className="py-24 text-center">
                  <div className="inline-flex flex-col items-center gap-3">
                    <div className="w-7 h-7 border-2 border-slate-300 dark:border-slate-700 border-t-orange-500 rounded-full animate-spin" />
                    <span className="text-xs text-slate-400">Loading your practice history...</span>
                  </div>
                </div>
              ) : groupedSubmissions.length === 0 ? (
                <div className="py-20 text-center">
                  <div className="text-slate-400 text-sm">No submissions found matching criteria</div>
                  <button
                    onClick={() => navigate('/problems')}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs transition shadow-sm"
                  >
                    Solve Problems
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {groupedSubmissions.map((group) => {
                    const statusInfo = getStatusDisplay(group.lastResult);
                    const isExpanded = expandedProblem === group.problemId;

                    return (
                      <div key={group.problemId} className="group/row">
                        {/* Primary Row */}
                        <div
                          className={`grid grid-cols-12 gap-3 px-6 py-4 items-center cursor-pointer transition-colors ${
                            isExpanded
                              ? 'bg-slate-50/80 dark:bg-slate-800/40'
                              : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                          }`}
                          onClick={() => setExpandedProblem(isExpanded ? null : group.problemId)}
                        >
                          {/* 1. Last Submitted */}
                          <div className="col-span-3 sm:col-span-2 text-xs text-slate-500 dark:text-slate-400 font-normal">
                            {formatLeetCodeDate(group.lastDate)}
                          </div>

                          {/* 2. Problem with Checkmark & Difficulty below */}
                          <div className="col-span-5 sm:col-span-6 flex items-start gap-2.5 min-w-0">
                            {/* Solved checkmark */}
                            {group.accepted ? (
                              <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" strokeWidth={2.5} />
                            ) : (
                              <div className="w-4 h-4 flex-shrink-0" />
                            )}

                            <div className="min-w-0">
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/problem/${group.problemId}`);
                                }}
                                className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate hover:text-orange-500 dark:hover:text-orange-400 transition"
                              >
                                {group.problemTitle}
                              </div>
                              <div className={`text-[11px] font-medium ${getDifficultyColor(group.difficulty)} mt-0.5`}>
                                {group.difficulty === 'Medium' ? 'Med.' : group.difficulty}
                              </div>
                            </div>
                          </div>

                          {/* 3. Last Result */}
                          <div className="col-span-2 sm:col-span-2">
                            <span className={`text-xs ${statusInfo.color}`}>
                              {statusInfo.text}
                            </span>
                          </div>

                          {/* 4. Submissions Count with Dropdown Chevron */}
                          <div className="col-span-2 sm:col-span-2 flex items-center justify-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                            <span>{group.count}</span>
                            {group.count > 0 && (
                              isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              )
                            )}
                          </div>
                        </div>

                        {/* Expandable Submissions Accordion */}
                        {isExpanded && (
                          <div className="bg-slate-50/60 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/80 px-6 py-2.5 divide-y divide-slate-100 dark:divide-slate-800/40">
                            {group.submissions.map((sub, idx) => (
                              <div
                                key={sub._id || idx}
                                className="py-2 flex items-center justify-between text-xs hover:bg-slate-100/50 dark:hover:bg-slate-800/40 px-3 rounded-lg transition"
                              >
                                <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400">
                                  <span className="font-mono text-[11px]">{formatFullDate(sub.submittedAt)}</span>
                                  <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                                    {sub.language}
                                  </span>
                                  {sub.totalTestCases > 0 && (
                                    <span className="text-[11px]">
                                      {sub.testCasesPassed}/{sub.totalTestCases} passed
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-4">
                                  <span className={`font-semibold ${getStatusDisplay(sub.status).color}`}>
                                    {sub.status}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {sub.runtime > 0 ? `${sub.runtime}ms` : '—'}
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCodeModalSub(sub);
                                    }}
                                    className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 hover:bg-orange-500 hover:text-white text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition"
                                  >
                                    View Code
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="flex items-center justify-between mt-4 text-xs">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 transition font-medium"
                >
                  Previous
                </button>
                <span className="text-slate-400">
                  Page {page} of {pagination.pages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                  disabled={page === pagination.pages}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 transition font-medium"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {/* ═════════════════════════════════════════════════════════ */}
          {/* ─── RIGHT COLUMN: Summary Panel (4 LeetCode Cards) ───── */}
          {/* ═════════════════════════════════════════════════════════ */}
          <div className="w-full lg:w-[360px] xl:w-[380px] flex-shrink-0 space-y-4">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Summary
            </h2>

            {/* ─── CARD 1: Total Solved & Beats % ─── */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Total Solved
              </div>

              <div className="flex items-baseline justify-between mb-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-sky-500 dark:text-sky-400 tracking-tight">
                    {stats?.solvedProblems?.total || 0}
                  </span>
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Problems
                  </span>
                </div>

                {/* Beats % badge with icon */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Beats {stats?.beatsPercentage ?? '79.8'}%</span>
                </div>
              </div>

              {/* Difficulty breakdown pills */}
              <div className="grid grid-cols-3 gap-2">
                {/* Easy */}
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-100 dark:border-cyan-900/40">
                  <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">Easy</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {stats?.solvedProblems?.easy || 0}
                  </span>
                </div>

                {/* Medium */}
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                  <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Med.</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {stats?.solvedProblems?.medium || 0}
                  </span>
                </div>

                {/* Hard */}
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40">
                  <span className="text-xs font-semibold text-red-600 dark:text-red-400">Hard</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {stats?.solvedProblems?.hard || 0}
                  </span>
                </div>
              </div>
            </div>

            {/* ─── CARD 2: Submissions & Acceptance Stats ─── */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                  Submissions
                </div>
                <div className="text-2xl font-extrabold text-purple-600 dark:text-purple-400 tracking-tight">
                  {stats?.totalSubmissions || 0}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                  Acceptance
                </div>
                <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
                  {stats?.acceptanceRate || 0}%
                </div>
              </div>
            </div>

            {/* ─── CARD 3: Skills Packed Bubble Graph ─── */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Skill Cloud
                </div>
              </div>

              <SkillBubbleGraph
                skills={stats?.skills || []}
                onSelectTag={(tagName) => setSelectedTag(tagName === selectedTag ? '' : tagName)}
                onOpenModal={() => setIsSkillModalOpen(true)}
                selectedTag={selectedTag}
              />
            </div>

            {/* ─── CARD 4: Activity & Submissions Histogram Chart (Matching User Images) ─── */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
              <MonthlyActivityChart
                monthlyData={monthlyData}
                selectedYear={selectedYear}
                selectedMonth={selectedMonth}
                onSelectMonth={(y, m) => {
                  setSelectedYear(y);
                  setSelectedMonth(m);
                }}
              />
            </div>

          </div>
        </div>
      </main>

      {/* ─── Modals ─── */}
      {codeModalSub && (
        <CodeModal
          submission={codeModalSub}
          onClose={() => setCodeModalSub(null)}
        />
      )}

      {isSkillModalOpen && (
        <SkillCloudModal
          skills={stats?.skills || []}
          onClose={() => setIsSkillModalOpen(false)}
          onSelectTag={(tagName) => setSelectedTag(tagName)}
        />
      )}
    </div>
  );
}
