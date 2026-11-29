import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Trophy,
  TrendingUp,
  Camera,
  Upload,
  Plus,
  Calendar,
  MapPin,
  Flag,
  Trash2,
  Edit3,
  Check,
  X,
  Download,
  FileJson,
  Loader2,
  AlertCircle,
  Award,
  BarChart3,
  ChevronRight,
  Sparkles,
  User,
  CheckCircle2,
  RefreshCw,
  Info
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend
} from 'recharts';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';

// ============================================================================
// Firebase Configuration & Initialization
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : null;
const app = firebaseConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'motozono-golf-tracker';

// ============================================================================
// Initial Seed Data (Extracted from User's Uploaded Image)
// ============================================================================
const INITIAL_ROUND = {
  id: 'round-2026-11-26-wakagi',
  courseName: '若木ゴルフ倶楽部',
  playDate: '2026-11-26',
  playerName: '本園亮一',
  par: [4, 4, 3, 4, 5, 4, 4, 3, 5, 5, 4, 4, 4, 4, 3, 4, 3, 5],
  hdcp: [7, 2, 14, 15, 5, 10, 16, 18, 9, 12, 3, 6, 8, 11, 13, 1, 17, 4],
  scores: [7, 6, 6, 5, 5, 7, 4, 4, 6, 11, 7, 7, 4, 7, 4, 5, 2, 9],
  putts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  memo: 'iGolfShaperスコアシートより取込（17H Par3でナイスバーディ！）',
  createdAt: 1795564800000
};

const DEFAULT_PAR = [4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5];

// ============================================================================
// Helper Functions
// ============================================================================
const sumArray = (arr, start = 0, end = 18) =>
  arr.slice(start, end).reduce((acc, v) => acc + (Number(v) || 0), 0);

const getScoreDiffBadge = (score, par) => {
  const diff = score - par;
  if (score === 0) return { label: '-', className: 'bg-slate-100 text-slate-400', shape: 'rounded' };
  if (diff <= -2) {
    return {
      label: `${score}`,
      sub: 'イーグル以上',
      className: 'bg-amber-500 text-white font-bold ring-2 ring-amber-300',
      shape: 'rounded-full'
    };
  }
  if (diff === -1) {
    return {
      label: `${score}`,
      sub: 'バーディ',
      className: 'bg-rose-600 text-white font-bold ring-2 ring-rose-300',
      shape: 'rounded-full'
    };
  }
  if (diff === 0) {
    return {
      label: `${score}`,
      sub: 'パー',
      className: 'bg-emerald-600 text-white font-bold',
      shape: 'rounded-md'
    };
  }
  if (diff === 1) {
    return {
      label: `${score}`,
      sub: 'ボギー',
      className: 'bg-sky-100 text-sky-900 font-semibold border border-sky-300',
      shape: 'rounded-md'
    };
  }
  if (diff === 2) {
    return {
      label: `${score}`,
      sub: 'ダボ',
      className: 'bg-indigo-100 text-indigo-900 font-semibold border border-indigo-300',
      shape: 'rounded-md'
    };
  }
  return {
    label: `${score}`,
    sub: `+${diff}`,
    className: 'bg-slate-700 text-white font-semibold',
    shape: 'rounded-md'
  };
};

// ============================================================================
// Gemini Multimodal Extraction Function
// ============================================================================
async function extractScoreFromImage(base64Data, mimeType) {
  const apiKey = '';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

  const prompt = `あなたはゴルフスコアカード（特にiGolfShaperなどのデジタルスコアシートや紙のスコアカード）の高度なOCR解析AIです。
添付されたゴルフスコア表の画像から、プレイヤー「本園亮一」（または「本園」）のスコア情報のみを正確に抽出してください。
他の同伴プレイヤー（例：松尾和弘、脇田登志裕、尾籠辰一など）のスコアと絶対に混同しないよう、「本園亮一」の行を厳密に特定してください。

以下の情報をJSON形式で抽出してください：
1. courseName: ゴルフ場名（例：「若木ゴルフ倶楽部」など。GOLF SCORE SHEETなどの余分な文字は除く）
2. playDate: プレー日（YYYY-MM-DD形式に変換。例：2026年11月26日 -> "2026-11-26"。不明な場合は本日の日付）
3. par: 1番〜18番ホールまでの各ホールのPAR数値（必ず18要素の整数配列）
4. hdcp: 1番〜18番ホールまでのHDCP数値（画像に記載があれば18要素の整数配列、なければ全て0の18要素配列）
5. scores: 「本園亮一」の1番〜18番ホールまでの各ホールのSCORE（打数）数値（必ず18要素の整数配列。OUT TOTALやIN TOTALの合計列を誤って含めないこと）
6. putts: 「本園亮一」の1番〜18番ホールまでの各ホールのPUTT（パット数）数値（必ず18要素の整数配列。未入力や0の場合は0）
7. confidenceNote: 読み取りの補足メモ（例：「OUT 50 / IN 56 / TOTAL 106 と一致確認済み」など）`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: base64Data
            }
          }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          courseName: { type: 'STRING' },
          playDate: { type: 'STRING' },
          par: {
            type: 'ARRAY',
            items: { type: 'INTEGER' }
          },
          hdcp: {
            type: 'ARRAY',
            items: { type: 'INTEGER' }
          },
          scores: {
            type: 'ARRAY',
            items: { type: 'INTEGER' }
          },
          putts: {
            type: 'ARRAY',
            items: { type: 'INTEGER' }
          },
          confidenceNote: { type: 'STRING' }
        },
        required: ['courseName', 'playDate', 'par', 'scores', 'putts']
      }
    }
  };

  let delay = 1000;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }
      const result = await response.json();
      const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('解析結果が空でした');
      const parsed = JSON.parse(rawText);

      // Ensure 18 holes length normalization
      const normalize18 = (arr, fallbackVal) => {
        const res = Array.isArray(arr) ? arr.slice(0, 18).map((n) => Number(n) || fallbackVal) : [];
        while (res.length < 18) res.push(fallbackVal);
        return res;
      };

      return {
        courseName: parsed.courseName || '不明なゴルフ場',
        playDate: parsed.playDate || new Date().toISOString().slice(0, 10),
        par: normalize18(parsed.par, 4),
        hdcp: normalize18(parsed.hdcp, 0),
        scores: normalize18(parsed.scores, 5),
        putts: normalize18(parsed.putts, 0),
        confidenceNote: parsed.confidenceNote || 'AI画像解析により抽出'
      };
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, delay));
      delay *= 2;
    }
  }
}

// ============================================================================
// Main Application Component
// ============================================================================
export default function App() {
  const [user, setUser] = useState(null);
  const [rounds, setRounds] = useState([INITIAL_ROUND]);
  const [loadingData, setLoadingData] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'history' | 'upload'
  const [selectedRoundId, setSelectedRoundId] = useState(INITIAL_ROUND.id);

  // Toast Notification State
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // Upload & AI OCR State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [ocrError, setOcrError] = useState(null);
  const [draftRound, setDraftRound] = useState(null); // Used for verification / editing / manual entry
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  // Delete confirmation modal state
  const [deleteTargetId, setDeleteTargetId] = useState(null);

  const fileInputRef = useRef(null);
  const importJsonRef = useRef(null);

  // --------------------------------------------------------------------------
  // 1. Firebase Auth Setup
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!auth) {
      setLoadingData(false);
      return;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        console.error('Auth error:', e);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // --------------------------------------------------------------------------
  // 2. Firestore Real-time Sync (with Seed Data fallback)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!db || !user) {
      setLoadingData(false);
      return;
    }

    const roundsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'golf_rounds');
    const unsubscribe = onSnapshot(
      roundsRef,
      async (snapshot) => {
        if (snapshot.empty) {
          // Seed initial round from the user's provided image on first boot
          try {
            const seedDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'golf_rounds', INITIAL_ROUND.id);
            await setDoc(seedDocRef, INITIAL_ROUND);
          } catch (e) {
            console.error('Seed write error:', e);
            setRounds([INITIAL_ROUND]);
          }
          setLoadingData(false);
          return;
        }

        const fetched = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data()
        }));

        // Sort descending by playDate
        fetched.sort((a, b) => (b.playDate || '').localeCompare(a.playDate || ''));
        setRounds(fetched);
        if (fetched.length > 0 && !fetched.some((r) => r.id === selectedRoundId)) {
          setSelectedRoundId(fetched[0].id);
        }
        setLoadingData(false);
      },
      (error) => {
        console.error('Firestore listener error:', error);
        setLoadingData(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // --------------------------------------------------------------------------
  // 3. Save / Update / Delete Round Operations
  // --------------------------------------------------------------------------
  const saveRoundToStore = async (roundData) => {
    const id = roundData.id || `round-${Date.now()}`;
    const cleanRound = {
      ...roundData,
      id,
      playerName: '本園亮一',
      updatedAt: Date.now(),
      createdAt: roundData.createdAt || Date.now()
    };

    if (db && user) {
      try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'golf_rounds', id);
        await setDoc(docRef, cleanRound);
      } catch (err) {
        console.error('Save error:', err);
        showToast('クラウド保存中にエラーが発生しました', 'error');
        return;
      }
    } else {
      setRounds((prev) => {
        const exists = prev.some((r) => r.id === id);
        const updated = exists ? prev.map((r) => (r.id === id ? cleanRound : r)) : [cleanRound, ...prev];
        return updated.sort((a, b) => (b.playDate || '').localeCompare(a.playDate || ''));
      });
    }

    setSelectedRoundId(id);
    setDraftRound(null);
    setPreviewImage(null);
    setIsEditingExisting(false);
    setActiveTab('history');
    showToast(isEditingExisting ? 'スコアを更新しました' : '本園亮一様のスコアを登録しました！');
  };

  const confirmDeleteRound = async () => {
    if (!deleteTargetId) return;
    const targetId = deleteTargetId;
    setDeleteTargetId(null);

    if (db && user) {
      try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'golf_rounds', targetId);
        await deleteDoc(docRef);
        showToast('ラウンドデータを削除しました');
      } catch (err) {
        console.error('Delete error:', err);
        showToast('削除に失敗しました', 'error');
      }
    } else {
      setRounds((prev) => {
        const filtered = prev.filter((r) => r.id !== targetId);
        if (filtered.length > 0) setSelectedRoundId(filtered[0].id);
        return filtered;
      });
      showToast('ラウンドデータを削除しました');
    }
  };

  // --------------------------------------------------------------------------
  // 4. Image Upload & Gemini AI Extraction Handler
  // --------------------------------------------------------------------------
  const handleImageFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrError('画像ファイル（JPG, PNGなど）を選択してください。');
      return;
    }

    setOcrError(null);
    setIsAnalyzing(true);
    setDraftRound(null);
    setIsEditingExisting(false);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target.result;
      setPreviewImage(dataUrl);
      const base64String = dataUrl.split(',')[1];

      try {
        const extracted = await extractScoreFromImage(base64String, file.type);
        setDraftRound({
          id: `round-${Date.now()}`,
          courseName: extracted.courseName,
          playDate: extracted.playDate,
          playerName: '本園亮一',
          par: extracted.par,
          hdcp: extracted.hdcp,
          scores: extracted.scores,
          putts: extracted.putts,
          memo: extracted.confidenceNote
        });
        showToast('画像から「本園亮一」様のスコアを自動抽出しました！内容を確認してください。');
      } catch (err) {
        console.error('AI OCR Error:', err);
        setOcrError('画像の読み取りに失敗しました。別の明るい画像をお試しいただくか、下のフォームから手動で入力できます。');
        setDraftRound({
          id: `round-${Date.now()}`,
          courseName: '',
          playDate: new Date().toISOString().slice(0, 10),
          playerName: '本園亮一',
          par: [...DEFAULT_PAR],
          hdcp: Array(18).fill(0),
          scores: [...DEFAULT_PAR],
          putts: Array(18).fill(0),
          memo: ''
        });
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const openManualEntry = () => {
    setPreviewImage(null);
    setOcrError(null);
    setIsEditingExisting(false);
    setDraftRound({
      id: `round-${Date.now()}`,
      courseName: '',
      playDate: new Date().toISOString().slice(0, 10),
      playerName: '本園亮一',
      par: [...DEFAULT_PAR],
      hdcp: Array(18).fill(0),
      scores: [...DEFAULT_PAR],
      putts: Array(18).fill(2),
      memo: ''
    });
    setActiveTab('upload');
  };

  const openEditRound = (round) => {
    setPreviewImage(null);
    setOcrError(null);
    setIsEditingExisting(true);
    setDraftRound({
      ...round,
      par: [...round.par],
      hdcp: round.hdcp ? [...round.hdcp] : Array(18).fill(0),
      scores: [...round.scores],
      putts: round.putts ? [...round.putts] : Array(18).fill(0)
    });
    setActiveTab('upload');
  };

  // --------------------------------------------------------------------------
  // 5. JSON Backup Export & Import
  // --------------------------------------------------------------------------
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(rounds, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motozono_golf_scores_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('バックアップJSONを保存しました');
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!Array.isArray(imported)) throw new Error('Invalid format');
        for (const item of imported) {
          if (item.scores && item.scores.length === 18) {
            await saveRoundToStore(item);
          }
        }
        showToast(`${imported.length}件のラウンドデータを復元しました`);
      } catch (err) {
        showToast('JSONファイルの形式が正しくありません', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // --------------------------------------------------------------------------
  // 6. Comprehensive Golf Analytics Calculation
  // --------------------------------------------------------------------------
  const analytics = useMemo(() => {
    if (!rounds || rounds.length === 0) {
      return {
        totalRounds: 0,
        bestScore: '-',
        bestCourse: '',
        avgScore: '-',
        avgOut: '-',
        avgIn: '-',
        avgPutt: '-',
        birdies: 0,
        pars: 0,
        bogeys: 0,
        doubleBogeys: 0,
        triplePlus: 0,
        parTypeStats: {
          3: { sum: 0, count: 0 },
          4: { sum: 0, count: 0 },
          5: { sum: 0, count: 0 }
        },
        trendData: [],
        distributionData: []
      };
    }

    let bestScore = Infinity;
    let bestCourse = '';
    let totalStrokesSum = 0;
    let totalOutSum = 0;
    let totalInSum = 0;
    let validPuttRounds = 0;
    let totalPuttsSum = 0;

    let birdies = 0;
    let pars = 0;
    let bogeys = 0;
    let doubleBogeys = 0;
    let triplePlus = 0;

    const parTypeStats = {
      3: { sum: 0, count: 0 },
      4: { sum: 0, count: 0 },
      5: { sum: 0, count: 0 }
    };

    // Sort chronologically ascending for trend chart
    const sortedAsc = [...rounds].sort((a, b) => (a.playDate || '').localeCompare(b.playDate || ''));

    const trendData = sortedAsc.map((r) => {
      const out = sumArray(r.scores, 0, 9);
      const inn = sumArray(r.scores, 9, 18);
      const total = out + inn;
      const puttTotal = sumArray(r.putts || [], 0, 18);

      totalStrokesSum += total;
      totalOutSum += out;
      totalInSum += inn;

      if (total < bestScore) {
        bestScore = total;
        bestCourse = `${r.courseName} (${r.playDate})`;
      }

      if (puttTotal > 0) {
        validPuttRounds += 1;
        totalPuttsSum += puttTotal;
      }

      r.scores.forEach((sc, idx) => {
        const p = r.par[idx] || 4;
        const diff = sc - p;
        if (diff <= -1) birdies++;
        else if (diff === 0) pars++;
        else if (diff === 1) bogeys++;
        else if (diff === 2) doubleBogeys++;
        else triplePlus++;

        if (parTypeStats[p]) {
          parTypeStats[p].sum += sc;
          parTypeStats[p].count += 1;
        }
      });

      return {
        date: r.playDate.slice(5), // MM-DD
        fullDate: r.playDate,
        course: r.courseName,
        TOTAL: total,
        OUT: out,
        IN: inn
      };
    });

    const distributionData = [
      { name: 'バーディ以下', count: birdies, color: '#e11d48' },
      { name: 'パー', count: pars, color: '#059669' },
      { name: 'ボギー', count: bogeys, color: '#0284c7' },
      { name: 'ダブルボギー', count: doubleBogeys, color: '#4f46e5' },
      { name: 'トリプル以上', count: triplePlus, color: '#334155' }
    ];

    return {
      totalRounds: rounds.length,
      bestScore: bestScore === Infinity ? '-' : bestScore,
      bestCourse,
      avgScore: (totalStrokesSum / rounds.length).toFixed(1),
      avgOut: (totalOutSum / rounds.length).toFixed(1),
      avgIn: (totalInSum / rounds.length).toFixed(1),
      avgPutt: validPuttRounds > 0 ? (totalPuttsSum / validPuttRounds).toFixed(1) : '未計測',
      birdies,
      pars,
      bogeys,
      doubleBogeys,
      triplePlus,
      parTypeStats,
      trendData,
      distributionData
    };
  }, [rounds]);

  const selectedRound = useMemo(
    () => rounds.find((r) => r.id === selectedRoundId) || rounds[0] || null,
    [rounds, selectedRoundId]
  );

  // ==========================================================================
  // Render UI
  // ==========================================================================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-16">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium transition-all animate-bounce ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-emerald-950 text-white border-emerald-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="p-2.5 bg-rose-100 rounded-full">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">ラウンド履歴の削除</h3>
            </div>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              選択したラウンドのスコアデータを削除してもよろしいですか？この操作は取り消せません。
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteTargetId(null)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
              >
                キャンセル
              </button>
              <button
                onClick={confirmDeleteRound}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition"
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-lg sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-emerald-950 flex items-center justify-center shadow-md shrink-0">
              <Flag className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-emerald-800/90 text-amber-300 border border-emerald-700">
                  PERSONAL GOLF ANALYTICS
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 flex items-center gap-2">
                <span>本園亮一 ゴルフスコア管理</span>
              </h1>
            </div>
          </div>

          {/* Primary Action & Backup Controls */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => {
                setPreviewImage(null);
                setDraftRound(null);
                setOcrError(null);
                setActiveTab('upload');
              }}
              className="flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-sm px-4 py-2.5 rounded-xl shadow-md transition active:scale-95"
            >
              <Camera className="w-4 h-4 stroke-[2.5]" />
              <span>スコア画像取込</span>
            </button>

            <button
              onClick={handleExportJson}
              title="データをJSONでバックアップ"
              className="p-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 border border-emerald-700 transition"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => importJsonRef.current?.click()}
              title="JSONバックアップから復元"
              className="p-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 border border-emerald-700 transition"
            >
              <FileJson className="w-4 h-4" />
            </button>
            <input
              ref={importJsonRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-1 border-t border-emerald-800/80">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
              activeTab === 'dashboard'
                ? 'border-amber-400 text-amber-300 bg-emerald-900/50'
                : 'border-transparent text-emerald-200 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>集計・分析ダッシュボード</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
              activeTab === 'history'
                ? 'border-amber-400 text-amber-300 bg-emerald-900/50'
                : 'border-transparent text-emerald-200 hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>ラウンド履歴・スコア表 ({rounds.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 transition ${
              activeTab === 'upload'
                ? 'border-amber-400 text-amber-300 bg-emerald-900/50'
                : 'border-transparent text-emerald-200 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>AI画像読取・新規登録</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {loadingData ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm font-medium">本園亮一様のスコアデータを読み込み中...</p>
          </div>
        ) : (
          <>
            {/* ==============================================================
                TAB 1: DASHBOARD & ANALYTICS
               ============================================================== */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* Player Banner */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg border border-emerald-200">
                      <User className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold text-slate-900">本園 亮一 様</h2>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          専用トラッカー
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        スコア表画像（iGolfShaper等）をアップロードすると「本園亮一」様の行だけを自動抽出して蓄積します。
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setActiveTab('upload')}
                      className="flex items-center gap-1.5 text-xs sm:text-sm font-bold bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-xl shadow-sm transition"
                    >
                      <Upload className="w-4 h-4" />
                      <span>画像からスコア追加</span>
                    </button>
                  </div>
                </div>

                {/* KPI Cards Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Best Score */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 relative overflow-hidden">
                    <div className="flex items-center justify-between text-slate-500 mb-2">
                      <span className="text-xs font-bold tracking-wide">ベストスコア</span>
                      <div className="p-2 rounded-lg bg-amber-100 text-amber-600">
                        <Trophy className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 tracking-tight">
                      {analytics.bestScore}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 truncate" title={analytics.bestCourse}>
                      {analytics.bestCourse || 'データなし'}
                    </p>
                  </div>

                  {/* Average Score */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <div className="flex items-center justify-between text-slate-500 mb-2">
                      <span className="text-xs font-bold tracking-wide">平均スコア</span>
                      <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 tracking-tight">
                      {analytics.avgScore}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      OUT平均 <span className="font-bold text-slate-700">{analytics.avgOut}</span> / IN平均{' '}
                      <span className="font-bold text-slate-700">{analytics.avgIn}</span>
                    </p>
                  </div>

                  {/* Total Rounds */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <div className="flex items-center justify-between text-slate-500 mb-2">
                      <span className="text-xs font-bold tracking-wide">累計ラウンド数</span>
                      <div className="p-2 rounded-lg bg-sky-100 text-sky-700">
                        <Flag className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="text-3xl font-black text-slate-900 tracking-tight">
                      {analytics.totalRounds}
                      <span className="text-base font-bold text-slate-500 ml-1">R</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      平均パット: <span className="font-bold text-slate-700">{analytics.avgPutt}</span>
                    </p>
                  </div>

                  {/* Birdie & Par Count */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <div className="flex items-center justify-between text-slate-500 mb-2">
                      <span className="text-xs font-bold tracking-wide">バーディ / パー獲得</span>
                      <div className="p-2 rounded-lg bg-rose-100 text-rose-600">
                        <Award className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="flex items-baseline gap-3">
                      <div>
                        <span className="text-3xl font-black text-rose-600">{analytics.birdies}</span>
                        <span className="text-xs font-bold text-slate-500 ml-1">バーディ</span>
                      </div>
                      <span className="text-slate-300">/</span>
                      <div>
                        <span className="text-2xl font-extrabold text-emerald-700">{analytics.pars}</span>
                        <span className="text-xs font-bold text-slate-500 ml-1">パー</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      パーオン・ボギーオン率向上の指標
                    </p>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Score Trend Line Chart */}
                  <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900">スコア推移グラフ</h3>
                        <p className="text-xs text-slate-500">TOTAL・OUT・INの打数推移</p>
                      </div>
                      {rounds.length === 1 && (
                        <span className="text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg font-medium">
                          2ラウンド目以降を追加すると推移線が表示されます
                        </span>
                      )}
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={analytics.trendData} margin={{ top: 10, right: 20, left: -15, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#64748b' }} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '12px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                            }}
                            formatter={(value, name) => [`${value} 打`, name]}
                            labelFormatter={(label, payload) => {
                              const item = payload?.[0]?.payload;
                              return item ? `${item.fullDate} ${item.course}` : label;
                            }}
                          />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="TOTAL"
                            stroke="#065f46"
                            strokeWidth={3}
                            dot={{ r: 5, fill: '#065f46' }}
                            activeDot={{ r: 7 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="OUT"
                            stroke="#d97706"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{ r: 4 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="IN"
                            stroke="#0284c7"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{ r: 4 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Score Distribution Bar Chart */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <div className="mb-4">
                      <h3 className="text-base font-extrabold text-slate-900">ホール別スコア分布</h3>
                      <p className="text-xs text-slate-500">全ホールの成績内訳</p>
                    </div>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics.distributionData}
                          layout="vertical"
                          margin={{ top: 5, right: 20, left: 15, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={85}
                            tick={{ fontSize: 11, fontWeight: 600, fill: '#334155' }}
                          />
                          <Tooltip
                            formatter={(value) => [`${value} ホール`, '回数']}
                            contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0' }}
                          />
                          <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={22}>
                            {analytics.distributionData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Par-Type Average Analysis & Latest Round Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Par 3 / Par 4 / Par 5 Average */}
                  <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                    <h3 className="text-base font-extrabold text-slate-900 mb-1">パー別平均打数</h3>
                    <p className="text-xs text-slate-500 mb-4">ショート・ミドル・ロング別の攻略度</p>
                    <div className="space-y-3">
                      {[3, 4, 5].map((pNum) => {
                        const stat = analytics.parTypeStats[pNum];
                        const avg = stat.count > 0 ? (stat.sum / stat.count).toFixed(2) : '-';
                        const over = stat.count > 0 ? (stat.sum / stat.count - pNum).toFixed(2) : null;
                        return (
                          <div
                            key={pNum}
                            className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/70"
                          >
                            <div>
                              <span className="text-xs font-extrabold px-2 py-0.5 rounded bg-emerald-800 text-white mr-2">
                                PAR {pNum}
                              </span>
                              <span className="text-xs text-slate-500">
                                {pNum === 3 ? 'ショート' : pNum === 4 ? 'ミドル' : 'ロング'} ({stat.count}H)
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-lg font-black text-slate-900">{avg}</span>
                              {over !== null && (
                                <span className="text-xs font-bold text-slate-500 ml-1.5">
                                  ({Number(over) >= 0 ? `+${over}` : over})
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Latest Round Summary Card */}
                  {selectedRound && (
                    <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div>
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                              最新 / 選択中ラウンド
                            </span>
                            <h3 className="text-lg font-extrabold text-slate-900 mt-1.5 flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-emerald-600" />
                              <span>{selectedRound.courseName}</span>
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              プレー日: {selectedRound.playDate} ／ プレイヤー: 本園亮一 様
                            </p>
                          </div>
                          <div className="flex items-center gap-3 bg-slate-900 text-white px-4 py-2.5 rounded-xl">
                            <div className="text-center pr-3 border-r border-slate-700">
                              <div className="text-[10px] text-slate-400 font-bold">OUT</div>
                              <div className="text-base font-extrabold">{sumArray(selectedRound.scores, 0, 9)}</div>
                            </div>
                            <div className="text-center pr-3 border-r border-slate-700">
                              <div className="text-[10px] text-slate-400 font-bold">IN</div>
                              <div className="text-base font-extrabold">{sumArray(selectedRound.scores, 9, 18)}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-[10px] text-amber-400 font-bold">TOTAL</div>
                              <div className="text-2xl font-black text-amber-300">
                                {sumArray(selectedRound.scores, 0, 18)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Mini Hole Preview Strip */}
                        <div className="grid grid-cols-9 gap-1.5 mt-4">
                          {selectedRound.scores.slice(0, 9).map((sc, i) => {
                            const badge = getScoreDiffBadge(sc, selectedRound.par[i]);
                            return (
                              <div key={i} className="text-center bg-slate-50 p-1.5 rounded-lg border border-slate-200/70">
                                <div className="text-[10px] font-bold text-slate-400">{i + 1}H</div>
                                <div className="text-[10px] text-slate-500 mb-1">P{selectedRound.par[i]}</div>
                                <div
                                  className={`w-6 h-6 mx-auto flex items-center justify-center text-xs ${badge.className} ${badge.shape}`}
                                >
                                  {sc}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="grid grid-cols-9 gap-1.5 mt-1.5">
                          {selectedRound.scores.slice(9, 18).map((sc, i) => {
                            const idx = i + 9;
                            const badge = getScoreDiffBadge(sc, selectedRound.par[idx]);
                            return (
                              <div key={idx} className="text-center bg-slate-50 p-1.5 rounded-lg border border-slate-200/70">
                                <div className="text-[10px] font-bold text-slate-400">{idx + 1}H</div>
                                <div className="text-[10px] text-slate-500 mb-1">P{selectedRound.par[idx]}</div>
                                <div
                                  className={`w-6 h-6 mx-auto flex items-center justify-center text-xs ${badge.className} ${badge.shape}`}
                                >
                                  {sc}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-end mt-4 pt-3 border-t border-slate-100">
                        <button
                          onClick={() => setActiveTab('history')}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1"
                        >
                          <span>詳細スコアカード・履歴一覧を見る</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==============================================================
                TAB 2: ROUND HISTORY & DETAILED SCORECARD VIEW
               ============================================================== */}
            {activeTab === 'history' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Round List */}
                <div className="lg:col-span-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-slate-900">保存済みラウンド一覧</h2>
                    <button
                      onClick={openManualEntry}
                      className="text-xs font-bold text-emerald-700 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>手入力追加</span>
                    </button>
                  </div>

                  {rounds.length === 0 ? (
                    <div className="bg-white rounded-2xl p-6 text-center border border-slate-200 text-slate-500 text-sm">
                      ラウンド履歴がありません。スコア画像を取り込んでください。
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {rounds.map((r) => {
                        const out = sumArray(r.scores, 0, 9);
                        const inn = sumArray(r.scores, 9, 18);
                        const total = out + inn;
                        const parTotal = sumArray(r.par, 0, 18);
                        const diff = total - parTotal;
                        const isSelected = selectedRound?.id === r.id;

                        return (
                          <div
                            key={r.id}
                            onClick={() => setSelectedRoundId(r.id)}
                            className={`cursor-pointer rounded-2xl p-4 border transition-all ${
                              isSelected
                                ? 'bg-emerald-950 text-white border-emerald-900 shadow-md'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-400'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div
                                  className={`text-xs font-semibold ${
                                    isSelected ? 'text-emerald-300' : 'text-slate-500'
                                  }`}
                                >
                                  {r.playDate}
                                </div>
                                <div className="font-extrabold text-base mt-0.5">{r.courseName}</div>
                              </div>
                              <div className="text-right">
                                <div
                                  className={`text-2xl font-black leading-none ${
                                    isSelected ? 'text-amber-300' : 'text-slate-900'
                                  }`}
                                >
                                  {total}
                                </div>
                                <div
                                  className={`text-[11px] font-bold mt-1 ${
                                    isSelected ? 'text-emerald-200' : 'text-slate-500'
                                  }`}
                                >
                                  ({diff >= 0 ? `+${diff}` : diff})
                                </div>
                              </div>
                            </div>
                            <div
                              className={`mt-3 pt-2.5 border-t flex items-center justify-between text-xs ${
                                isSelected ? 'border-emerald-800 text-emerald-200' : 'border-slate-100 text-slate-500'
                              }`}
                            >
                              <span>
                                OUT: <strong className={isSelected ? 'text-white' : 'text-slate-700'}>{out}</strong> ／ IN:{' '}
                                <strong className={isSelected ? 'text-white' : 'text-slate-700'}>{inn}</strong>
                              </span>
                              <span>本園亮一</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Column: Full 18-Hole Detailed Scorecard */}
                <div className="lg:col-span-8">
                  {selectedRound ? (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                      {/* Scorecard Header */}
                      <div className="bg-gradient-to-r from-emerald-900 to-emerald-800 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>プレー日: {selectedRound.playDate}</span>
                            <span>•</span>
                            <span>プレイヤー: 本園亮一 様</span>
                          </div>
                          <h2 className="text-xl font-extrabold mt-1">{selectedRound.courseName}</h2>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditRound(selectedRound)}
                            className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>編集</span>
                          </button>
                          <button
                            onClick={() => setDeleteTargetId(selectedRound.id)}
                            className="flex items-center gap-1.5 bg-rose-500/80 hover:bg-rose-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>削除</span>
                          </button>
                        </div>
                      </div>

                      {/* Score Legend */}
                      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-bold text-slate-600">凡例:</span>
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded-full bg-rose-600 text-white inline-flex items-center justify-center text-[10px] font-bold">
                              2
                            </span>
                            <span className="text-slate-600">バーディ</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded bg-emerald-600 text-white inline-flex items-center justify-center text-[10px] font-bold">
                              4
                            </span>
                            <span className="text-slate-600">パー</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded bg-sky-100 text-sky-900 border border-sky-300 inline-flex items-center justify-center text-[10px] font-bold">
                              5
                            </span>
                            <span className="text-slate-600">ボギー</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded bg-indigo-100 text-indigo-900 border border-indigo-300 inline-flex items-center justify-center text-[10px] font-bold">
                              6
                            </span>
                            <span className="text-slate-600">ダボ</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded bg-slate-700 text-white inline-flex items-center justify-center text-[10px] font-bold">
                              7
                            </span>
                            <span className="text-slate-600">+3以上</span>
                          </span>
                        </div>
                      </div>

                      {/* OUT (1-9) Table */}
                      <div className="p-5 space-y-6">
                        <div>
                          <div className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider mb-2">
                            OUT COURSE (1H - 9H)
                          </div>
                          <div className="overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-center text-sm border-collapse min-w-[520px]">
                              <thead>
                                <tr className="bg-slate-100 text-slate-600 text-xs font-bold border-b border-slate-200">
                                  <th className="py-2.5 px-3 text-left w-24">HOLE</th>
                                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                                    <th key={h} className="py-2.5 px-2">
                                      {h}
                                    </th>
                                  ))}
                                  <th className="py-2.5 px-3 bg-slate-200 text-slate-900">OUT</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr className="border-b border-slate-200 text-xs text-slate-600 bg-slate-50/60">
                                  <td className="py-2 px-3 text-left font-bold">PAR</td>
                                  {selectedRound.par.slice(0, 9).map((p, i) => (
                                    <td key={i} className="py-2 px-2 font-semibold">
                                      {p}
                                    </td>
                                  ))}
                                  <td className="py-2 px-3 font-extrabold bg-slate-100 text-slate-800">
                                    {sumArray(selectedRound.par, 0, 9)}
                                  </td>
                                </tr>
                                <tr className="border-b border-slate-200">
                                  <td className="py-3 px-3 text-left font-extrabold text-slate-900 text-xs">
                                    本園亮一
                                  </td>
                                  {selectedRound.scores.slice(0, 9).map((sc, i) => {
                                    const badge = getScoreDiffBadge(sc, selectedRound.par[i]);
                                    return (
                                      <td key={i} className="py-2.5 px-1">
                                        <span
                                          className={`w-7 h-7 mx-auto inline-flex items-center justify-center text-sm ${badge.className} ${badge.shape}`}
                                        >
                                          {sc}
                                        </span>
                                      </td>
                                    );
                                  })}
                                  <td className="py-3 px-3 font-black text-base bg-emerald-50 text-emerald-950">
                                    {sumArray(selectedRound.scores, 0, 9)}
                                  </td>
                                </tr>
                                <tr className="text-xs text-slate-500">
                                  <td className="py-2 px-3 text-left font-semibold">PUTT</td>
                                  {(selectedRound.putts || Array(18).fill(0)).slice(0, 9).map((pt, i) => (
                                    <td key={i} className="py-2 px-2">
                                      {pt > 0 ? pt : '-'}
                                    </td>
                                  ))}
                                  <td className="py-2 px-3 font-bold bg-slate-50">
                                    {sumArray(selectedRound.putts || [], 0, 9) || '-'}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* IN (10-18) Table */}
                        <div>
                          <div className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider mb-2">
                            IN COURSE (10H - 18H)
                          </div>
                          <div className="overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-center text-sm border-collapse min-w-[560px]">
                              <thead>
                                <tr className="bg-slate-100 text-slate-600 text-xs font-bold border-b border-slate-200">
                                  <th className="py-2.5 px-3 text-left w-24">HOLE</th>
                                  {[10, 11, 12, 13, 14, 15, 16, 17, 18].map((h) => (
                                    <th key={h} className="py-2.5 px-2">
                                      {h}
                                    </th>
                                  ))}
                                  <th className="py-2.5 px-3 bg-slate-200 text-slate-900">IN</th>
                                  <th className="py-2.5 px-3 bg-emerald-950 text-amber-300">TOTAL</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr className="border-b border-slate-200 text-xs text-slate-600 bg-slate-50/60">
                                  <td className="py-2 px-3 text-left font-bold">PAR</td>
                                  {selectedRound.par.slice(9, 18).map((p, i) => (
                                    <td key={i} className="py-2 px-2 font-semibold">
                                      {p}
                                    </td>
                                  ))}
                                  <td className="py-2 px-3 font-extrabold bg-slate-100 text-slate-800">
                                    {sumArray(selectedRound.par, 9, 18)}
                                  </td>
                                  <td className="py-2 px-3 font-extrabold bg-slate-200 text-slate-900">
                                    {sumArray(selectedRound.par, 0, 18)}
                                  </td>
                                </tr>
                                <tr className="border-b border-slate-200">
                                  <td className="py-3 px-3 text-left font-extrabold text-slate-900 text-xs">
                                    本園亮一
                                  </td>
                                  {selectedRound.scores.slice(9, 18).map((sc, i) => {
                                    const idx = i + 9;
                                    const badge = getScoreDiffBadge(sc, selectedRound.par[idx]);
                                    return (
                                      <td key={idx} className="py-2.5 px-1">
                                        <span
                                          className={`w-7 h-7 mx-auto inline-flex items-center justify-center text-sm ${badge.className} ${badge.shape}`}
                                        >
                                          {sc}
                                        </span>
                                      </td>
                                    );
                                  })}
                                  <td className="py-3 px-3 font-black text-base bg-emerald-50 text-emerald-950">
                                    {sumArray(selectedRound.scores, 9, 18)}
                                  </td>
                                  <td className="py-3 px-3 font-black text-lg bg-emerald-900 text-amber-300">
                                    {sumArray(selectedRound.scores, 0, 18)}
                                  </td>
                                </tr>
                                <tr className="text-xs text-slate-500">
                                  <td className="py-2 px-3 text-left font-semibold">PUTT</td>
                                  {(selectedRound.putts || Array(18).fill(0)).slice(9, 18).map((pt, i) => (
                                    <td key={i} className="py-2 px-2">
                                      {pt > 0 ? pt : '-'}
                                    </td>
                                  ))}
                                  <td className="py-2 px-3 font-bold bg-slate-50">
                                    {sumArray(selectedRound.putts || [], 9, 18) || '-'}
                                  </td>
                                  <td className="py-2 px-3 font-bold bg-slate-100 text-slate-800">
                                    {sumArray(selectedRound.putts || [], 0, 18) || '-'}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Memo Box */}
                        {selectedRound.memo && (
                          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3.5 text-xs text-amber-950 flex items-start gap-2">
                            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold">メモ・解析備考: </span>
                              <span>{selectedRound.memo}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {/* ==============================================================
                TAB 3: AI IMAGE OCR UPLOAD & VERIFICATION / MANUAL FORM
               ============================================================== */}
            {activeTab === 'upload' && (
              <div className="max-w-4xl mx-auto space-y-6">
                {/* Image Upload Dropzone */}
                {!isEditingExisting && (
                  <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-amber-500" />
                          <span>スコア表画像から「本園亮一」様のスコアを自動読取</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                          iGolfShaperのスクリーンショットやスコアカード写真をアップロードすると、同伴者のスコアを除外し本園亮一様のデータだけを自動抽出します。
                        </p>
                      </div>
                      <button
                        onClick={openManualEntry}
                        className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition self-start"
                      >
                        画像を使わず手入力する
                      </button>
                    </div>

                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const f = e.dataTransfer.files?.[0];
                        if (f) handleImageFile(f);
                      }}
                      className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-2xl p-8 text-center cursor-pointer transition group"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageFile(e.target.files?.[0])}
                        className="hidden"
                      />
                      {isAnalyzing ? (
                        <div className="flex flex-col items-center justify-center py-6 gap-3">
                          <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
                          <div className="text-base font-extrabold text-emerald-950">
                            AIがスコアシートを解析中...
                          </div>
                          <p className="text-xs text-slate-500">
                            ゴルフ場名・プレー日・各ホールPAR・「本園亮一」様の18Hスコアを抽出しています
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 group-hover:scale-105 transition flex items-center justify-center">
                            <Upload className="w-7 h-7" />
                          </div>
                          <div>
                            <p className="text-base font-extrabold text-slate-800">
                              クリックしてスコア画像を選択、またはドラッグ＆ドロップ
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              対応形式: JPG, PNG, WEBP（スマホのスクリーンショットそのままOK）
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {ocrError && (
                      <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{ocrError}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Verification & Edit Form (Shown after OCR or when Manual/Edit clicked) */}
                {draftRound && (
                  <div className="bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden">
                    <div className="bg-emerald-950 text-white px-6 py-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-amber-400" />
                        <h3 className="font-extrabold text-base">
                          {isEditingExisting
                            ? 'ラウンドスコアの編集（本園亮一 様）'
                            : '抽出結果の確認・修正（本園亮一 様）'}
                        </h3>
                      </div>
                      <button
                        onClick={() => {
                          setDraftRound(null);
                          setPreviewImage(null);
                          if (isEditingExisting) setActiveTab('history');
                        }}
                        className="text-emerald-300 hover:text-white p-1"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-6 space-y-6">
                      {/* Uploaded Image Reference Preview */}
                      {previewImage && (
                        <div className="bg-slate-100 rounded-xl p-3 border border-slate-200">
                          <div className="text-xs font-bold text-slate-600 mb-2">アップロード画像プレビュー（照合用）</div>
                          <img
                            src={previewImage}
                            alt="Uploaded Scorecard"
                            className="max-h-56 mx-auto rounded-lg object-contain shadow-sm"
                          />
                        </div>
                      )}

                      {/* Basic Round Info Inputs */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">ゴルフ場名</label>
                          <input
                            type="text"
                            value={draftRound.courseName}
                            onChange={(e) => setDraftRound({ ...draftRound, courseName: e.target.value })}
                            placeholder="例：若木ゴルフ倶楽部"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1.5">プレー日</label>
                          <input
                            type="date"
                            value={draftRound.playDate}
                            onChange={(e) => setDraftRound({ ...draftRound, playDate: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      </div>

                      {/* Live Calculated Summary Banner */}
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="text-xs font-bold text-emerald-900">
                          自動計算プレビュー（各ホールの数字を直接修正できます）
                        </div>
                        <div className="flex items-center gap-5 text-sm">
                          <div>
                            <span className="text-slate-500 font-semibold mr-1">OUT:</span>
                            <span className="font-black text-slate-900 text-base">
                              {sumArray(draftRound.scores, 0, 9)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 font-semibold mr-1">IN:</span>
                            <span className="font-black text-slate-900 text-base">
                              {sumArray(draftRound.scores, 9, 18)}
                            </span>
                          </div>
                          <div className="bg-emerald-900 text-amber-300 px-3 py-1 rounded-lg font-black text-base">
                            TOTAL: {sumArray(draftRound.scores, 0, 18)}
                          </div>
                        </div>
                      </div>

                      {/* Hole-by-Hole Editable Grid: OUT (1-9) */}
                      <div>
                        <div className="text-xs font-extrabold text-slate-700 mb-2">OUT (1H - 9H) 入力・修正</div>
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-center text-xs min-w-[540px]">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                <th className="py-2 px-2 text-left w-20">HOLE</th>
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                                  <th key={h} className="py-2">
                                    {h}
                                  </th>
                                ))}
                                <th className="py-2 px-2 bg-slate-200">OUT</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-slate-200 bg-slate-50">
                                <td className="py-2 px-2 text-left font-bold text-slate-600">PAR</td>
                                {draftRound.par.slice(0, 9).map((p, i) => (
                                  <td key={i} className="p-1">
                                    <input
                                      type="number"
                                      min="3"
                                      max="6"
                                      value={p}
                                      onChange={(e) => {
                                        const next = [...draftRound.par];
                                        next[i] = Number(e.target.value) || 4;
                                        setDraftRound({ ...draftRound, par: next });
                                      }}
                                      className="w-10 text-center py-1 rounded border border-slate-300 bg-white font-semibold"
                                    />
                                  </td>
                                ))}
                                <td className="font-bold bg-slate-100">{sumArray(draftRound.par, 0, 9)}</td>
                              </tr>
                              <tr className="border-b border-slate-200">
                                <td className="py-2 px-2 text-left font-extrabold text-emerald-900">SCORE</td>
                                {draftRound.scores.slice(0, 9).map((sc, i) => (
                                  <td key={i} className="p-1">
                                    <input
                                      type="number"
                                      min="1"
                                      max="20"
                                      value={sc}
                                      onChange={(e) => {
                                        const next = [...draftRound.scores];
                                        next[i] = Number(e.target.value) || 0;
                                        setDraftRound({ ...draftRound, scores: next });
                                      }}
                                      className="w-10 text-center py-1.5 rounded border-2 border-emerald-400 bg-emerald-50/40 font-extrabold text-slate-900"
                                    />
                                  </td>
                                ))}
                                <td className="font-black text-sm bg-emerald-50 text-emerald-950">
                                  {sumArray(draftRound.scores, 0, 9)}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 px-2 text-left font-semibold text-slate-500">PUTT</td>
                                {draftRound.putts.slice(0, 9).map((pt, i) => (
                                  <td key={i} className="p-1">
                                    <input
                                      type="number"
                                      min="0"
                                      max="10"
                                      value={pt}
                                      onChange={(e) => {
                                        const next = [...draftRound.putts];
                                        next[i] = Number(e.target.value) || 0;
                                        setDraftRound({ ...draftRound, putts: next });
                                      }}
                                      className="w-10 text-center py-1 rounded border border-slate-300 text-slate-600"
                                    />
                                  </td>
                                ))}
                                <td className="font-bold bg-slate-50">{sumArray(draftRound.putts, 0, 9)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Hole-by-Hole Editable Grid: IN (10-18) */}
                      <div>
                        <div className="text-xs font-extrabold text-slate-700 mb-2">IN (10H - 18H) 入力・修正</div>
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-center text-xs min-w-[540px]">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                <th className="py-2 px-2 text-left w-20">HOLE</th>
                                {[10, 11, 12, 13, 14, 15, 16, 17, 18].map((h) => (
                                  <th key={h} className="py-2">
                                    {h}
                                  </th>
                                ))}
                                <th className="py-2 px-2 bg-slate-200">IN</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-b border-slate-200 bg-slate-50">
                                <td className="py-2 px-2 text-left font-bold text-slate-600">PAR</td>
                                {draftRound.par.slice(9, 18).map((p, i) => {
                                  const idx = i + 9;
                                  return (
                                    <td key={idx} className="p-1">
                                      <input
                                        type="number"
                                        min="3"
                                        max="6"
                                        value={p}
                                        onChange={(e) => {
                                          const next = [...draftRound.par];
                                          next[idx] = Number(e.target.value) || 4;
                                          setDraftRound({ ...draftRound, par: next });
                                        }}
                                        className="w-10 text-center py-1 rounded border border-slate-300 bg-white font-semibold"
                                      />
                                    </td>
                                  );
                                })}
                                <td className="font-bold bg-slate-100">{sumArray(draftRound.par, 9, 18)}</td>
                              </tr>
                              <tr className="border-b border-slate-200">
                                <td className="py-2 px-2 text-left font-extrabold text-emerald-900">SCORE</td>
                                {draftRound.scores.slice(9, 18).map((sc, i) => {
                                  const idx = i + 9;
                                  return (
                                    <td key={idx} className="p-1">
                                      <input
                                        type="number"
                                        min="1"
                                        max="20"
                                        value={sc}
                                        onChange={(e) => {
                                          const next = [...draftRound.scores];
                                          next[idx] = Number(e.target.value) || 0;
                                          setDraftRound({ ...draftRound, scores: next });
                                        }}
                                        className="w-10 text-center py-1.5 rounded border-2 border-emerald-400 bg-emerald-50/40 font-extrabold text-slate-900"
                                      />
                                    </td>
                                  );
                                })}
                                <td className="font-black text-sm bg-emerald-50 text-emerald-950">
                                  {sumArray(draftRound.scores, 9, 18)}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 px-2 text-left font-semibold text-slate-500">PUTT</td>
                                {draftRound.putts.slice(9, 18).map((pt, i) => {
                                  const idx = i + 9;
                                  return (
                                    <td key={idx} className="p-1">
                                      <input
                                        type="number"
                                        min="0"
                                        max="10"
                                        value={pt}
                                        onChange={(e) => {
                                          const next = [...draftRound.putts];
                                          next[idx] = Number(e.target.value) || 0;
                                          setDraftRound({ ...draftRound, putts: next });
                                        }}
                                        className="w-10 text-center py-1 rounded border border-slate-300 text-slate-600"
                                      />
                                    </td>
                                  );
                                })}
                                <td className="font-bold bg-slate-50">{sumArray(draftRound.putts, 9, 18)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Memo Input */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">メモ（天候・同伴者・振り返り等）</label>
                        <input
                          type="text"
                          value={draftRound.memo || ''}
                          onChange={(e) => setDraftRound({ ...draftRound, memo: e.target.value })}
                          placeholder="例：17番ショートでバーディ！ドライバー好調"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      {/* Submit Buttons */}
                      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                        <button
                          onClick={() => {
                            setDraftRound(null);
                            setPreviewImage(null);
                            if (isEditingExisting) setActiveTab('history');
                          }}
                          className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                        >
                          キャンセル
                        </button>
                        <button
                          onClick={() => saveRoundToStore(draftRound)}
                          disabled={!draftRound.courseName.trim()}
                          className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 shadow-md transition"
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                          <span>{isEditingExisting ? '変更を保存する' : 'この内容でスコアを登録する'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}