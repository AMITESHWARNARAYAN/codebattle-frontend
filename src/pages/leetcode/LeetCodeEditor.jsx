import { useEffect, useState, useRef, Component } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useMatchStore } from '../../store/matchStore';
import Editor from '@monaco-editor/react';
import { toast } from 'react-hot-toast';
import { LANGUAGES, DEFAULT_CODE } from './constants';
import * as api from './api';
import { Skeleton, DescriptionTab, EditorialTab, SolutionsTab, SubmissionsTab, TestCasePanel, Confetti, ShortcutsModal, NotesTab } from './Panels';
import { useThemeStore } from '../../store/themeStore';
import {
  joinMatch,
  leaveMatch,
  submitCodeNotification,
  onOpponentSubmitted,
  onOpponentGaveUp,
  onMatchForfeited,
  onMatchCompleted,
  removeListener,
} from '../../utils/socket';

// Error Boundary
class EditorErrorBoundary extends Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) return (
      <div className="h-screen bg-[#1a1a2e] flex items-center justify-center">
        <div className="text-center p-8">
          <p className="text-[#ef4743] text-lg font-semibold mb-2">Something went wrong</p>
          <p className="text-[#eff1f680] text-sm mb-4">{this.state.error?.message}</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-[#2cbb5d] text-white rounded-lg text-sm">Reload Page</button>
        </div>
      </div>
    );
    return this.props.children;
  }
}

// ═══ Find cursor position inside function body ═══
function findBodyPosition(code) {
  const lines = code.split('\n');
  for (let i = 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed === '' || trimmed === 'pass') {
      const prev = lines[i - 1]?.trim() || '';
      if (prev.endsWith('{') || prev.endsWith(':')) {
        const indent = lines[i].match(/^(\s*)/)?.[1] || '    ';
        return { lineNumber: i + 1, column: indent.length + 1 };
      }
    }
  }
  return { lineNumber: 1, column: 1 };
}

function LeetCodeEditorInner() {
  const { problemId, matchId } = useParams();
  const isMatchMode = Boolean(matchId);
  const location = useLocation();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const cursorPlacedRef = useRef(false);
  const { isDark, toggleTheme } = useThemeStore();
  const { user, token } = useAuthStore();
  const { getMatch, submitCode: submitMatchCode, giveUp } = useMatchStore();

  const [match, setMatch] = useState(null);
  const [opponentSubmitted, setOpponentSubmitted] = useState(false);
  const [soloTimeLeft, setSoloTimeLeft] = useState(600);
  const [problem, setProblem] = useState(location.state?.problem || null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState(() => localStorage.getItem('lc_lang') || 'cpp');
  const [fontSize, setFontSize] = useState(() => parseInt(localStorage.getItem('lc_fs')) || 14);

  // Layout - restore from localStorage
  const [leftWidth, setLeftWidth] = useState(() => parseFloat(localStorage.getItem('lc_lw')) || 45);
  const [editorHeight, setEditorHeight] = useState(() => parseFloat(localStorage.getItem('lc_eh')) || 65);
  const [showConsole, setShowConsole] = useState(true);
  const [wordWrap, setWordWrap] = useState(() => localStorage.getItem('lc_ww') || 'on');
  const [isZen, setIsZen] = useState(false);
  const [leftTab, setLeftTab] = useState('description');
  const [bottomTab, setBottomTab] = useState('testcase');
  const [activeTestCase, setActiveTestCase] = useState(0);
  const [customCases, setCustomCases] = useState([]);

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [syntaxErrors, setSyntaxErrors] = useState([]);

  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [dislikeCount, setDislikeCount] = useState(0);

  const [submissions, setSubmissions] = useState([]);
  const [discussions, setDiscussions] = useState([]);
  const [editorial, setEditorial] = useState(null);
  const [editorialLoading, setEditorialLoading] = useState(false);
  const [hints, setHints] = useState([]);
  const [unlockedHints, setUnlockedHints] = useState([]);
  const [similarProblems, setSimilarProblems] = useState([]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef(null);
  const actionsRef = useRef({});
  const syntaxAbortRef = useRef(null);
  const loadedProblemIdRef = useRef(null);

  // Persist layout
  useEffect(() => { localStorage.setItem('lc_lw', leftWidth); }, [leftWidth]);
  useEffect(() => { localStorage.setItem('lc_eh', editorHeight); }, [editorHeight]);
  useEffect(() => { localStorage.setItem('lc_fs', fontSize); }, [fontSize]);
  useEffect(() => { localStorage.setItem('lc_lang', language); }, [language]);
  useEffect(() => { localStorage.setItem('lc_ww', wordWrap); }, [wordWrap]);

  // Fetch problem + editor bootstrap data (supports both /problem/:problemId and /match/:matchId)
  useEffect(() => {
    const targetId = matchId || problemId;
    if (!targetId) return;
    let cancelled = false;

    setLoading(true);
    setNotFound(false);
    setRunResult(null);
    setSubmitResult(null);
    setShowConfetti(false);
    setCustomCases([]);
    setActiveTestCase(0);
    setBottomTab('testcase');
    setUnlockedHints([]);
    setEditorial(null);
    setMatch(null);
    setOpponentSubmitted(false);
    loadedProblemIdRef.current = null;

    (async () => {
      try {
        if (isMatchMode) {
          const matchData = await getMatch(matchId);
          if (cancelled) return;
          const p = matchData?.problem;
          if (!p) throw new Error('Match problem not found');
          setMatch(matchData);
          setProblem(p);
          loadedProblemIdRef.current = p._id;
          const savedLocal = localStorage.getItem(`code_match_${matchId}_${language}`);
          setCode(savedLocal || p.functionSignature?.[language] || DEFAULT_CODE[language] || '');
          if (Array.isArray(p.hints)) setHints(p.hints);
          return;
        }

        const data = await api.fetchEditorData(problemId, token);
        if (cancelled) return;

        const p = data.problem;
        setProblem(p);
        loadedProblemIdRef.current = p._id;

        const targetLang = data.draft?.language || language;
        if (data.draft?.language && data.draft.language !== language) {
          setLanguage(data.draft.language);
        }
        const savedLocal = localStorage.getItem(`code_${p._id}_${targetLang}`);
        const initialCode = data.draft?.code || savedLocal || p.functionSignature?.[targetLang] || DEFAULT_CODE[targetLang] || '';
        setCode(initialCode);

        if (data.userPreferences) {
          setLiked(data.userPreferences.liked);
          setDisliked(data.userPreferences.disliked);
          setBookmarked(data.userPreferences.bookmarked);
          setLikeCount(data.userPreferences.likes || 0);
          setDislikeCount(data.userPreferences.dislikes || 0);
        }
        if (Array.isArray(data.hints)) setHints(data.hints);
        if (Array.isArray(data.similarProblems)) setSimilarProblems(data.similarProblems);

        // Non-blocking secondary fetches
        api.fetchSubmissions(p._id, token).then((subs) => { if (!cancelled) setSubmissions(subs); });
        api.fetchDiscussions(p._id, token).then((disc) => { if (!cancelled) setDiscussions(disc); });
      } catch (e) {
        if (cancelled) return;
        setNotFound(true);
        toast.error(isMatchMode ? 'Failed to load match' : 'Failed to load problem');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [problemId, matchId, isMatchMode, token]);

  // Language change (only after current problem has loaded)
  useEffect(() => {
    if (!problem || loadedProblemIdRef.current !== problem._id) return;
    const saved = isMatchMode
      ? localStorage.getItem(`code_match_${matchId}_${language}`)
      : (localStorage.getItem(`code_${problem._id}_${language}`) || localStorage.getItem(`code_${problemId}_${language}`));
    if (saved) { setCode(saved); return; }
    setCode(problem.functionSignature?.[language] || DEFAULT_CODE[language] || '');
  }, [language]);

  // Auto-save
  useEffect(() => {
    if (!code || !problem?._id) return;
    const t = setTimeout(() => {
      if (isMatchMode) {
        localStorage.setItem(`code_match_${matchId}_${language}`, code);
      } else {
        localStorage.setItem(`code_${problem._id}_${language}`, code);
        api.saveDraft(problem._id, code, language, token).catch(() => { });
      }
    }, 3000);
    return () => clearTimeout(t);
  }, [code, problem?._id, matchId, isMatchMode, language, token]);

  // Match Socket.io lifecycle (with full listener cleanup)
  useEffect(() => {
    if (!isMatchMode || !matchId) return;
    joinMatch(matchId);

    const handleOpponentSubmitted = (data) => {
      setOpponentSubmitted(true);
      toast.success(`${data.username || 'Opponent'} submitted!`);
    };
    const handleOpponentGaveUp = (data) => {
      if (data.userId !== user?._id) {
        toast.success(`${data.username || 'Opponent'} gave up! You won the battle!`, { duration: 5000 });
        setMatch(prev => prev ? { ...prev, status: 'completed', winner: user?._id } : prev);
        setTimeout(() => navigate(`/results/${matchId}`), 1500);
      }
    };
    const handleMatchForfeited = (data) => {
      const isWinner = data.winnerId === user?._id;
      toast.success(isWinner ? 'Opponent forfeited! You won!' : 'Match forfeited!', { duration: 5000 });
      setMatch(prev => prev ? { ...prev, status: 'completed' } : prev);
      setTimeout(() => navigate(`/results/${matchId}`), 1500);
    };
    const handleMatchCompleted = (data) => {
      setMatch(prev => prev ? { ...prev, status: 'completed' } : prev);
      const isWinner = data.winnerId === user?._id;
      if (isWinner) toast.success('Battle completed! You won!');
      else if (data.winnerId) toast.error('Battle completed!');
      setTimeout(() => navigate(`/results/${matchId}`), 1500);
    };

    onOpponentSubmitted(handleOpponentSubmitted);
    onOpponentGaveUp(handleOpponentGaveUp);
    onMatchForfeited(handleMatchForfeited);
    onMatchCompleted(handleMatchCompleted);

    return () => {
      removeListener('opponent-submitted', handleOpponentSubmitted);
      removeListener('opponent-gave-up', handleOpponentGaveUp);
      removeListener('match-forfeited', handleMatchForfeited);
      removeListener('match-completed', handleMatchCompleted);
      leaveMatch(matchId);
    };
  }, [isMatchMode, matchId, user?._id, navigate]);

  // Solo match countdown timer
  useEffect(() => {
    if (!isMatchMode || match?.matchType !== 'solo' || match?.status === 'completed') return;
    const t = setInterval(() => {
      setSoloTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          actionsRef.current.handleSubmit?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [isMatchMode, match?.matchType, match?.status]);

  // Debounced live syntax checking for compiled/interpreted backend languages
  useEffect(() => {
    if (!code || code.trim().length < 5 || language === 'javascript') {
      if (monacoRef.current && editorRef.current?.getModel()) {
        monacoRef.current.editor.setModelMarkers(editorRef.current.getModel(), 'syntax', []);
      }
      return;
    }

    const timer = setTimeout(async () => {
      syntaxAbortRef.current?.abort();
      const controller = new AbortController();
      syntaxAbortRef.current = controller;

      try {
        const res = await api.checkSyntax(code, language, token, controller.signal);
        if (!monacoRef.current || !editorRef.current) return;
        const model = editorRef.current.getModel();
        if (!model) return;

        if (res.valid || !res.errors?.length) {
          monacoRef.current.editor.setModelMarkers(model, 'syntax', []);
        } else {
          const markers = res.errors
            .filter((err) => err.line >= 1 && err.line <= model.getLineCount())
            .map((err) => ({
              startLineNumber: err.line,
              startColumn: err.column || 1,
              endLineNumber: err.line,
              endColumn: model.getLineMaxColumn(err.line),
              message: err.message || 'Syntax error',
              severity: err.severity === 'warning'
                ? monacoRef.current.MarkerSeverity.Warning
                : monacoRef.current.MarkerSeverity.Error,
            }));
          monacoRef.current.editor.setModelMarkers(model, 'syntax', markers);
        }
      } catch {
        // Ignore aborted or transient syntax checks
      }
    }, 900);

    return () => {
      clearTimeout(timer);
      syntaxAbortRef.current?.abort();
    };
  }, [code, language, token]);

  // Timer
  useEffect(() => {
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [problemId]);

  // Stable global keyboard shortcuts (never re-binds on every keystroke)
  useEffect(() => {
    const handler = (e) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT' && !document.activeElement?.classList?.contains('monaco-mouse-cursor-text')) {
        e.preventDefault(); setShowShortcuts(s => !s); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        e.shiftKey ? actionsRef.current.handleSubmit?.() : actionsRef.current.handleRun?.();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); toast.success('Draft saved'); }
      if ((e.ctrlKey || e.metaKey) && e.key === ']') { e.preventDefault(); setFontSize(f => Math.min(22, f + 1)); }
      if ((e.ctrlKey || e.metaKey) && e.key === '[') { e.preventDefault(); setFontSize(f => Math.max(11, f - 1)); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ═══ Monaco Editor Configuration ═══
  const handleEditorWillMount = (monaco) => {
    // Enable built-in JavaScript syntax checking (client-side, instant)
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,  // Skip "variable not defined" (helpers aren't registered)
      noSyntaxValidation: false,   // Keep syntax checking (missing brackets, etc.)
    });
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      allowNonTsExtensions: true,
      allowJs: true,
      checkJs: false,
    });
  };

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
  };

  // ═══ Cursor Placement — auto-focus inside function body ═══
  useEffect(() => {
    if (cursorPlacedRef.current || !editorRef.current || !code || loading) return;
    const pos = findBodyPosition(code);
    if (pos) {
      requestAnimationFrame(() => {
        if (editorRef.current) {
          editorRef.current.setPosition(pos);
          editorRef.current.focus();
        }
      });
    }
    cursorPlacedRef.current = true;
  }, [code, loading]);

  useEffect(() => { cursorPlacedRef.current = false; }, [problemId]);



  const updateEditorMarkers = (errors) => {
    if (!monacoRef.current || !editorRef.current) return;
    const model = editorRef.current.getModel();
    if (!model) return;

    if (!errors || errors.length === 0) {
      monacoRef.current.editor.setModelMarkers(model, 'compiler', []);
      return;
    }

    const markers = [];
    const errorText = Array.isArray(errors) ? errors.join('\n') : String(errors);
    const regex = /(?:line\s+|:)(\d+)(?::(\d+))?/gi;
    let match;
    while ((match = regex.exec(errorText)) !== null) {
      const line = parseInt(match[1], 10);
      const col = match[2] ? parseInt(match[2], 10) : 1;
      if (line > 0 && line <= model.getLineCount()) {
        markers.push({
          startLineNumber: line,
          startColumn: col,
          endLineNumber: line,
          endColumn: model.getLineMaxColumn(line),
          message: errorText.slice(0, 200),
          severity: monacoRef.current.MarkerSeverity.Error
        });
      }
    }
    monacoRef.current.editor.setModelMarkers(model, 'compiler', markers);
  };

  const handleFormatCode = () => {
    if (editorRef.current) {
      editorRef.current.getAction('editor.action.formatDocument')?.run();
      toast.success('Code formatted');
    }
  };

  // Run ALL visible test cases (batch)
  const handleRun = async () => {
    if (running || submitting || !problem?._id) return;
    if (!code.trim() || code.trim().length < 5) { toast.error('Code too short'); return; }
    setRunning(true); setBottomTab('result'); setShowConsole(true);
    try {
      const r = await api.runCodeBatch(code, language, problem._id, token, customCases);
      const computedStatus = r.status || (r.testCasesPassed === r.totalTestCases && !r.errors?.length ? 'Accepted' : 'Wrong Answer');
      setRunResult({ ...r, status: computedStatus });
      updateEditorMarkers(r.errors || (computedStatus.toLowerCase().includes('error') ? [r.compile_output || computedStatus] : []));
      if (computedStatus === 'Executed') {
        toast.success(`▶ Ran ${r.totalTestCases} custom case(s)`);
      } else if (computedStatus === 'Accepted' || (r.testCasesPassed === r.totalTestCases && !r.errors?.length)) {
        toast.success('✓ All cases passed!');
      } else {
        toast.error(`✗ ${r.testCasesPassed}/${r.totalTestCases} passed`);
      }
    } catch (e) { 
      toast.error(e.message); 
      setRunResult({ status: e.message, testCasesPassed: 0, totalTestCases: 0, outputs: [], errors: [e.message] }); 
      updateEditorMarkers([e.message]);
    }
    finally { setRunning(false); }
  };

  const handleSubmit = async () => {
    if (running || submitting || !problem?._id) return;
    if (!code.trim() || code.trim().length < 5) { toast.error('Code too short'); return; }
    setSubmitting(true); setBottomTab('result'); setShowConsole(true);
    try {
      if (isMatchMode) {
        const res = await submitMatchCode(matchId, code, language);
        const exec = res.executionResult || res;
        setSubmitResult(exec);
        updateEditorMarkers(exec.errors || (exec.status?.toLowerCase().includes('error') ? [exec.compile_output || exec.status] : []));
        if (match?.matchType !== 'solo' && user) {
          submitCodeNotification(matchId, user._id, user.username);
        }
        if (exec.status === 'Accepted') {
          toast.success('✓ All test cases passed!');
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 3000);
        } else {
          toast.error(`✗ ${exec.status || 'Failed'}: ${exec.testCasesPassed || 0}/${exec.totalTestCases || 0} passed`);
        }
        return;
      }

      const r = await api.submitCode(code, language, problem._id, token);
      setSubmitResult(r);
      updateEditorMarkers(r.errors || (r.status?.toLowerCase().includes('error') ? [r.compile_output || r.status] : []));
      if (r.status === 'Accepted') {
        if (!token) {
          toast.success('✓ All test cases passed! Sign in to track your progress & rank.');
        } else {
          toast.success('✓ All test cases passed!');
        }
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
      } else {
        toast.error(`✗ ${r.status}: ${r.testCasesPassed}/${r.totalTestCases} passed`);
      }
      if (token) {
        api.fetchSubmissions(problem._id, token).then(setSubmissions);
      }
    } catch (e) { 
      const msg = e.response?.data?.message || e.message || 'Submit failed';
      toast.error(msg); 
      updateEditorMarkers([msg]);
    }
    finally { setSubmitting(false); }
  };

  const handleGiveUp = async () => {
    if (!isMatchMode || !match || match.matchType === 'solo') return;
    if (!confirm('Give up? Your opponent will win!')) return;
    try {
      await giveUp(matchId);
      toast.success('You gave up');
      setTimeout(() => navigate(`/results/${matchId}`), 1500);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to give up');
    }
  };

  actionsRef.current = { handleRun, handleSubmit };

  const handleLike = async () => { try { const r = await api.toggleLike(problem._id, token); setLiked(r.liked); setLikeCount(r.likes); setDisliked(false); setDislikeCount(r.dislikes); } catch { } };
  const handleDislike = async () => { try { const r = await api.toggleDislike(problem._id, token); setDisliked(r.disliked); setDislikeCount(r.dislikes); setLiked(false); setLikeCount(r.likes); } catch { } };
  const handleBookmark = async () => { try { const r = await api.toggleBookmark(problem._id, token); setBookmarked(r.bookmarked); } catch { } };
  const handleReset = () => { if (confirm('Reset code to template?')) setCode(problem?.functionSignature?.[language] || DEFAULT_CODE[language]); };
  const handleLoadEditorial = async () => { setEditorialLoading(true); try { const r = await api.fetchEditorial(problem._id, token); setEditorial(r.solution); } catch { toast.error('Failed'); } finally { setEditorialLoading(false); } };
  const goPrev = async () => { const p = await api.fetchPrevProblem(problemId, token); if (p) navigate(`/problem/${p._id}`); else toast.error('No previous problem'); };
  const goNext = async () => { const p = await api.fetchNextProblem(problemId, token); if (p) navigate(`/problem/${p._id}`); else toast.error('No next problem'); };
  const onViewCode = (sub) => { if (sub.code) { setCode(sub.code); setLanguage(sub.language || language); toast.success('Code loaded from submission'); } else { api.fetchSubmissionById(sub._id, token).then(s => { if (s?.code) { setCode(s.code); setLanguage(s.language || language); toast.success('Code loaded'); } else toast.error('Code not available'); }); } };
  const onAddCase = () => {
    const nextIdx = (problem?.testCases?.filter(t => !t.isHidden)?.length || 0) + customCases.length;
    setCustomCases(c => [...c, { input: '', expectedOutput: '' }]);
    setActiveTestCase(nextIdx);
    setBottomTab('testcase');
    setShowConsole(true);
  };
  const onCloneCase = (tc) => {
    const nextIdx = (problem?.testCases?.filter(t => !t.isHidden)?.length || 0) + customCases.length;
    setCustomCases(c => [...c, { input: tc.input || '', expectedOutput: tc.expectedOutput || '' }]);
    setActiveTestCase(nextIdx);
    setBottomTab('testcase');
    setShowConsole(true);
  };
  const onRemoveCase = (i) => { setCustomCases(c => c.filter((_, j) => j !== i)); setActiveTestCase(0); };

  // 60fps RAF-throttled Resizers
  const startHResize = (e) => {
    const startX = e.clientX, startW = leftWidth;
    let rafId = null;
    setIsDragging(true);
    const onMove = (ev) => {
      if (rafId) return;
      const clientX = ev.clientX;
      rafId = requestAnimationFrame(() => {
        setLeftWidth(Math.max(25, Math.min(70, startW + ((clientX - startX) / window.innerWidth) * 100)));
        rafId = null;
      });
    };
    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setIsDragging(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cssText = '';
    };
    document.body.style.cssText = 'cursor:col-resize;user-select:none';
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
  };
  const startVResize = (e) => {
    const startY = e.clientY, startH = editorHeight, container = e.target.parentElement;
    let rafId = null;
    setIsDragging(true);
    const onMove = (ev) => {
      if (rafId) return;
      const clientY = ev.clientY;
      rafId = requestAnimationFrame(() => {
        setEditorHeight(Math.max(20, Math.min(85, startH + ((clientY - startY) / container.clientHeight) * 100)));
        rafId = null;
      });
    };
    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      setIsDragging(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cssText = '';
    };
    document.body.style.cssText = 'cursor:row-resize;user-select:none';
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
  };

  const handleCopyCode = () => {
    if (code) {
      navigator.clipboard.writeText(code);
      toast.success('✓ Code copied to clipboard');
    }
  };

  const fmtTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
  const TABS = [
    { id: 'description', label: 'Description' },
    { id: 'editorial', label: 'Editorial' },
    { id: 'solutions', label: 'Solutions', count: discussions.length },
    { id: 'submissions', label: 'Submissions', count: submissions.length },
    { id: 'notes', label: 'Notes' },
  ];

  if (notFound && !loading) return <div className="h-screen bg-slate-100 dark:bg-[#1a1a2e] flex items-center justify-center text-center"><div><p className="text-[#ef4743] mb-3">Problem not found</p><button onClick={() => navigate('/problems')} className="px-4 py-2 bg-[#2cbb5d] text-white rounded-lg text-sm">Go Back</button></div></div>;

  const visibleTestCases = (problem?.testCases || problem?.visibleTestCases || []).filter(tc => !tc.isHidden);
  const matchType = match?.matchType || 'solo';
  const isVsMatch = isMatchMode && (matchType === 'matchmaking' || matchType === 'friend');
  const opponent = isVsMatch && match?.players ? match.players.find(p => (p._id || p) !== user?._id) : null;

  return (
    <div className="h-screen flex flex-col bg-slate-100 dark:bg-[#1a1a2e] text-slate-800 dark:text-[#eff1f6] overflow-hidden select-none" style={{ fontFamily: "-apple-system,BlinkMacSystemFont,'Inter',sans-serif" }}>
      <Confetti show={showConfetti} />
      <ShortcutsModal show={showShortcuts} onClose={() => setShowShortcuts(false)} />

      {/* NAVBAR */}
      <nav className="h-[46px] flex-shrink-0 bg-slate-200 dark:bg-[#282828] border-b border-slate-300 dark:border-[#3c3c3c] flex items-center px-3 gap-2 z-20 text-slate-850 dark:text-[#eff1f6]">
        <button onClick={() => navigate(isMatchMode ? '/' : '/problems')} className="text-[#ffa116] font-bold text-base mr-2 hover:opacity-80 transition">CB</button>
        {!isMatchMode && (
          <>
            <button onClick={() => navigate('/problems')} className="p-1.5 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition" title="Problem List">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="flex items-center gap-0.5">
              <button onClick={goPrev} className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg></button>
              <button onClick={goNext} className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg></button>
            </div>
          </>
        )}
        {isMatchMode && (
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${isVsMatch ? 'bg-[#ef474320] text-[#ef4743]' : 'bg-[#ffc01e20] text-[#ffc01e]'}`}>
            {matchType === 'matchmaking' ? '⚔ RANKED' : matchType === 'friend' ? '👥 FRIEND' : '🎯 SOLO'}
          </span>
        )}
        <span className="text-sm font-medium truncate max-w-[300px] text-slate-800 dark:text-white">{problem?.title || 'Loading...'}</span>
        {isVsMatch && opponent && (
          <div className="hidden sm:flex items-center gap-1.5 ml-2 px-2 py-1 rounded bg-slate-300/60 dark:bg-[#ffffff08] text-xs">
            <span className="text-slate-500 dark:text-[#eff1f680]">vs</span>
            <span className="text-slate-800 dark:text-[#eff1f6] font-medium">{opponent.username || 'Opponent'}</span>
            {opponentSubmitted && <span className="text-[#2cbb5d] font-bold">✓ Submitted</span>}
          </div>
        )}
        <div className="flex-1" />
        <button onClick={toggleTheme} className="p-1.5 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition" title="Toggle Theme">
          {isDark ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="5"/>
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          )}
        </button>
        <button onClick={() => setShowShortcuts(true)} className="p-1.5 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-xs" title="Shortcuts">⌨</button>
        <div className={`flex items-center gap-1.5 text-xs mr-2 ${isMatchMode && matchType === 'solo' && soloTimeLeft < 60 ? 'text-[#ef4743] font-mono' : 'text-slate-600 dark:text-[#eff1f680]'}`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
          {fmtTime(isMatchMode && matchType === 'solo' ? soloTimeLeft : elapsed)}
        </div>
        {isVsMatch && match?.status !== 'completed' && (
          <button onClick={handleGiveUp} className="h-[30px] px-3 rounded-lg text-xs font-medium border border-[#ef474340] text-[#ef4743] hover:bg-[#ef474315] transition mr-1">
            Give Up
          </button>
        )}
        <button onClick={handleRun} disabled={running || submitting || match?.status === 'completed'} className="h-[30px] px-3.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#404040] text-slate-800 dark:text-[#eff1f6] hover:bg-slate-300 dark:hover:bg-[#ffffff12] disabled:opacity-40 transition flex items-center gap-1.5">
          {running ? <div className="w-3 h-3 border border-slate-500 dark:border-[#eff1f680] border-t-white rounded-full animate-spin" /> : <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}Run
        </button>
        <button onClick={handleSubmit} disabled={running || submitting || match?.status === 'completed'} className="h-[30px] px-3.5 rounded-lg text-xs font-medium bg-[#2cbb5d] text-white hover:bg-[#26a651] disabled:opacity-40 transition flex items-center gap-1.5">
          {submitting ? <div className="w-3 h-3 border border-white/50 border-t-white rounded-full animate-spin" /> : <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6" /></svg>}Submit
        </button>

        {!token && (
          <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-slate-300 dark:border-[#3c3c3c]">
            <button
              onClick={() => navigate('/login')}
              className="h-[30px] px-3 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-[#ffffff12] transition"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/register')}
              className="h-[30px] px-3 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white transition shadow-sm"
            >
              Register
            </button>
          </div>
        )}
      </nav>

      {/* MAIN */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* LEFT */}
        {!isZen && (
          <>
            <div className="lc-left-pane flex flex-col overflow-hidden bg-white dark:bg-[#282828] border-b md:border-b-0 md:border-r border-slate-300 dark:border-none min-w-0 h-[42%] md:h-auto" style={{ '--left-w': `${leftWidth}%` }}>
              <div className="flex border-b border-slate-300 dark:border-[#3c3c3c] bg-slate-200 dark:bg-slate-900 overflow-x-auto flex-shrink-0">
                {TABS.map(t => (
                  <button key={t.id} onClick={() => setLeftTab(t.id)} className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition flex items-center gap-1.5 ${leftTab === t.id ? 'border-slate-800 dark:border-white text-slate-800 dark:text-white' : 'border-transparent text-slate-500 dark:text-[#eff1f680] hover:text-slate-800 dark:hover:text-[#eff1f6a0]'}`}>
                    {t.label}
                    {t.count > 0 && <span className="px-1.5 py-0.5 rounded-full bg-[#ffffff15] text-[10px]">{t.count}</span>}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto lc-scroll">
                {leftTab === 'description' && (problem ? <DescriptionTab problem={problem} liked={liked} disliked={disliked} likeCount={likeCount} dislikeCount={dislikeCount} bookmarked={bookmarked} onLike={handleLike} onDislike={handleDislike} onBookmark={handleBookmark} hints={hints} unlockedHints={unlockedHints} onUnlockHint={i => setUnlockedHints(p => [...new Set([...p, i])])} similarProblems={similarProblems} onNavigate={id => navigate(`/problem/${id}`)} loading={loading} /> : <Skeleton lines={12} />)}
                {leftTab === 'editorial' && <EditorialTab editorial={editorial} loading={editorialLoading} onLoad={handleLoadEditorial} />}
                {leftTab === 'solutions' && <SolutionsTab discussions={discussions} discussionCount={discussions.length} />}
                {leftTab === 'submissions' && <SubmissionsTab submissions={submissions} onViewCode={onViewCode} />}
                {leftTab === 'notes' && <NotesTab problemId={problemId} />}
              </div>
            </div>

            {/* H-RESIZE */}
            <div className="hidden md:block w-[5px] flex-shrink-0 cursor-col-resize bg-[#1a1a2e] hover:bg-[#ffa11640] active:bg-[#ffa11660] transition-colors" onMouseDown={startHResize} />
          </>
        )}

        {/* RIGHT */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#1e1e1e] min-w-0">
          {/* Editor Header */}
          <div className="h-[38px] flex-shrink-0 flex items-center justify-between px-3 bg-slate-200 dark:bg-[#282828] border-b border-slate-300 dark:border-[#3c3c3c]">
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#2cbb5d]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M16 18l6-6-6-6M8 6l-6 6 6 6" /></svg>
              <span className="text-xs font-medium text-slate-800 dark:text-[#eff1f6]">Code</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <select value={language} onChange={e => setLanguage(e.target.value)} className="bg-white dark:bg-[#3c3c3c] text-slate-800 dark:text-[#eff1f6] border border-slate-300 dark:border-none text-xs rounded px-2 py-1 outline-none cursor-pointer">
                {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button onClick={handleCopyCode} className="px-2 py-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-[11px] font-bold" title="Copy Code">
                Copy
              </button>
              <button onClick={handleFormatCode} className="px-2 py-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-[11px] font-bold" title="Format Code (Shift+Alt+F)">
                Format
              </button>
              <button onClick={() => setWordWrap(w => w === 'on' ? 'off' : 'on')} className="px-2 py-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-[11px] font-bold" title="Toggle Word Wrap">
                {wordWrap === 'on' ? 'Wrap' : 'No-Wrap'}
              </button>
              <button onClick={() => setIsZen(z => !z)} className={`px-2 py-1 rounded transition text-[11px] font-bold ${isZen ? 'bg-orange-500 text-white shadow-xs' : 'hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680]'}`} title="Toggle Zen Mode">
                {isZen ? 'Exit Zen' : 'Zen'}
              </button>
              <button onClick={handleReset} className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition" title="Reset to Template">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M1 4v6h6M23 20v-6h-6" /><path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15" /></svg>
              </button>
              <button onClick={() => setFontSize(f => Math.min(22, f + 1))} className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-[10px] font-bold">A+</button>
              <button onClick={() => setFontSize(f => Math.max(11, f - 1))} className="p-1 rounded hover:bg-slate-300 dark:hover:bg-[#ffffff12] text-slate-600 dark:text-[#eff1f680] transition text-[10px] font-bold">A-</button>
            </div>
          </div>

          {/* Editor + TestCase */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div style={{ height: showConsole ? `${editorHeight}%` : '100%' }} className={`overflow-hidden ${isDragging ? 'pointer-events-none' : ''}`}>
              <Editor beforeMount={handleEditorWillMount} onMount={handleEditorDidMount} height="100%" language={language === 'cpp' ? 'cpp' : language} value={code} onChange={v => setCode(v || '')} theme={isDark ? 'vs-dark' : 'vs'}
                options={{ minimap: { enabled: false }, fontSize, fontFamily: "'Fira Code','Consolas',monospace", fontLigatures: true, lineNumbers: 'on', scrollBeyondLastLine: false, automaticLayout: true, padding: { top: 12, bottom: 12 }, tabSize: language === 'python' ? 4 : 2, bracketPairColorization: { enabled: true }, smoothScrolling: true, cursorBlinking: 'smooth', renderLineHighlight: 'line', wordWrap: wordWrap }}
              />
            </div>
            {showConsole && (
              <>
                <div className="h-[5px] flex-shrink-0 cursor-row-resize bg-slate-300 dark:bg-[#1a1a2e] hover:bg-[#ffa11640] active:bg-[#ffa11660] transition-colors" onMouseDown={startVResize} />
                <div style={{ height: `${100 - editorHeight}%` }} className="overflow-hidden">
                  <TestCasePanel testCases={visibleTestCases} activeCase={activeTestCase} setActiveCase={setActiveTestCase} runResult={runResult} submitResult={submitResult} activeTab={bottomTab} setActiveTab={setBottomTab} customCases={customCases} setCustomCases={setCustomCases} onAddCase={onAddCase} onRemoveCase={onRemoveCase} onCloneCase={onCloneCase} metaParams={problem?.metaData?.params} />
                </div>
              </>
            )}
          </div>

          {/* Bottom Bar */}
          <div className="h-[36px] flex-shrink-0 flex items-center justify-between px-3 bg-slate-200 dark:bg-[#282828] border-t border-slate-300 dark:border-[#3c3c3c]">
            <button onClick={() => setShowConsole(c => !c)} className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#eff1f680] hover:text-slate-800 dark:hover:text-[#eff1f6] transition">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 17l6-5-6-5M12 19h8" /></svg>Console
            </button>
            <div className="text-[10px] text-slate-500 dark:text-[#eff1f650]">Ctrl+Enter: Run • Ctrl+Shift+Enter: Submit • ?: Shortcuts</div>
          </div>
        </div>
      </div>

      <style>{`
        .lc-scroll::-webkit-scrollbar{width:6px}.lc-scroll::-webkit-scrollbar-track{background:transparent}.lc-scroll::-webkit-scrollbar-thumb{background:#ffffff20;border-radius:3px}.lc-scroll::-webkit-scrollbar-thumb:hover{background:#ffffff30}
        @media(min-width:768px){.lc-left-pane{width:var(--left-w)}}
        @media(max-width:767px){.lc-left-pane{width:100%!important}}
      `}</style>
    </div>
  );
}

export default function LeetCodeEditor() {
  return <EditorErrorBoundary><LeetCodeEditorInner /></EditorErrorBoundary>;
}
