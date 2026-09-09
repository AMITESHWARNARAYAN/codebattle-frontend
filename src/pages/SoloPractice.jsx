import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMatchStore } from '../store/matchStore';
import { toast } from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function SoloPractice() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { startSoloMatch } = useMatchStore();
  const [loading, setLoading] = useState(true);
  const problemId = searchParams.get('problemId');
  const isDailyChallenge = searchParams.get('dailyChallenge') === 'true';
  const hasInitiatedRef = useRef(false);

  useEffect(() => {
    if (hasInitiatedRef.current) return;
    hasInitiatedRef.current = true;

    const initiateSoloMatch = async () => {
      if (isDailyChallenge) {
        sessionStorage.setItem('isDailyChallenge', 'true');
      }

      // 1. If a specific problemId was provided in query, go straight to the editor
      if (problemId) {
        navigate(`/problem/${problemId}`, { replace: true });
        return;
      }

      // 2. Try creating solo match via match store (logged in user)
      const token = localStorage.getItem('token');
      if (token) {
        try {
          setLoading(true);
          const match = await startSoloMatch(null);
          const pid = match?.problem?._id || match?.problem || match?.problemId;
          if (pid) {
            navigate(`/problem/${pid}`, { replace: true });
            return;
          }
        } catch (error) {
          console.warn('Solo match API error, falling back to random problem:', error);
        }
      }

      // 3. Fallback: fetch a random problem directly (works for both guests & logged in)
      try {
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(`${API_URL}/problems/random`, { headers });
        if (res.ok) {
          const randProb = await res.json();
          if (randProb?._id) {
            navigate(`/problem/${randProb._id}`, { replace: true });
            return;
          }
        }
      } catch (e) {
        console.error('Random problem fallback error:', e);
      }

      // 4. If all else fails, go to problems list
      navigate('/problems', { replace: true });
    };

    initiateSoloMatch();
  }, [problemId, isDailyChallenge, startSoloMatch, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-white transition-colors">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500/20 border-t-orange-500 mx-auto mb-6"></div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Starting Practice Session</h2>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Preparing your coding challenge...</p>
      </div>
    </div>
  );
}
