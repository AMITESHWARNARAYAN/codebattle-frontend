import { useState } from 'react';
import { DIFF_COLORS } from './constants';

/* ─── Skeleton Loader ─── */
export function Skeleton({ lines = 6 }) {
  return (
    <div className="p-5 space-y-3 animate-pulse">
      {[...Array(lines)].map((_, i) => (
        <div key={i} className="h-4 bg-slate-200 dark:bg-[#ffffff10] rounded" style={{ width: `${50 + Math.random() * 50}%` }} />
      ))}
    </div>
  );
}

/* ─── Confetti Effect ─── */
export function Confetti({ show }) {
  if (!show) return null;
  const colors = ['#2cbb5d', '#ffc01e', '#00b8a3', '#ef4743', '#a855f7', '#3b82f6'];
  return (
    <div className="fixed inset-0 pointer-events-none z-50">
      {[...Array(60)].map((_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 0.5;
        const dur = 1.5 + Math.random() * 1.5;
        const color = colors[i % colors.length];
        const size = 4 + Math.random() * 6;
        return (
          <div key={i} className="absolute" style={{
            left: `${left}%`, top: '-10px',
            width: size, height: size * 1.5,
            backgroundColor: color,
            borderRadius: '2px',
            animation: `confettiFall ${dur}s ease-in ${delay}s forwards`,
            transform: `rotate(${Math.random() * 360}deg)`,
          }} />
        );
      })}
      <style>{`@keyframes confettiFall { 0% { opacity:1; transform: translateY(0) rotate(0deg); } 100% { opacity:0; transform: translateY(100vh) rotate(${360 + Math.random() * 720}deg); } }`}</style>
    </div>
  );
}

/* ─── Keyboard Shortcuts Modal ─── */
export function ShortcutsModal({ show, onClose }) {
  if (!show) return null;
  const shortcuts = [
    ['Ctrl + Enter', 'Run Code'],
    ['Ctrl + Shift + Enter', 'Submit Code'],
    ['Ctrl + S', 'Save Draft'],
    ['Ctrl + ]', 'Increase Font'],
    ['Ctrl + [', 'Decrease Font'],
    ['Ctrl + /', 'Toggle Comment'],
    ['Ctrl + Z', 'Undo'],
    ['Ctrl + Shift + Z', 'Redo'],
    ['?', 'Show Shortcuts'],
  ];
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="bg-white dark:bg-[#282828] rounded-xl border border-slate-300 dark:border-[#3c3c3c] p-6 w-[420px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-800 dark:text-white">Keyboard Shortcuts</h3>
          <button onClick={onClose} className="text-slate-400 dark:text-[#eff1f680] hover:text-slate-650 dark:hover:text-white transition">✕</button>
        </div>
        <div className="space-y-2">
          {shortcuts.map(([key, desc]) => (
            <div key={key} className="flex justify-between items-center py-1.5">
              <span className="text-xs text-slate-600 dark:text-[#eff1f6cc]">{desc}</span>
              <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-[#3c3c3c] rounded text-[10px] text-slate-650 dark:text-[#eff1f6a0] font-mono">{key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Helpers for LeetCode-exact Formatting ─── */
export function formatNamedInput(rawInput, metaParams = []) {
  if (!rawInput || typeof rawInput !== 'string') return rawInput || '';
  const trimmed = rawInput.trim();

  // If already contains variable assignment e.g. "nums = [2,7,11,15], target = 9"
  if (trimmed.includes(' = ') || /^[a-zA-Z_$][a-zA-Z0-9_$]*\s*=/.test(trimmed)) {
    return trimmed;
  }

  // If no metaParams provided, return raw input
  if (!metaParams || metaParams.length === 0) {
    return trimmed;
  }

  // Try parsing as JSON array e.g. "[[2,7,11,15], 9]" or "[10, 7]"
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed) && parsed.length === metaParams.length) {
      return metaParams.map((p, idx) => `${p.name} = ${JSON.stringify(parsed[idx])}`).join(', ');
    }
  } catch {
    // Continue to comma splitting
  }

  // Parse comma-separated inputs outside brackets/quotes
  const parts = [];
  let cur = '';
  let bracketDepth = 0;
  let inQuotes = false;
  let quoteChar = '';

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inQuotes) {
      cur += ch;
      if (ch === quoteChar && trimmed[i - 1] !== '\\') {
        inQuotes = false;
      }
    } else if (ch === '"' || ch === "'") {
      inQuotes = true;
      quoteChar = ch;
      cur += ch;
    } else if (ch === '[' || ch === '{' || ch === '(') {
      bracketDepth++;
      cur += ch;
    } else if (ch === ']' || ch === '}' || ch === ')') {
      bracketDepth--;
      cur += ch;
    } else if (ch === ',' && bracketDepth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());

  if (parts.length === metaParams.length) {
    return metaParams.map((p, idx) => `${p.name} = ${parts[idx]}`).join(', ');
  }

  if (metaParams.length === 1 && parts.length === 1) {
    return `${metaParams[0].name} = ${parts[0]}`;
  }

  return trimmed;
}

export function formatConstraint(text) {
  if (!text) return '';
  return text
    .replace(/(\d+)\^([0-9\-]+)/g, '$1<sup>$2</sup>')
    .replace(/([a-zA-Z_]+)\^([0-9\-]+)/g, '$1<sup>$2</sup>')
    .replace(/^[-•*]\s*/, '')
    .trim();
}

/* ─── Description Tab (Exact LeetCode Format) ─── */
export function DescriptionTab({ problem, liked, disliked, likeCount, dislikeCount, bookmarked, onLike, onDislike, onBookmark, hints, unlockedHints, onUnlockHint, similarProblems, onNavigate, loading }) {
  const [showTags, setShowTags] = useState(true);

  if (loading) return <Skeleton lines={12} />;

  // Extract examples: use DB examples, fallback to first 3 public testcases as safety net
  let examples = problem.examples || [];
  if (examples.length === 0 || (examples.length === 1 && (!examples[0].input || examples[0].input === 'None' || examples[0].input === 'none'))) {
    const publicCases = (problem.testCases || []).filter(tc => !tc.isHidden).slice(0, 3);
    if (publicCases.length > 0) {
      examples = publicCases.map(tc => ({
        input: tc.input,
        output: tc.expectedOutput,
        explanation: ''
      }));
    } else {
      examples = [];
    }
  }

  const constraints = problem.constraints || '';

  return (
    <div className="p-5 space-y-6 text-sm">
      {/* Title + Category + Difficulty */}
      <div>
        <div className="flex items-center gap-2 mb-2.5 flex-wrap">
          {problem.category && (
            <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 dark:bg-[#2a2a2a] text-slate-700 dark:text-white flex items-center gap-1.5 border border-slate-200 dark:border-[#3e3e3e]" style={{ borderLeft: `3px solid ${problem.category.color || '#3b82f6'}` }}>
              <span>{problem.category.icon || '📚'}</span>
              <span>{problem.category.name}</span>
            </span>
          )}
          <span className="text-xs px-2.5 py-0.5 rounded font-bold border" style={{ color: DIFF_COLORS[problem.difficulty] || '#cbd5e1', backgroundColor: `${DIFF_COLORS[problem.difficulty]}12`, borderColor: `${DIFF_COLORS[problem.difficulty]}25` }}>{problem.difficulty}</span>
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{problem.title}</h1>
      </div>

      {/* Like / Dislike / Bookmark */}
      <div className="flex items-center gap-3 text-slate-500 dark:text-[#eff1f6a0]">
        <button onClick={onLike} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition ${liked ? 'bg-[#2cbb5d20] text-[#2cbb5d]' : 'hover:bg-slate-200 dark:hover:bg-[#3c3c3c]'}`}>
          <svg className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z" /><path d="M7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3" /></svg>
          {likeCount > 0 && likeCount}
        </button>
        <button onClick={onDislike} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition ${disliked ? 'bg-[#ef474320] text-[#ef4743]' : 'hover:bg-slate-200 dark:hover:bg-[#3c3c3c]'}`}>
          <svg className="w-4 h-4" fill={disliked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M10 15V19a3 3 0 003 3l4-9V2H5.72a2 2 0 00-2 1.7l-1.38 9a2 2 0 002 2.3H10z" /><path d="M17 2h2.67A2.31 2.31 0 0122 4v7a2.31 2.31 0 01-2.33 2H17" /></svg>
          {dislikeCount > 0 && dislikeCount}
        </button>
        <button onClick={onBookmark} className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition ${bookmarked ? 'bg-[#ffc01e20] text-[#ffc01e]' : 'hover:bg-slate-200 dark:hover:bg-[#3c3c3c]'}`}>
          <svg className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z" /></svg>
        </button>
      </div>

      {/* Problem Statement — Rich HTML with formatting */}
      <div className="text-slate-800 dark:text-[#eff1f6] leading-relaxed text-sm description-content dark-desc" dangerouslySetInnerHTML={{ __html: problem.description }} />

      {/* Examples — Exact LeetCode Card Presentation */}
      <div className="space-y-5">
        {examples.map((ex, i) => {
          const formattedInput = formatNamedInput(ex.input, problem.metaData?.params);
          return (
            <div key={i} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-bold text-slate-900 dark:text-white text-xs tracking-wide">
                  Example {i + 1}:
                </p>
                <button
                  onClick={() => {
                    const text = `Input: ${formattedInput}\nOutput: ${ex.output}${ex.explanation ? `\nExplanation: ${ex.explanation}` : ''}`;
                    navigator.clipboard.writeText(text);
                    toast.success(`Example ${i + 1} copied to clipboard!`);
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white flex items-center gap-1.5 transition px-2 py-0.5 rounded bg-slate-200/70 hover:bg-slate-300 dark:bg-white/5 dark:hover:bg-white/10"
                  title="Copy this example"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  <span>Copy</span>
                </button>
              </div>

              <div className="bg-slate-100/90 dark:bg-[#1a1a1a] rounded-xl p-4 border border-slate-200/90 dark:border-[#333333] font-mono text-xs space-y-2 select-text shadow-xs">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Input: </span>
                  <span className="text-slate-700 dark:text-[#eff1f6cc] whitespace-pre-wrap">{formattedInput}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Output: </span>
                  <span className="text-slate-700 dark:text-[#eff1f6cc] whitespace-pre-wrap">{ex.output}</span>
                </div>
                {ex.explanation && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-[#2a2a2a]">
                    <span className="font-bold text-slate-900 dark:text-white">Explanation: </span>
                    <span className="text-slate-600 dark:text-[#eff1f6b0] whitespace-pre-wrap">{ex.explanation}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Constraints — LeetCode-style with code pills & superscripts */}
      {constraints && constraints.toLowerCase() !== 'none' && (
        <div className="space-y-2 pt-2">
          <p className="font-bold text-slate-900 dark:text-white text-xs tracking-wide">Constraints:</p>
          <ul className="space-y-1.5 list-none">
            {constraints
              .split(/\n|(?<=\.)\s+(?=[0-9A-Za-z-–])/g)
              .map(c => c.trim())
              .filter(Boolean)
              .map((c, i) => (
                <li key={i} className="text-xs text-slate-600 dark:text-[#eff1f6cc] flex items-start gap-2">
                  <span className="text-slate-400 dark:text-slate-500 font-black select-none mt-0.5">•</span>
                  <code
                    className="bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded-md text-slate-800 dark:text-[#eff1f6] font-mono text-[12px] border border-slate-200/60 dark:border-white/5"
                    dangerouslySetInnerHTML={{ __html: formatConstraint(c) }}
                  />
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* Follow-up Section (if problem has one) */}
      {problem.followUp && (
        <div className="p-3.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-xs text-slate-800 dark:text-slate-200 space-y-1">
          <p className="font-bold text-orange-500 flex items-center gap-1.5">
            <span>💡</span> Follow-up:
          </p>
          <p className="text-slate-700 dark:text-slate-300 pl-5 leading-relaxed">{problem.followUp}</p>
        </div>
      )}

      {/* Topics / Tags (collapsible) */}
      {problem.tags && problem.tags.length > 0 && (
        <div>
          <button onClick={() => setShowTags(!showTags)} className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs tracking-wide">
            Topics <svg className={`w-3 h-3 transition-transform ${showTags ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" /></svg>
          </button>
          {showTags && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {problem.tags.map((tag, i) => <span key={i} className="px-2.5 py-1 rounded-full bg-slate-200 dark:bg-[#ffffff0f] text-slate-600 dark:text-[#eff1f6a0] hover:bg-slate-300 dark:hover:bg-[#ffffff18] cursor-pointer transition text-xs">{tag}</span>)}
            </div>
          )}
        </div>
      )}

      {/* Company Tags */}
      {problem.companyTags && problem.companyTags.length > 0 && (
        <div>
          <p className="font-bold text-slate-900 dark:text-white text-xs tracking-wide mb-2">Companies</p>
          <div className="flex flex-wrap gap-1.5">
            {problem.companyTags.map((c, i) => <span key={i} className="px-2.5 py-1 rounded-full bg-slate-200 dark:bg-[#ffffff0f] text-slate-650 dark:text-[#eff1f6a0] text-xs">{c}</span>)}
          </div>
        </div>
      )}

      {/* Hints */}
      {hints && hints.length > 0 && (
        <div>
          <p className="font-bold text-slate-900 dark:text-white text-xs tracking-wide mb-2">Hints</p>
          <div className="space-y-2">
            {hints.map((hint, i) => (
              <button key={i} onClick={() => onUnlockHint(i)} className="w-full text-left p-3 rounded-lg bg-slate-200/50 dark:bg-[#ffffff08] hover:bg-slate-200 dark:hover:bg-[#ffffff12] transition text-xs">
                {unlockedHints.includes(i)
                  ? <span className="text-slate-700 dark:text-[#eff1f6cc]">{typeof hint === 'string' ? hint : hint.content || hint.title}</span>
                  : <span className="text-slate-500 dark:text-[#eff1f6a0]">💡 Hint {i + 1} — Click to reveal</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Similar Problems */}
      {similarProblems && similarProblems.length > 0 && (
        <div>
          <p className="font-bold text-slate-900 dark:text-white text-xs tracking-wide mb-2">Similar Questions</p>
          <div className="space-y-1">
            {similarProblems.map((sp, i) => (
              <button key={i} onClick={() => onNavigate && onNavigate(sp._id)} className="flex items-center justify-between w-full p-2 rounded hover:bg-slate-200 dark:hover:bg-[#ffffff08] transition text-xs">
                <span className="text-slate-700 dark:text-[#eff1f6cc]">{sp.title}</span>
                <span style={{ color: DIFF_COLORS[sp.difficulty] || '#cbd5e1' }}>{sp.difficulty}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex gap-6 text-xs text-slate-500 dark:text-[#eff1f680] pt-2 border-t border-slate-200 dark:border-[#ffffff10]">
        {problem.totalSubmissions != null && <span>Submissions: {problem.totalSubmissions}</span>}
        {problem.acceptanceRate != null && <span>Acceptance: {problem.acceptanceRate}%</span>}
      </div>
    </div>
  );
}

/* ─── Editorial Tab ─── */
export function EditorialTab({ editorial, loading, onLoad }) {
  if (!editorial && !loading) {
    return (
      <div className="p-6 text-center">
        <p className="text-slate-500 dark:text-[#eff1f680] text-sm mb-4">Generate AI-powered editorial for this problem</p>
        <button onClick={onLoad} className="px-4 py-2 bg-[#2cbb5d] text-white rounded-lg text-sm font-medium hover:bg-[#26a651] transition">Generate Editorial</button>
      </div>
    );
  }
  if (loading) return <Skeleton lines={10} />;
  return <div className="p-5 text-sm text-slate-700 dark:text-[#eff1f6cc] leading-relaxed whitespace-pre-wrap">{editorial}</div>;
}

/* ─── Solutions/Discussions Tab ─── */
export function SolutionsTab({ discussions, loading, discussionCount }) {
  if (loading) return <Skeleton lines={6} />;
  if (!discussions || discussions.length === 0) {
    return <div className="p-6 text-center text-slate-500 dark:text-[#eff1f680] text-sm">No community solutions yet.</div>;
  }
  return (
    <div className="p-4 space-y-2">
      <div className="text-xs text-slate-500 dark:text-[#eff1f680] mb-3">{discussionCount || discussions.length} solutions</div>
      {discussions.map((d, i) => (
        <div key={i} className="p-3 rounded-lg bg-slate-200/50 dark:bg-[#ffffff08] hover:bg-slate-200 dark:hover:bg-[#ffffff12] transition cursor-pointer">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-slate-800 dark:text-white">{d.title || 'Untitled'}</span>
            <span className="text-xs text-slate-500 dark:text-[#eff1f680]">{d.upvotes?.length || 0} 👍</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-[#eff1f680]">
            {d.user?.username || 'Anonymous'} • {d.comments?.length || 0} comments
            {d.tags?.map((t, j) => <span key={j} className="ml-2 px-1.5 py-0.5 rounded bg-slate-250 dark:bg-[#ffffff10] text-[10px] text-slate-600 dark:text-slate-300">{t}</span>)}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── Submissions Tab ─── */
export function SubmissionsTab({ submissions, loading, onViewCode }) {
  if (loading) return <Skeleton lines={8} />;
  if (!submissions || submissions.length === 0) {
    return <div className="p-6 text-center text-slate-500 dark:text-[#eff1f680] text-sm">No submissions yet. Solve the problem!</div>;
  }

  const timeAgo = (date) => {
    const s = Math.floor((Date.now() - new Date(date)) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
    if (s < 2592000) return `${Math.floor(s / 86400)} days ago`;
    return new Date(date).toLocaleDateString();
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-slate-700 dark:text-[#eff1f6cc]">
        <thead>
          <tr className="text-slate-550 dark:text-[#eff1f680] border-b border-slate-250 dark:border-[#ffffff10]">
            <th className="text-left p-3 font-medium">Status</th>
            <th className="text-left p-3 font-medium">Language</th>
            <th className="text-left p-3 font-medium">Runtime</th>
            <th className="text-left p-3 font-medium">Memory</th>
            <th className="text-left p-3 font-medium">Time</th>
          </tr>
        </thead>
        <tbody>
          {submissions.map((s, i) => (
            <tr key={i} className="border-b border-slate-200/60 dark:border-[#ffffff08] hover:bg-slate-100 dark:hover:bg-[#ffffff08] cursor-pointer transition" onClick={() => onViewCode?.(s)}>
              <td className="p-3"><span className={`font-medium ${s.status === 'Accepted' ? 'text-[#2cbb5d]' : 'text-[#ef4743]'}`}>{s.status}</span></td>
              <td className="p-3">{s.language}</td>
              <td className="p-3">{s.runtime || 0} ms</td>
              <td className="p-3">{typeof s.memory === 'number' ? s.memory.toFixed(1) : s.memory || 0} MB</td>
              <td className="p-3 text-slate-500 dark:text-[#eff1f680]">{timeAgo(s.submittedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Percentile Bar ─── */
export function PercentileBar({ label, value, percentile, unit }) {
  if (percentile == null) return null;
  return (
    <div className="flex items-center gap-3 text-xs">
      <div className="w-16 text-slate-550 dark:text-[#eff1f680]">{label}</div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-slate-800 dark:text-white font-medium">{value} {unit}</span>
          <span className="text-[#2cbb5d] font-medium">Beats {percentile}%</span>
        </div>
        <div className="h-2 bg-slate-200 dark:bg-[#3c3c3c] rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#2cbb5d] to-[#00b8a3] rounded-full transition-all duration-700" style={{ width: `${percentile}%` }} />
        </div>
      </div>
    </div>
  );
}

/* ─── Notes Tab ─── */
export function NotesTab({ problemId }) {
  const [note, setNote] = useState(() => localStorage.getItem(`note_${problemId}`) || '');
  const [saved, setSaved] = useState(false);

  const handleChange = (e) => {
    const v = e.target.value;
    setNote(v);
    localStorage.setItem(`note_${problemId}`, v);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="p-5 space-y-3 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <span>📝</span> Personal Scratchpad & Notes
        </h3>
        {saved && <span className="text-xs text-emerald-500 font-semibold animate-pulse">✓ Saved</span>}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Jot down your algorithm approach, edge cases, or complexity notes. Auto-saved locally per problem.
      </p>
      <textarea
        value={note}
        onChange={handleChange}
        placeholder="Write pseudocode, ideas, edge cases, time/space complexity analysis here..."
        className="w-full flex-1 min-h-[350px] p-4 bg-slate-100 dark:bg-black/30 border border-slate-300 dark:border-[#3c3c3c] rounded-xl font-mono text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-orange-500 transition resize-none leading-relaxed"
      />
    </div>
  );
}

/* ─── TestCase Panel (with editable inputs + custom cases + pass/fail badges) ─── */
export function TestCasePanel({ testCases, activeCase, setActiveCase, runResult, submitResult, activeTab, setActiveTab, customCases, setCustomCases, onAddCase, onRemoveCase, onCloneCase, metaParams }) {
  const allCases = [...(testCases || []), ...(customCases || [])];
  const activeResult = submitResult || runResult;
  const result = activeTab === 'result' ? activeResult : null;

  const handleInputChange = (idx, value) => {
    if (idx >= (testCases || []).length) {
      // Custom case
      const ci = idx - (testCases || []).length;
      const updated = [...(customCases || [])];
      updated[ci] = { ...updated[ci], input: value };
      setCustomCases(updated);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 dark:bg-[#1e1e1e] text-slate-800 dark:text-white">
      <div className="flex items-center border-b border-slate-300 dark:border-[#3c3c3c] bg-slate-200 dark:bg-[#282828] px-3">
        <button onClick={() => setActiveTab('testcase')} className={`px-3 py-2 text-xs font-medium border-b-2 transition ${activeTab === 'testcase' ? 'border-slate-800 dark:border-white text-slate-800 dark:text-white' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-850 dark:hover:text-white'}`}>Testcase</button>
        <button onClick={() => setActiveTab('result')} className={`px-3 py-2 text-xs font-medium border-b-2 transition ${activeTab === 'result' ? 'border-slate-800 dark:border-white text-slate-800 dark:text-white' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-850 dark:hover:text-white'}`}>
          Test Result
          {result && <span className={`ml-1.5 inline-block w-1.5 h-1.5 rounded-full ${result.status === 'Accepted' ? 'bg-[#2cbb5d]' : 'bg-[#ef4743]'}`} />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'testcase' ? (
          <div>
            <div className="flex gap-1.5 mb-3 flex-wrap items-center">
              {allCases.map((_, i) => {
                const caseOut = activeResult?.outputs?.find(o => o.testCase === (i + 1));
                return (
                  <button key={i} onClick={() => setActiveCase(i)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${activeCase === i ? 'bg-slate-200 dark:bg-white/15 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    <span>Case {i + 1}</span>
                    {caseOut && (
                      <span className={`text-[11px] font-black ${caseOut.passed ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {caseOut.passed ? '✓' : '✗'}
                      </span>
                    )}
                    {i >= (testCases || []).length && (
                      <span onClick={(e) => { e.stopPropagation(); onRemoveCase?.(i - (testCases || []).length); }} className="ml-1 text-rose-500 hover:text-rose-400 font-black">×</span>
                    )}
                  </button>
                );
              })}
              <button onClick={onAddCase} className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 transition" title="Add custom test case">+ Custom Case</button>
            </div>
            {allCases[activeCase] && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Input (JSON Args)</label>
                  {activeCase < (testCases || []).length && onCloneCase && (
                    <button
                      onClick={() => onCloneCase(allCases[activeCase])}
                      className="text-[11px] font-semibold text-orange-500 hover:text-orange-400 transition"
                    >
                      + Clone &amp; Edit
                    </button>
                  )}
                </div>
                <div>
                  {activeCase >= (testCases || []).length ? (
                    <textarea value={allCases[activeCase].input || ''} onChange={e => handleInputChange(activeCase, e.target.value)}
                      className="mt-1 w-full bg-white dark:bg-[#282828] rounded-lg p-3 font-mono text-xs text-slate-800 dark:text-[#eff1f6cc] outline-none border border-slate-300 dark:border-[#3c3c3c] focus:border-[#ffa116] transition resize-none" rows={3} placeholder='Enter JSON args e.g. [[2,7,11,15], 9]' />
                  ) : (
                    <div className="mt-1 bg-slate-100 dark:bg-[#282828] rounded-lg p-3 font-mono text-xs text-slate-700 dark:text-[#eff1f6cc] whitespace-pre-wrap break-all border border-slate-200 dark:border-none">{formatNamedInput(allCases[activeCase].input, metaParams)}</div>
                  )}
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Expected Output</label>
                  {activeCase >= (testCases || []).length ? (
                    <input
                      type="text"
                      value={allCases[activeCase].expectedOutput || ''}
                      onChange={e => {
                        const ci = activeCase - (testCases || []).length;
                        const updated = [...(customCases || [])];
                        updated[ci] = { ...updated[ci], expectedOutput: e.target.value };
                        setCustomCases(updated);
                      }}
                      placeholder="Optional expected output..."
                      className="mt-1 w-full bg-white dark:bg-[#282828] rounded-lg px-3 py-2 font-mono text-xs text-slate-800 dark:text-[#eff1f6cc] outline-none border border-slate-300 dark:border-[#3c3c3c] focus:border-[#ffa116] transition"
                    />
                  ) : (
                    <div className="mt-1 bg-slate-100 dark:bg-[#282828] rounded-lg p-3 font-mono text-xs text-slate-700 dark:text-[#eff1f6cc] whitespace-pre-wrap break-all border border-slate-200 dark:border-none">{allCases[activeCase].expectedOutput || '—'}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            {!result ? (
              <div className="text-center text-slate-500 dark:text-slate-400 text-xs py-8">Run or submit your code to see results</div>
            ) : (result.status?.toLowerCase() === 'compilation error' || result.status?.toLowerCase() === 'compile error') ? (
              <div className="space-y-3">
                <div className="text-lg font-bold text-red-500">
                  Compile Error
                </div>
                <div className="bg-[#ff4b4b0a] border border-[#ff4b4b22] rounded-lg p-4 font-mono text-xs text-[#ff8e8e] whitespace-pre-wrap leading-relaxed select-text max-h-[300px] overflow-y-auto custom-scrollbar">
                  {result.compile_output || (result.errors && result.errors[0]) || 'Unknown compilation error'}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className={`text-lg font-semibold ${result.status === 'Accepted' ? 'text-[#2cbb5d]' : result.status === 'Executed' ? 'text-sky-500' : 'text-[#ef4743]'}`}>
                    {result.status === 'Accepted' ? '✓ Accepted' : result.status === 'Executed' ? '▶ Executed' : `✗ ${result.status}`}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {result.status === 'Executed'
                      ? `${result.totalTestCases} custom case(s) ran`
                      : `${result.testCasesPassed}/${result.totalTestCases} test cases passed`}
                  </div>
                </div>

                {result.status === 'Accepted' && (
                  <div className="space-y-2">
                    {result.runtimePercentile != null && <PercentileBar label="Runtime" value={result.executionTime || 0} percentile={result.runtimePercentile} unit="ms" />}
                    {result.memoryPercentile != null && <PercentileBar label="Memory" value={(result.memoryUsed || 0).toFixed?.(2) || 0} percentile={result.memoryPercentile} unit="MB" />}
                    {result.runtimePercentile == null && (
                      <div className="flex gap-6 text-xs">
                        <div><span className="text-slate-500 dark:text-[#eff1f680]">Runtime: </span><span className="text-slate-800 dark:text-white">{result.executionTime || 0} ms</span></div>
                        <div><span className="text-slate-500 dark:text-[#eff1f680]">Memory: </span><span className="text-slate-800 dark:text-white">{(result.memoryUsed || 0).toFixed?.(2) || 0} MB</span></div>
                      </div>
                    )}
                  </div>
                )}

                {result.outputs?.map((out, i) => {
                  const isNeutralCustom = out.isCustom && out.hasExpectedOutput === false && !out.error;
                  const cardStyle = isNeutralCustom
                    ? 'bg-sky-500/5 border-sky-500/30'
                    : out.passed
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-rose-500/5 border-rose-500/30';
                  const titleStyle = isNeutralCustom
                    ? 'text-sky-600 dark:text-sky-400'
                    : out.passed
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400';
                  const titleLabel = isNeutralCustom
                    ? `▶ Custom Case ${out.testCase}`
                    : `${out.passed ? '✓ Test Case' : '✗ Test Case'} ${out.testCase}`;

                  return (
                  <div key={i} className={`p-4 rounded-xl border text-xs ${cardStyle} relative mb-3 shadow-xs`}>
                    <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-200/50 dark:border-white/10 gap-2">
                      <div className={`font-bold ${titleStyle}`}>
                        {titleLabel}
                      </div>
                      <div className="flex items-center gap-2">
                        {!out.passed && !out.isHidden && out.input && onCloneCase && (
                          <button
                            onClick={() => onCloneCase({ input: out.input, expectedOutput: out.expectedOutput || '' })}
                            className="px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 transition"
                          >
                            Use as Custom
                          </button>
                        )}
                        {out.isHidden && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">
                            Hidden Test Case
                          </span>
                        )}
                      </div>
                    </div>
                    {out.input && (
                      <div className="mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-0.5">Input</span>
                        <div className="bg-slate-100 dark:bg-black/30 p-2 rounded-lg font-mono text-slate-700 dark:text-[#eff1f6cc] break-all border border-slate-200/60 dark:border-white/5">{formatNamedInput(out.input, metaParams)}</div>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                      {out.expectedOutput && (
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-0.5">Expected Output</span>
                          <div className="bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-lg font-mono font-bold text-emerald-700 dark:text-emerald-300 break-all">{out.expectedOutput}</div>
                        </div>
                      )}
                      {out.actualOutput !== undefined && out.actualOutput !== '' && (
                        <div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${titleStyle} block mb-0.5`}>Your Output</span>
                          <div className={`p-2 rounded-lg font-mono font-bold break-all border ${isNeutralCustom ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20' : out.passed ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'}`}>{out.actualOutput}</div>
                        </div>
                      )}
                    </div>
                    {out.stdout && (
                      <div className="mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-0.5">Stdout (Debug Prints)</span>
                        <pre className="bg-slate-900 text-slate-200 p-2.5 rounded-lg font-mono text-[11px] overflow-x-auto whitespace-pre-wrap">{out.stdout}</pre>
                      </div>
                    )}
                    {out.error && <div className="mt-2 text-rose-500 font-mono text-[11px] p-2 bg-rose-500/10 rounded-lg border border-rose-500/20 break-all">{out.error}</div>}
                  </div>
                );})}

                {result.errors?.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                    <div className="text-xs font-bold text-rose-500 mb-1.5">Runtime Errors</div>
                    {result.errors.map((e, i) => <div key={i} className="text-xs font-mono text-rose-600 dark:text-rose-400 break-all">{e}</div>)}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

