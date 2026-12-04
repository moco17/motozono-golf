import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Trophy,
  TrendingDown,
  Calendar,
  MapPin,
  Upload,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  BarChart3,
  ListChecks,
  Sparkles,
  AlertCircle,
  Loader2,
  User,
  Users,
  Award,
  Target,
  ChevronRight,
  Download,
  FileUp,
  KeyRound,
  CheckCircle2,
  Cloud,
  CloudOff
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
  getFirestore,
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';

// Firebase 接続設定
const firebaseConfig = {
  apiKey: "AIzaSyDXli3yvZt1HxrWS3jdn26oe2Q2QT8EIkk",
  authDomain: "motozono-golf.firebaseapp.com",
  projectId: "motozono-golf",
  storageBucket: "motozono-golf.firebasestorage.app",
  messagingSenderId: "922989339589",
  appId: "1:922989339589:web:d5293643539bcad27721ac",
  measurementId: "G-SNX8JSVRNB"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const COLLECTION_NAME = 'golf_rounds_v1';

// 管理対象メンバー定義
const TARGET_PLAYERS = [
  {
    id: 'motozono',
    name: '本園亮一',
    shortName: '本園',
    aliases: ['本園亮一', '本園'],
    color: '#059669',
    bgLight: 'bg-emerald-50',
    textDark: 'text-emerald-800',
    border: 'border-emerald-200',
    badge: 'bg-emerald-600 text-white'
  },
  {
    id: 'suematsu',
    name: '末松正人',
    shortName: '末松',
    aliases: ['末松正人', '末松'],
    color: '#2563eb',
    bgLight: 'bg-blue-50',
    textDark: 'text-blue-800',
    border: 'border-blue-200',
    badge: 'bg-blue-600 text-white'
  },
  {
    id: 'ogomori',
    name: '尾籠辰一',
    shortName: '尾籠',
    aliases: ['尾籠辰一', '尾籠'],
    color: '#d97706',
    bgLight: 'bg-amber-50',
    textDark: 'text-amber-800',
    border: 'border-amber-200',
    badge: 'bg-amber-600 text-white'
  },
  {
    id: 'amagasaki',
    name: '尼崎',
    shortName: '尼崎',
    aliases: ['尼崎'],
    color: '#7c3aed',
    bgLight: 'bg-violet-50',
    textDark: 'text-violet-800',
    border: 'border-violet-200',
    badge: 'bg-violet-600 text-white'
  }
];

const STORAGE_KEY_API = 'golf_tracker_gemini_api_key_v1';
const STORAGE_KEY_SEEDED = 'golf_tracker_firestore_seeded_v1';

// 2026年11月26日 若木ゴルフ倶楽部 初期データ（本園亮一・尾籠辰一）
const INITIAL_ROUNDS = [
  {
    id: 'round-20261126-wakagi-motozono',
    playerId: 'motozono',
    playerName: '本園亮一',
    date: '2026-11-26',
    course: '若木ゴルフ倶楽部',
    par: [4, 4, 3, 4, 5, 4, 4, 3, 5, 5, 4, 4, 4, 4, 3, 4, 3, 5],
    scores: [7, 6, 6, 5, 5, 7, 4, 4, 6, 11, 7, 7, 4, 7, 4, 5, 2, 9],
    putts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    memo: '初回登録スコア（17H Par3 バーディ達成！）'
  },
  {
    id: 'round-20261126-wakagi-ogomori',
    playerId: 'ogomori',
    playerName: '尾籠辰一',
    date: '2026-11-26',
    course: '若木ゴルフ倶楽部',
    par: [4, 4, 3, 4, 5, 4, 4, 3, 5, 5, 4, 4, 4, 4, 3, 4, 3, 5],
    scores: [5, 5, 3, 9, 7, 5, 6, 5, 6, 7, 7, 6, 4, 5, 4, 5, 3, 6],
    putts: [2, 2, 0, 2, 1, 1, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 1],
    memo: '若木ゴルフ倶楽部 同組ラウンド（パット32）'
  }
];

const DEFAULT_PAR = [4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5];

const sumRange = (arr, start, end) =>
  arr.slice(start, end).reduce((acc, v) => acc + (Number(v) || 0), 0);

const getScoreDiffBadge = (score, par) => {
  const diff = score - par;
  if (score === 1) return { label: 'HIO', bg: 'bg-amber-500 text-white font-bold', symbol: '◎' };
  if (diff <= -2) return { label: 'EAGLE', bg: 'bg-amber-400 text-slate-900 font-bold', symbol: '◎' };
  if (diff === -1) return { label: 'BIRDIE', bg: 'bg-rose-500 text-white font-bold', symbol: '○' };
  if (diff === 0) return { label: 'PAR', bg: 'bg-emerald-600 text-white font-semibold', symbol: '－' };
  if (diff === 1) return { label: 'BOGEY', bg: 'bg-sky-100 text-sky-900 font-medium', symbol: '△' };
  if (diff === 2) return { label: 'DOUBLE', bg: 'bg-indigo-100 text-indigo-900 font-medium', symbol: '□' };
  return { label: `+${diff}`, bg: 'bg-slate-200 text-slate-800 font-medium', symbol: `+${diff}` };
};

export default function App() {
  const [rounds, setRounds] = useState([]);
  const [isSyncing, setIsSyncing] = useState(true);
  const [syncError, setSyncError] = useState('');

  const [apiKey, setApiKey] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_API) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_API, apiKey);
    } catch (e) {
      console.error('Failed to save API key:', e);
    }
  }, [apiKey]);

  // Firestore リアルタイム購読（PC・スマホ間で自動同期）
  useEffect(() => {
    const colRef = collection(db, COLLECTION_NAME);
    const unsubscribe = onSnapshot(
      colRef,
      async (snapshot) => {
        setIsSyncing(false);
        setSyncError('');

        if (snapshot.empty) {
          // データベースが空の場合、ローカル保存分または初期データを自動投入
          const alreadySeeded = localStorage.getItem(STORAGE_KEY_SEEDED);
          if (!alreadySeeded) {
            localStorage.setItem(STORAGE_KEY_SEEDED, 'true');
            try {
              const localSaved = localStorage.getItem('golf_tracker_4players_rounds_v1');
              const seedData = localSaved ? JSON.parse(localSaved) : INITIAL_ROUNDS;
              const batch = writeBatch(db);
              seedData.forEach((r) => {
                batch.set(doc(db, COLLECTION_NAME, r.id), r);
              });
              await batch.commit();
            } catch (seedErr) {
              console.error('Initial seed failed:', seedErr);
            }
          }
          setRounds([]);
          return;
        }

        const list = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        setRounds(list);
      },
      (err) => {
        console.error('Firestore sync error:', err);
        setIsSyncing(false);
        setSyncError('クラウド同期エラー: ' + err.message);
      }
    );

    return () => unsubscribe();
  }, []);

  const [selectedPlayerId, setSelectedPlayerId] = useState('motozono');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedRoundId, setSelectedRoundId] = useState(null);
  const [editingRound, setEditingRound] = useState(null);

  const [showApiModal, setShowApiModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(apiKey);
  const [toastMsg, setToastMsg] = useState('');

  const [imagePreview, setImagePreview] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [extractedDrafts, setExtractedDrafts] = useState(null);

  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const currentPlayer = useMemo(
    () => TARGET_PLAYERS.find((p) => p.id === selectedPlayerId) || TARGET_PLAYERS[0],
    [selectedPlayerId]
  );

  const playerRoundsAsc = useMemo(() => {
    return rounds
      .filter((r) => r.playerId === selectedPlayerId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [rounds, selectedPlayerId]);

  const playerRoundsDesc = useMemo(() => {
    return [...playerRoundsAsc].reverse();
  }, [playerRoundsAsc]);

  const activeDetailRound = useMemo(() => {
    if (selectedRoundId) {
      const found = playerRoundsDesc.find((r) => r.id === selectedRoundId);
      if (found) return found;
    }
    return playerRoundsDesc[0] || null;
  }, [playerRoundsDesc, selectedRoundId]);

  const stats = useMemo(() => {
    if (playerRoundsAsc.length === 0) return null;

    const roundSummaries = playerRoundsAsc.map((r) => {
      const outScore = sumRange(r.scores, 0, 9);
      const inScore = sumRange(r.scores, 9, 18);
      const totalScore = outScore + inScore;
      const outPar = sumRange(r.par, 0, 9);
      const inPar = sumRange(r.par, 9, 18);
      const totalPar = outPar + inPar;
      const totalPutt = sumRange(r.putts, 0, 18);
      const hasPuttData = r.putts.some((p) => p > 0);

      let eagles = 0;
      let birdies = 0;
      let pars = 0;
      let bogeys = 0;
      let doubles = 0;
      let triplesPlus = 0;

      r.scores.forEach((s, idx) => {
        const diff = s - r.par[idx];
        if (diff <= -2) eagles++;
        else if (diff === -1) birdies++;
        else if (diff === 0) pars++;
        else if (diff === 1) bogeys++;
        else if (diff === 2) doubles++;
        else triplesPlus++;
      });

      return {
        ...r,
        outScore,
        inScore,
        totalScore,
        outPar,
        inPar,
        totalPar,
        diffFromPar: totalScore - totalPar,
        totalPutt: hasPuttData ? totalPutt : null,
        eagles,
        birdies,
        pars,
        bogeys,
        doubles,
        triplesPlus
      };
    });

    const totalRounds = roundSummaries.length;
    const bestRound = roundSummaries.reduce((best, curr) =>
      curr.totalScore < best.totalScore ? curr : best
    );
    const avgTotal = (
      roundSummaries.reduce((sum, r) => sum + r.totalScore, 0) / totalRounds
    ).toFixed(1);
    const avgOut = (
      roundSummaries.reduce((sum, r) => sum + r.outScore, 0) / totalRounds
    ).toFixed(1);
    const avgIn = (
      roundSummaries.reduce((sum, r) => sum + r.inScore, 0) / totalRounds
    ).toFixed(1);

    const puttRounds = roundSummaries.filter((r) => r.totalPutt !== null);
    const avgPutt =
      puttRounds.length > 0
        ? (puttRounds.reduce((sum, r) => sum + r.totalPutt, 0) / puttRounds.length).toFixed(1)
        : '-';

    const totalEagles = roundSummaries.reduce((s, r) => s + r.eagles, 0);
    const totalBirdies = roundSummaries.reduce((s, r) => s + r.birdies, 0);
    const totalPars = roundSummaries.reduce((s, r) => s + r.pars, 0);
    const totalBogeys = roundSummaries.reduce((s, r) => s + r.bogeys, 0);
    const totalDoubles = roundSummaries.reduce((s, r) => s + r.doubles, 0);
    const totalTriplesPlus = roundSummaries.reduce((s, r) => s + r.triplesPlus, 0);

    const parTypeStats = {
      3: { sum: 0, count: 0 },
      4: { sum: 0, count: 0 },
      5: { sum: 0, count: 0 }
    };
    roundSummaries.forEach((r) => {
      r.scores.forEach((s, i) => {
        const p = r.par[i];
        if (parTypeStats[p]) {
          parTypeStats[p].sum += s;
          parTypeStats[p].count += 1;
        }
      });
    });

    const chartData = roundSummaries.map((r) => ({
      name: `${r.date.slice(5)}`,
      fullDate: r.date,
      course: r.course,
      TOTAL: r.totalScore,
      OUT: r.outScore,
      IN: r.inScore
    }));

    const distributionData = [
      { name: 'イーグル以上', count: totalEagles, color: '#f59e0b' },
      { name: 'バーディ', count: totalBirdies, color: '#f43f5e' },
      { name: 'パー', count: totalPars, color: '#10b981' },
      { name: 'ボギー', count: totalBogeys, color: '#38bdf8' },
      { name: 'ダボ', count: totalDoubles, color: '#818cf8' },
      { name: '+3以上', count: totalTriplesPlus, color: '#94a3b8' }
    ];

    return {
      roundSummaries,
      totalRounds,
      bestRound,
      avgTotal,
      avgOut,
      avgIn,
      avgPutt,
      totalEagles,
      totalBirdies,
      totalPars,
      parTypeStats,
      chartData,
      distributionData
    };
  }, [playerRoundsAsc]);

  const comparisonStats = useMemo(() => {
    const playerCards = TARGET_PLAYERS.map((p) => {
      const pRounds = rounds.filter((r) => r.playerId === p.id);
      if (pRounds.length === 0) {
        return {
          ...p,
          count: 0,
          best: '-',
          avg: '-',
          avgOut: '-',
          avgIn: '-',
          birdies: 0,
          pars: 0
        };
      }
      const totals = pRounds.map((r) => sumRange(r.scores, 0, 18));
      const outs = pRounds.map((r) => sumRange(r.scores, 0, 9));
      const ins = pRounds.map((r) => sumRange(r.scores, 9, 18));
      let birdies = 0;
      let pars = 0;
      pRounds.forEach((r) => {
        r.scores.forEach((s, i) => {
          if (s - r.par[i] <= -1) birdies++;
          else if (s - r.par[i] === 0) pars++;
        });
      });
      return {
        ...p,
        count: pRounds.length,
        best: Math.min(...totals),
        avg: (totals.reduce((a, b) => a + b, 0) / pRounds.length).toFixed(1),
        avgOut: (outs.reduce((a, b) => a + b, 0) / pRounds.length).toFixed(1),
        avgIn: (ins.reduce((a, b) => a + b, 0) / pRounds.length).toFixed(1),
        birdies,
        pars
      };
    });

    const sessionMap = new Map();
    rounds.forEach((r) => {
      const key = `${r.date}__${r.course}`;
      if (!sessionMap.has(key)) {
        sessionMap.set(key, {
          key,
          date: r.date,
          course: r.course,
          scoresByPlayer: {}
        });
      }
      const entry = sessionMap.get(key);
      entry.scoresByPlayer[r.playerId] = {
        out: sumRange(r.scores, 0, 9),
        in: sumRange(r.scores, 9, 18),
        total: sumRange(r.scores, 0, 18),
        putt: r.putts.some((x) => x > 0) ? sumRange(r.putts, 0, 18) : null
      };
    });

    const sessions = Array.from(sessionMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    const trendData = [...sessions].reverse().map((s) => {
      const row = { name: s.date.slice(5), fullDate: s.date, course: s.course };
      TARGET_PLAYERS.forEach((p) => {
        if (s.scoresByPlayer[p.id]) {
          row[p.name] = s.scoresByPlayer[p.id].total;
        }
      });
      return row;
    });

    return { playerCards, sessions, trendData };
  }, [rounds]);

  // JSONバックアップ書き出し
  const handleExportJson = () => {
    const dataStr = JSON.stringify(
      {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        rounds
      },
      null,
      2
    );
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `golf_scores_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('バックアップファイル（JSON）を保存しました');
  };

  // JSONバックアップ復元（クラウドへ一括同期）
  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const importedRounds = Array.isArray(parsed) ? parsed : parsed.rounds;
        if (!Array.isArray(importedRounds) || importedRounds.length === 0) {
          throw new Error('有効なスコアデータが見つかりませんでした。');
        }
        if (
          window.confirm(
            `${importedRounds.length}件のラウンドデータをクラウドへ統合（重複IDは上書き）しますか？`
          )
        ) {
          const batch = writeBatch(db);
          importedRounds.forEach((r) => {
            batch.set(doc(db, COLLECTION_NAME, r.id), r);
          });
          await batch.commit();
          showToast(`${importedRounds.length}件のデータをクラウドへ同期しました`);
        }
      } catch (err) {
        alert('ファイルの読み込みに失敗しました：' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  // 画像アップロード＆AI抽出（gemini-3.5-flash-lite）
  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzeError('');
    setExtractedDrafts(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Full = event.target.result;
      setImagePreview(base64Full);
      await analyzeScoreImage(base64Full, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const analyzeScoreImage = async (dataUrl, mimeType) => {
    const effectiveKey = apiKey.trim() || (typeof __gemini_api_key !== 'undefined' ? __gemini_api_key : '');
    if (!effectiveKey) {
      setAnalyzeError(
        'AI画像読み取りを行うには、画面右上の「API設定」ボタンから Gemini API キーを設定してください（手動でのスコア入力はそのままご利用いただけます）。'
      );
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError('');

    try {
      const base64Data = dataUrl.split(',')[1];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${effectiveKey}`;

      const promptText = `このゴルフスコアカード（iGolfShaperやマーシャルアイ等）の画像から、ゴルフ場名・プレー日・各ホールのPAR（18ホール分）と、以下の対象プレイヤーのうち画像に記載されている全員分のスコア（18ホール分）とパット数（18ホール分）を抽出してください。

【対象プレイヤー】
1. id: "motozono" / 名前候補: "本園亮一", "本園"
2. id: "suematsu" / 名前候補: "末松正人", "末松"
3. id: "ogomori" / 名前候補: "尾籠辰一", "尾籠"
4. id: "amagasaki" / 名前候補: "尼崎"（フルネームで書かれている場合はその表記も認識対象）

【重要ルール】
- 画像内に複数の対象プレイヤーがいる場合は、見つかった全員分を players 配列に含めてください。
- 対象プレイヤー以外の同伴者の行は無視してください。
- OUT（1〜9番）とIN（10〜18番）の各ホール打数のみを抽出し、「OUT TOTAL」「IN TOTAL」「TOTAL」「計」「合計」の合計欄の数値は18ホール配列に含めないでください。
- 片方（OUTのみ、またはINのみ）しか写っていない場合は、写っていない側を4の配列で埋めてください。
- パット数が記載されていない、またはすべて0の場合は0の配列にしてください。
- プレー日が「2026年11月26日」や「2026/08/22」のような表記なら「2026-11-26」のYYYY-MM-DD形式に変換してください。`;

      const payload = {
        contents: [
          {
            role: 'user',
            parts: [
              { text: promptText },
              {
                inlineData: {
                  mimeType: mimeType,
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
              players: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    playerId: { type: 'STRING' },
                    detectedName: { type: 'STRING' },
                    scores: {
                      type: 'ARRAY',
                      items: { type: 'INTEGER' }
                    },
                    putts: {
                      type: 'ARRAY',
                      items: { type: 'INTEGER' }
                    }
                  },
                  required: ['playerId', 'detectedName', 'scores']
                }
              },
              confidenceNote: { type: 'STRING' }
            },
            required: ['courseName', 'playDate', 'par', 'players']
          }
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `API通信エラー (${response.status})`);
      }

      const result = await response.json();
      const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('画像からデータを読み取れませんでした。');

      const parsed = JSON.parse(rawText);
      const fix18 = (arr, fallbackVal) => {
        const clean = Array.isArray(arr) ? arr.map((n) => Number(n) || fallbackVal) : [];
        if (clean.length === 18) return clean;
        if (clean.length > 18) return clean.slice(0, 18);
        return [...clean, ...Array(18 - clean.length).fill(fallbackVal)];
      };

      const sharedCourse = parsed.courseName || 'ゴルフ場名未設定';
      const sharedDate =
        parsed.playDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.playDate)
          ? parsed.playDate
          : new Date().toISOString().slice(0, 10);
      const sharedPar = fix18(parsed.par, 4);

      const matchedPlayers = (parsed.players || []).filter((pl) =>
        TARGET_PLAYERS.some((tp) => tp.id === pl.playerId)
      );

      if (matchedPlayers.length === 0) {
        throw new Error(
          '画像内に対象メンバー（本園・末松・尾籠・尼崎）のスコア行が見つかりませんでした。手動入力フォームから追加してください。'
        );
      }

      const drafts = matchedPlayers.map((pl, idx) => {
        const tp = TARGET_PLAYERS.find((t) => t.id === pl.playerId);
        return {
          tempId: `draft-${Date.now()}-${idx}`,
          included: true,
          playerId: tp.id,
          playerName: tp.name,
          course: sharedCourse,
          date: sharedDate,
          par: [...sharedPar],
          scores: fix18(pl.scores, 4),
          putts: fix18(pl.putts, 0),
          memo: parsed.confidenceNote || `画像から自動抽出（${pl.detectedName || tp.name}）`
        };
      });

      setExtractedDrafts(drafts);
    } catch (err) {
      console.error(err);
      setAnalyzeError(err.message || '画像の解析中にエラーが発生しました。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const openManualNewForm = (targetPlayerId = selectedPlayerId) => {
    const tp = TARGET_PLAYERS.find((p) => p.id === targetPlayerId) || TARGET_PLAYERS[0];
    setImagePreview(null);
    setAnalyzeError('');
    setExtractedDrafts([
      {
        tempId: `manual-${Date.now()}`,
        included: true,
        playerId: tp.id,
        playerName: tp.name,
        course: '',
        date: new Date().toISOString().slice(0, 10),
        par: [...DEFAULT_PAR],
        scores: [...DEFAULT_PAR],
        putts: Array(18).fill(2),
        memo: ''
      }
    ]);
    setActiveTab('import');
  };

  const updateAllDraftsShared = (field, value) => {
    setExtractedDrafts((prev) => prev.map((d) => ({ ...d, [field]: value })));
  };

  const updateAllDraftsParHole = (holeIdx, value) => {
    const num = Math.max(3, Math.min(6, Number(value) || 4));
    setExtractedDrafts((prev) =>
      prev.map((d) => {
        const nextPar = [...d.par];
        nextPar[holeIdx] = num;
        return { ...d, par: nextPar };
      })
    );
  };

  const updateDraftPlayerField = (tempId, field, value) => {
    setExtractedDrafts((prev) =>
      prev.map((d) => {
        if (d.tempId !== tempId) return d;
        if (field === 'playerId') {
          const tp = TARGET_PLAYERS.find((p) => p.id === value);
          return { ...d, playerId: value, playerName: tp ? tp.name : d.playerName };
        }
        return { ...d, [field]: value };
      })
    );
  };

  const updateDraftPlayerHole = (tempId, arrayField, holeIdx, value) => {
    const num = Math.max(0, Math.min(20, Number(value) || 0));
    setExtractedDrafts((prev) =>
      prev.map((d) => {
        if (d.tempId !== tempId) return d;
        const nextArr = [...d[arrayField]];
        nextArr[holeIdx] = num;
        return { ...d, [arrayField]: nextArr };
      })
    );
  };

  const addPlayerToDraft = () => {
    if (!extractedDrafts || extractedDrafts.length === 0) return;
    const base = extractedDrafts[0];
    const unusedPlayer =
      TARGET_PLAYERS.find((tp) => !extractedDrafts.some((d) => d.playerId === tp.id)) ||
      TARGET_PLAYERS[0];
    setExtractedDrafts((prev) => [
      ...prev,
      {
        tempId: `draft-add-${Date.now()}`,
        included: true,
        playerId: unusedPlayer.id,
        playerName: unusedPlayer.name,
        course: base.course,
        date: base.date,
        par: [...base.par],
        scores: [...base.par],
        putts: Array(18).fill(0),
        memo: ''
      }
    ]);
  };

  // クラウドへ一括保存（PC・スマホに即反映）
  const saveExtractedDrafts = async () => {
    if (!extractedDrafts) return;
    const toSave = extractedDrafts.filter((d) => d.included);
    if (toSave.length === 0) {
      alert('登録するプレイヤーにチェックを入れてください。');
      return;
    }

    try {
      const batch = writeBatch(db);
      const newRecords = toSave.map((d, idx) => {
        const rec = {
          id: `round-${Date.now()}-${idx}-${d.playerId}`,
          playerId: d.playerId,
          playerName: d.playerName,
          date: d.date,
          course: d.course.trim() || '名称未設定ゴルフ場',
          par: d.par,
          scores: d.scores,
          putts: d.putts,
          memo: d.memo
        };
        batch.set(doc(db, COLLECTION_NAME, rec.id), rec);
        return rec;
      });

      await batch.commit();
      setSelectedPlayerId(newRecords[0].playerId);
      setSelectedRoundId(newRecords[0].id);
      setExtractedDrafts(null);
      setImagePreview(null);
      setActiveTab('dashboard');
      showToast(`${newRecords.length}名分のスコアをクラウドへ登録しました`);
    } catch (err) {
      alert('保存エラーが発生しました: ' + err.message);
    }
  };

  // 既存ラウンド編集保存（クラウド更新）
  const saveEditedRound = async () => {
    if (!editingRound) return;
    try {
      const tp = TARGET_PLAYERS.find((p) => p.id === editingRound.playerId);
      const updated = {
        ...editingRound,
        playerName: tp ? tp.name : editingRound.playerName
      };
      await setDoc(doc(db, COLLECTION_NAME, updated.id), updated);
      setEditingRound(null);
      showToast('スコアを更新しました（全端末に反映済）');
    } catch (err) {
      alert('更新エラーが発生しました: ' + err.message);
    }
  };

  // ラウンド削除（クラウド削除）
  const deleteRound = async (id) => {
    if (window.confirm('このラウンドのスコアを削除してもよろしいですか？（全端末から削除されます）')) {
      try {
        await deleteDoc(doc(db, COLLECTION_NAME, id));
        if (selectedRoundId === id) setSelectedRoundId(null);
        showToast('スコアを削除しました');
      } catch (err) {
        alert('削除エラーが発生しました: ' + err.message);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-16">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {showApiModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-600" />
                AI画像読み取り API設定
              </h3>
              <button
                onClick={() => setShowApiModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Google AI Studio で発行した <strong>Gemini API キー</strong> を入力すると、スコアカード画像のAI自動読み取りが利用できます。
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Gemini API Key</label>
              <input
                type="password"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowApiModal(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                キャンセル
              </button>
              <button
                onClick={() => {
                  setApiKey(tempApiKey.trim());
                  setShowApiModal(false);
                  showToast('APIキーを保存しました');
                }}
                className="px-4 py-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
              >
                保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ヘッダー */}
      <header className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-amber-400 text-emerald-950 p-2 rounded-xl shadow">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                  <span>4-PLAYERS GOLF ANALYTICS</span>
                  <span className="inline-flex items-center gap-1 bg-emerald-950/60 px-2 py-0.5 rounded-full text-[10px] text-emerald-300">
                    {isSyncing ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" /> 同期中...
                      </>
                    ) : syncError ? (
                      <>
                        <CloudOff className="w-3 h-3 text-rose-400" /> オフライン
                      </>
                    ) : (
                      <>
                        <Cloud className="w-3 h-3 text-emerald-400" /> クラウドリアルタイム同期済
                      </>
                    )}
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                  ゴルフスコア管理（本園・末松・尾籠・尼崎）
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setTempApiKey(apiKey);
                  setShowApiModal(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition ${
                  apiKey
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200 hover:bg-emerald-950'
                    : 'bg-amber-400 text-emerald-950 border-amber-300 font-bold hover:bg-amber-300'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {apiKey ? 'API設定済' : 'APIキー設定'}
              </button>

              <button
                onClick={handleExportJson}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-950/60 hover:bg-emerald-950 text-emerald-100 border border-emerald-600/40 flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                バックアップ
              </button>

              <button
                onClick={() => backupInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-950/60 hover:bg-emerald-950 text-emerald-100 border border-emerald-600/40 flex items-center gap-1.5 transition"
              >
                <FileUp className="w-3.5 h-3.5" />
                復元
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </div>

          {syncError && (
            <div className="mt-2 bg-rose-900/80 border border-rose-500 text-rose-100 text-xs px-3 py-2 rounded-lg">
              {syncError}
            </div>
          )}

          {/* プレイヤー切り替えバー */}
          <div className="mt-4 pt-3 border-t border-emerald-700/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs text-emerald-200 mr-1 shrink-0 flex items-center gap-1">
                <User className="w-3.5 h-3.5" /> 対象者:
              </span>
              {TARGET_PLAYERS.map((p) => {
                const count = rounds.filter((r) => r.playerId === p.id).length;
                const isSelected = selectedPlayerId === p.id && activeTab !== 'compare';
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedPlayerId(p.id);
                      setSelectedRoundId(null);
                      if (activeTab === 'compare') setActiveTab('dashboard');
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold transition flex items-center gap-1.5 shrink-0 ${
                      isSelected
                        ? 'bg-white text-emerald-900 shadow'
                        : 'bg-emerald-950/50 text-emerald-100 hover:bg-emerald-700/70'
                    }`}
                  >
                    <span>{p.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        isSelected ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-900 text-emerald-300'
                      }`}
                    >
                      {count}R
                    </span>
                  </button>
                );
              })}
            </div>

            <nav className="flex items-center gap-1.5 bg-emerald-950/50 p-1 rounded-xl self-start sm:self-auto">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'dashboard'
                    ? 'bg-white text-emerald-900 shadow-sm font-semibold'
                    : 'text-emerald-100 hover:bg-emerald-800/60'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                個人分析
              </button>
              <button
                onClick={() => setActiveTab('compare')}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'compare'
                    ? 'bg-white text-emerald-900 shadow-sm font-semibold'
                    : 'text-emerald-100 hover:bg-emerald-800/60'
                }`}
              >
                <Users className="w-4 h-4" />
                4名比較
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'history'
                    ? 'bg-white text-emerald-900 shadow-sm font-semibold'
                    : 'text-emerald-100 hover:bg-emerald-800/60'
                }`}
              >
                <ListChecks className="w-4 h-4" />
                履歴 ({playerRoundsDesc.length})
              </button>
              <button
                onClick={() => setActiveTab('import')}
                className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'import'
                    ? 'bg-amber-400 text-emerald-950 shadow-sm font-bold'
                    : 'bg-emerald-700/80 text-white hover:bg-emerald-600'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                画像取込
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="max-w-6xl mx-auto px-4 pt-5 space-y-6">
        {activeTab === 'dashboard' && (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-full ${currentPlayer.bgLight} border ${currentPlayer.border} flex items-center justify-center ${currentPlayer.textDark}`}>
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{currentPlayer.name} 様</h2>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${currentPlayer.bgLight} ${currentPlayer.textDark}`}>
                      {stats ? `${stats.totalRounds}ラウンド集計中` : 'データ未登録'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    PC・スマホどちらから登録してもクラウド経由で全端末にリアルタイム反映されます
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => openManualNewForm(selectedPlayerId)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  手動入力
                </button>
                <button
                  onClick={() => setActiveTab('import')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm flex items-center gap-1.5 transition"
                >
                  <Upload className="w-4 h-4" />
                  スコア画像を読み込む
                </button>
              </div>
            </div>

            {stats ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
                      <span>ベストスコア</span>
                      <Award className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900">
                        {stats.bestRound.totalScore}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600">
                        ({stats.bestRound.diffFromPar >= 0 ? `+${stats.bestRound.diffFromPar}` : stats.bestRound.diffFromPar})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                      {stats.bestRound.date} {stats.bestRound.course}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
                      <span>平均スコア</span>
                      <TrendingDown className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900">{stats.avgTotal}</span>
                      <span className="text-xs text-slate-500">/ R</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      OUT平均 <strong className="text-slate-700">{stats.avgOut}</strong> / IN平均{' '}
                      <strong className="text-slate-700">{stats.avgIn}</strong>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
                      <span>平均パット / ラウンド数</span>
                      <Target className="w-4 h-4 text-sky-600" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900">{stats.avgPutt}</span>
                      <span className="text-xs text-slate-500">パット ({stats.totalRounds}R)</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Par3平均:{' '}
                      <strong className="text-slate-700">
                        {stats.parTypeStats[3].count
                          ? (stats.parTypeStats[3].sum / stats.parTypeStats[3].count).toFixed(2)
                          : '-'}
                      </strong>{' '}
                      / Par4:{' '}
                      <strong className="text-slate-700">
                        {stats.parTypeStats[4].count
                          ? (stats.parTypeStats[4].sum / stats.parTypeStats[4].count).toFixed(2)
                          : '-'}
                      </strong>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-1">
                      <span>バーディ / パー獲得数</span>
                      <Sparkles className="w-4 h-4 text-rose-500" />
                    </div>
                    <div className="flex items-baseline gap-3">
                      <div>
                        <span className="text-2xl font-extrabold text-rose-600">
                          {stats.totalBirdies + stats.totalEagles}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">バーディ</span>
                      </div>
                      <div className="text-slate-300">|</div>
                      <div>
                        <span className="text-2xl font-extrabold text-emerald-600">
                          {stats.totalPars}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">パー</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Par5平均打数:{' '}
                      <strong className="text-slate-700">
                        {stats.parTypeStats[5].count
                          ? (stats.parTypeStats[5].sum / stats.parTypeStats[5].count).toFixed(2)
                          : '-'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {currentPlayer.name} スコア推移グラフ
                        </h3>
                        <p className="text-xs text-slate-500">TOTAL / OUT / IN のラウンド別推移</p>
                      </div>
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.chartData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#64748b' }} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '12px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Line
                            type="monotone"
                            dataKey="TOTAL"
                            stroke={currentPlayer.color}
                            strokeWidth={3}
                            dot={{ r: 5, fill: currentPlayer.color }}
                          />
                          <Line
                            type="monotone"
                            dataKey="OUT"
                            stroke="#0ea5e9"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{ r: 4 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="IN"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{ r: 4 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className="mb-4">
                      <h3 className="text-base font-bold text-slate-900">ホール別スコア分布</h3>
                      <p className="text-xs text-slate-500">通算ホール成績の内訳</p>
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.distributionData}
                          layout="vertical"
                          margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                          <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                          <YAxis
                            dataKey="name"
                            type="category"
                            width={75}
                            tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                          />
                          <Tooltip />
                          <Bar dataKey="count" name="ホール数" radius={[0, 6, 6, 0]}>
                            {stats.distributionData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {activeDetailRound && (
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{activeDetailRound.date}</span>
                          <span>•</span>
                          <span>{currentPlayer.name}</span>
                        </div>
                        <h3 className="text-lg font-bold flex items-center gap-2 mt-0.5">
                          <MapPin className="w-4 h-4 text-amber-400" />
                          {activeDetailRound.course}
                        </h3>
                      </div>

                      <div className="flex items-center gap-3">
                        {playerRoundsDesc.length > 1 && (
                          <select
                            value={activeDetailRound.id}
                            onChange={(e) => setSelectedRoundId(e.target.value)}
                            className="bg-slate-800 text-white text-xs border border-slate-700 rounded-lg px-2.5 py-1.5"
                          >
                            {playerRoundsDesc.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.date} {r.course} ({sumRange(r.scores, 0, 18)})
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="text-right">
                          <div className="text-[10px] text-slate-400 uppercase">TOTAL SCORE</div>
                          <div className="text-2xl font-extrabold text-amber-400 leading-none">
                            {sumRange(activeDetailRound.scores, 0, 18)}
                            <span className="text-xs font-normal text-slate-300 ml-1.5">
                              (OUT {sumRange(activeDetailRound.scores, 0, 9)} / IN{' '}
                              {sumRange(activeDetailRound.scores, 9, 18)})
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-4 overflow-x-auto">
                      <div>
                        <div className="text-xs font-bold text-emerald-800 mb-1.5 flex items-center gap-1.5">
                          <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">OUT</span>
                          <span>1H 〜 9H</span>
                        </div>
                        <table className="w-full min-w-[600px] text-center border-collapse text-sm">
                          <thead>
                            <tr className="bg-slate-100 text-slate-600 text-xs">
                              <th className="border border-slate-200 py-1.5 px-2 w-20">HOLE</th>
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                                <th key={h} className="border border-slate-200 py-1.5 w-11 font-bold">
                                  {h}
                                </th>
                              ))}
                              <th className="border border-slate-200 py-1.5 w-16 bg-slate-200 font-bold">
                                OUT
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-slate-200 py-1.5 font-semibold text-xs text-slate-500 bg-slate-50">
                                PAR
                              </td>
                              {activeDetailRound.par.slice(0, 9).map((p, i) => (
                                <td key={i} className="border border-slate-200 py-1.5 text-slate-600">
                                  {p}
                                </td>
                              ))}
                              <td className="border border-slate-200 py-1.5 font-bold bg-slate-50">
                                {sumRange(activeDetailRound.par, 0, 9)}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-200 py-2 font-bold text-xs text-slate-800 bg-slate-50">
                                SCORE
                              </td>
                              {activeDetailRound.scores.slice(0, 9).map((s, i) => {
                                const badge = getScoreDiffBadge(s, activeDetailRound.par[i]);
                                return (
                                  <td key={i} className="border border-slate-200 py-1.5">
                                    <span
                                      className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm ${badge.bg}`}
                                    >
                                      {s}
                                    </span>
                                  </td>
                                );
                              })}
                              <td className="border border-slate-200 py-2 font-extrabold text-base bg-emerald-50 text-emerald-900">
                                {sumRange(activeDetailRound.scores, 0, 9)}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-200 py-1 font-medium text-xs text-slate-400 bg-slate-50">
                                PUTT
                              </td>
                              {activeDetailRound.putts.slice(0, 9).map((pt, i) => (
                                <td key={i} className="border border-slate-200 py-1 text-xs text-slate-500">
                                  {pt > 0 ? pt : '-'}
                                </td>
                              ))}
                              <td className="border border-slate-200 py-1 text-xs font-semibold text-slate-600 bg-slate-50">
                                {sumRange(activeDetailRound.putts, 0, 9) || '-'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <div className="text-xs font-bold text-amber-800 mb-1.5 flex items-center gap-1.5">
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded">IN</span>
                          <span>10H 〜 18H</span>
                        </div>
                        <table className="w-full min-w-[600px] text-center border-collapse text-sm">
                          <thead>
                            <tr className="bg-slate-100 text-slate-600 text-xs">
                              <th className="border border-slate-200 py-1.5 px-2 w-20">HOLE</th>
                              {[10, 11, 12, 13, 14, 15, 16, 17, 18].map((h) => (
                                <th key={h} className="border border-slate-200 py-1.5 w-11 font-bold">
                                  {h}
                                </th>
                              ))}
                              <th className="border border-slate-200 py-1.5 w-16 bg-slate-200 font-bold">
                                IN
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-slate-200 py-1.5 font-semibold text-xs text-slate-500 bg-slate-50">
                                PAR
                              </td>
                              {activeDetailRound.par.slice(9, 18).map((p, i) => (
                                <td key={i} className="border border-slate-200 py-1.5 text-slate-600">
                                  {p}
                                </td>
                              ))}
                              <td className="border border-slate-200 py-1.5 font-bold bg-slate-50">
                                {sumRange(activeDetailRound.par, 9, 18)}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-200 py-2 font-bold text-xs text-slate-800 bg-slate-50">
                                SCORE
                              </td>
                              {activeDetailRound.scores.slice(9, 18).map((s, i) => {
                                const badge = getScoreDiffBadge(s, activeDetailRound.par[i + 9]);
                                return (
                                  <td key={i} className="border border-slate-200 py-1.5">
                                    <span
                                      className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm ${badge.bg}`}
                                    >
                                      {s}
                                    </span>
                                  </td>
                                );
                              })}
                              <td className="border border-slate-200 py-2 font-extrabold text-base bg-amber-50 text-amber-900">
                                {sumRange(activeDetailRound.scores, 9, 18)}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-200 py-1 font-medium text-xs text-slate-400 bg-slate-50">
                                PUTT
                              </td>
                              {activeDetailRound.putts.slice(9, 18).map((pt, i) => (
                                <td key={i} className="border border-slate-200 py-1 text-xs text-slate-500">
                                  {pt > 0 ? pt : '-'}
                                </td>
                              ))}
                              <td className="border border-slate-200 py-1 text-xs font-semibold text-slate-600 bg-slate-50">
                                {sumRange(activeDetailRound.putts, 9, 18) || '-'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded-full bg-rose-500 inline-block"></span> バーディ
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block"></span> パー
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded-full bg-sky-200 inline-block"></span> ボギー
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded-full bg-indigo-200 inline-block"></span> ダブルボギー
                          </span>
                        </div>
                        {activeDetailRound.memo && (
                          <div className="text-slate-600 bg-slate-100 px-3 py-1 rounded-lg">
                            メモ: {activeDetailRound.memo}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                <p className="text-slate-600 font-medium">
                  「{currentPlayer.name}」様のラウンドデータはまだ登録されていません。
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => setActiveTab('import')}
                    className="px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700"
                  >
                    スコア画像から取り込む
                  </button>
                  <button
                    onClick={() => openManualNewForm(selectedPlayerId)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-200"
                  >
                    手動で入力する
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'compare' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-1">
                <Users className="w-5 h-5 text-emerald-600" />
                4名成績比較（本園・末松・尾籠・尼崎）
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                各メンバーの通算ラウンド数・ベストスコア・平均打数を比較できます
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {comparisonStats.playerCards.map((pc) => (
                  <div
                    key={pc.id}
                    onClick={() => {
                      setSelectedPlayerId(pc.id);
                      setActiveTab('dashboard');
                    }}
                    className={`rounded-2xl border ${pc.border} ${pc.bgLight} p-4 cursor-pointer hover:shadow-md transition`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-base text-slate-900">{pc.name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${pc.badge}`}>
                        {pc.count}R
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                      <div>
                        <div className="text-[11px] text-slate-500">ベスト</div>
                        <div className="text-2xl font-extrabold text-slate-900">{pc.best}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">平均スコア</div>
                        <div className="text-2xl font-extrabold text-slate-900">{pc.avg}</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-2 flex justify-between">
                      <span>OUT {pc.avgOut} / IN {pc.avgIn}</span>
                      <span>バーディ {pc.birdies}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {comparisonStats.trendData.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">4名スコア推移比較</h3>
                <p className="text-xs text-slate-500 mb-4">ラウンド日ごとのトータルスコア比較</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={comparisonStats.trendData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      {TARGET_PLAYERS.map((p) => (
                        <Line
                          key={p.id}
                          type="monotone"
                          dataKey={p.name}
                          stroke={p.color}
                          strokeWidth={3}
                          connectNulls
                          dot={{ r: 5, fill: p.color }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h3 className="text-base font-bold text-slate-900 mb-3">ラウンド別スコア対照表</h3>
              <table className="w-full min-w-[640px] text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-xs">
                    <th className="border border-slate-200 py-2 px-3 text-left">プレー日 / ゴルフ場</th>
                    {TARGET_PLAYERS.map((p) => (
                      <th key={p.id} className="border border-slate-200 py-2 px-3 text-center">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonStats.sessions.map((s) => {
                    const validTotals = Object.values(s.scoresByPlayer).map((v) => v.total);
                    const minTotal = validTotals.length > 1 ? Math.min(...validTotals) : null;

                    return (
                      <tr key={s.key} className="hover:bg-slate-50">
                        <td className="border border-slate-200 py-2.5 px-3">
                          <div className="text-xs text-slate-500">{s.date}</div>
                          <div className="font-bold text-slate-900">{s.course}</div>
                        </td>
                        {TARGET_PLAYERS.map((p) => {
                          const data = s.scoresByPlayer[p.id];
                          if (!data) {
                            return (
                              <td
                                key={p.id}
                                className="border border-slate-200 py-2.5 px-3 text-center text-slate-300"
                              >
                                -
                              </td>
                            );
                          }
                          const isTop = minTotal !== null && data.total === minTotal;
                          return (
                            <td
                              key={p.id}
                              className={`border border-slate-200 py-2.5 px-3 text-center ${
                                isTop ? 'bg-amber-50/70' : ''
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1">
                                {isTop && <Trophy className="w-3.5 h-3.5 text-amber-500" />}
                                <span className="text-lg font-extrabold text-slate-900">
                                  {data.total}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                ({data.out} / {data.in})
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {currentPlayer.name} ラウンド履歴一覧（{playerRoundsDesc.length}件）
              </h2>
              <button
                onClick={() => openManualNewForm(selectedPlayerId)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                新しいスコアを手動追加
              </button>
            </div>

            {editingRound && (
              <div className="bg-white rounded-2xl border-2 border-emerald-500 p-5 shadow-md space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-emerald-900 flex items-center gap-2">
                    <Edit3 className="w-4 h-4" />
                    スコア編集（{editingRound.playerName}）
                  </h3>
                  <button
                    onClick={() => setEditingRound(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">対象者</label>
                    <select
                      value={editingRound.playerId}
                      onChange={(e) =>
                        setEditingRound({ ...editingRound, playerId: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      {TARGET_PLAYERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">プレー日</label>
                    <input
                      type="date"
                      value={editingRound.date}
                      onChange={(e) => setEditingRound({ ...editingRound, date: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">ゴルフ場名</label>
                    <input
                      type="text"
                      value={editingRound.course}
                      onChange={(e) => setEditingRound({ ...editingRound, course: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">メモ</label>
                    <input
                      type="text"
                      value={editingRound.memo || ''}
                      onChange={(e) => setEditingRound({ ...editingRound, memo: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-center text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border p-1">HOLE</th>
                        {Array.from({ length: 18 }, (_, i) => (
                          <th key={i} className="border p-1">
                            {i + 1}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border p-1 font-bold bg-slate-50">PAR</td>
                        {editingRound.par.map((v, i) => (
                          <td key={i} className="border p-0.5">
                            <input
                              type="number"
                              min="3"
                              max="6"
                              value={v}
                              onChange={(e) => {
                                const next = [...editingRound.par];
                                next[i] = Number(e.target.value) || 4;
                                setEditingRound({ ...editingRound, par: next });
                              }}
                              className="w-9 text-center py-1 border rounded"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border p-1 font-bold bg-emerald-50 text-emerald-900">SCORE</td>
                        {editingRound.scores.map((v, i) => (
                          <td key={i} className="border p-0.5">
                            <input
                              type="number"
                              min="1"
                              max="20"
                              value={v}
                              onChange={(e) => {
                                const next = [...editingRound.scores];
                                next[i] = Number(e.target.value) || 1;
                                setEditingRound({ ...editingRound, scores: next });
                              }}
                              className="w-9 text-center py-1 border border-emerald-300 font-bold rounded"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border p-1 font-bold bg-slate-50">PUTT</td>
                        {editingRound.putts.map((v, i) => (
                          <td key={i} className="border p-0.5">
                            <input
                              type="number"
                              min="0"
                              max="10"
                              value={v}
                              onChange={(e) => {
                                const next = [...editingRound.putts];
                                next[i] = Number(e.target.value) || 0;
                                setEditingRound({ ...editingRound, putts: next });
                              }}
                              className="w-9 text-center py-1 border rounded text-slate-600"
                            />
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setEditingRound(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    キャンセル
                  </button>
                  <button
                    onClick={saveEditedRound}
                    className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1"
                  >
                    <Check className="w-4 h-4" />
                    変更を保存
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {playerRoundsDesc.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  履歴がまだありません。
                </div>
              ) : (
                playerRoundsDesc.map((r) => {
                  const out = sumRange(r.scores, 0, 9);
                  const inn = sumRange(r.scores, 9, 18);
                  const tot = out + inn;
                  const parTot = sumRange(r.par, 0, 18);
                  const diff = tot - parTot;

                  return (
                    <div
                      key={r.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-emerald-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                            {r.date}
                          </span>
                          <span>•</span>
                          <span>PAR {parTot}</span>
                        </div>
                        <div className="text-base font-bold text-slate-900">{r.course}</div>
                        {r.memo && <div className="text-xs text-slate-500">{r.memo}</div>}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-5">
                        <div className="flex items-center gap-4 text-center">
                          <div>
                            <div className="text-[10px] text-slate-400">OUT</div>
                            <div className="text-base font-bold text-slate-700">{out}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">IN</div>
                            <div className="text-base font-bold text-slate-700">{inn}</div>
                          </div>
                          <div className="bg-slate-900 text-white px-3.5 py-1.5 rounded-xl">
                            <div className="text-[10px] text-slate-400">TOTAL</div>
                            <div className="text-xl font-extrabold text-amber-400 leading-tight">
                              {tot}{' '}
                              <span className="text-xs font-normal text-slate-300">
                                ({diff >= 0 ? `+${diff}` : diff})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setSelectedRoundId(r.id);
                              setActiveTab('dashboard');
                            }}
                            title="スコアカードを見る"
                            className="p-2 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setEditingRound({ ...r })}
                            title="編集"
                            className="p-2 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteRound(r.id)}
                            title="削除"
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'import' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  スコアシート画像から4名同時AI取り込み
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  スコアシート画像をアップロードすると、画像内の「本園亮一・末松正人・尾籠辰一・尼崎」の行を全員分まとめて自動抽出し、クラウドへ同期登録します。
                </p>
              </div>
              <button
                onClick={() => openManualNewForm(selectedPlayerId)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5 self-start"
              >
                <Plus className="w-4 h-4" />
                画像なしで手動入力
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50 rounded-2xl p-8 text-center cursor-pointer transition"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-800">
                クリックしてスコア表の画像を選択（またはタップして写真を選択）
              </div>
              <div className="text-xs text-slate-500 mt-1">
                PNG / JPG / WebP 対応 • 対象メンバー全員の行を同時に自動認識します
              </div>
            </div>

            {isAnalyzing && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex items-center justify-center gap-3 text-emerald-900">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span className="text-sm font-semibold">
                  AIがスコアシートを解析し、対象メンバー（本園・末松・尾籠・尼崎）のスコアを抽出しています...
                </span>
              </div>
            )}

            {analyzeError && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800 text-sm">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">AI読み取り結果</div>
                    <div className="text-xs mt-0.5">{analyzeError}</div>
                  </div>
                </div>
                {!apiKey && (
                  <button
                    onClick={() => {
                      setTempApiKey('');
                      setShowApiModal(true);
                    }}
                    className="px-3 py-1.5 bg-rose-600 text-white text-xs font-bold rounded-lg shrink-0"
                  >
                    APIキーを設定する
                  </button>
                )}
              </div>
            )}

            {imagePreview && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-600">アップロード画像プレビュー</div>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 max-h-64 flex items-center justify-center">
                  <img
                    src={imagePreview}
                    alt="アップロードされたスコアシート"
                    className="max-h-64 object-contain"
                  />
                </div>
              </div>
            )}

            {extractedDrafts && extractedDrafts.length > 0 && (
              <div className="border-2 border-emerald-500 rounded-2xl p-5 bg-emerald-50/20 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
                    <Check className="w-5 h-5 text-emerald-600" />
                    <span>抽出結果の確認・修正（{extractedDrafts.length}名分検出）</span>
                  </div>
                  <button
                    onClick={addPlayerToDraft}
                    className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold rounded-lg flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    メンバー行を追加
                  </button>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-500">共通ラウンド情報</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">プレー日</label>
                      <input
                        type="date"
                        value={extractedDrafts[0].date}
                        onChange={(e) => updateAllDraftsShared('date', e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">ゴルフ場名</label>
                      <input
                        type="text"
                        placeholder="例：若木ゴルフ倶楽部"
                        value={extractedDrafts[0].course}
                        onChange={(e) => updateAllDraftsShared('course', e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto pt-1">
                    <table className="w-full min-w-[700px] text-center text-xs border-collapse bg-white">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700">
                          <th className="border p-1.5 w-20">HOLE</th>
                          {Array.from({ length: 9 }, (_, i) => (
                            <th key={i} className="border p-1.5">{i + 1}</th>
                          ))}
                          <th className="border p-1.5 bg-slate-200 font-bold">OUT</th>
                          {Array.from({ length: 9 }, (_, i) => (
                            <th key={i + 9} className="border p-1.5">{i + 10}</th>
                          ))}
                          <th className="border p-1.5 bg-slate-200 font-bold">IN</th>
                          <th className="border p-1.5 bg-slate-800 text-white font-bold">TOT</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border p-1 font-bold bg-slate-50">PAR</td>
                          {extractedDrafts[0].par.slice(0, 9).map((v, i) => (
                            <td key={i} className="border p-0.5">
                              <input
                                type="number"
                                min="3"
                                max="6"
                                value={v}
                                onChange={(e) => updateAllDraftsParHole(i, e.target.value)}
                                className="w-8 text-center py-1 border rounded"
                              />
                            </td>
                          ))}
                          <td className="border p-1 font-bold bg-slate-50">
                            {sumRange(extractedDrafts[0].par, 0, 9)}
                          </td>
                          {extractedDrafts[0].par.slice(9, 18).map((v, i) => (
                            <td key={i + 9} className="border p-0.5">
                              <input
                                type="number"
                                min="3"
                                max="6"
                                value={v}
                                onChange={(e) => updateAllDraftsParHole(i + 9, e.target.value)}
                                className="w-8 text-center py-1 border rounded"
                              />
                            </td>
                          ))}
                          <td className="border p-1 font-bold bg-slate-50">
                            {sumRange(extractedDrafts[0].par, 9, 18)}
                          </td>
                          <td className="border p-1 font-bold bg-slate-100">
                            {sumRange(extractedDrafts[0].par, 0, 18)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {extractedDrafts.map((draft) => {
                  const tp = TARGET_PLAYERS.find((p) => p.id === draft.playerId) || TARGET_PLAYERS[0];
                  return (
                    <div
                      key={draft.tempId}
                      className={`bg-white p-4 rounded-xl border-2 transition space-y-3 ${
                        draft.included ? tp.border : 'border-slate-200 opacity-55'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.included}
                              onChange={(e) =>
                                updateDraftPlayerField(draft.tempId, 'included', e.target.checked)
                              }
                              className="w-4 h-4 accent-emerald-600"
                            />
                            <span className="text-xs font-bold text-slate-700">登録対象</span>
                          </label>
                          <select
                            value={draft.playerId}
                            onChange={(e) =>
                              updateDraftPlayerField(draft.tempId, 'playerId', e.target.value)
                            }
                            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-bold text-slate-900"
                          >
                            {TARGET_PLAYERS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="text-sm font-extrabold text-slate-900">
                          OUT {sumRange(draft.scores, 0, 9)} / IN {sumRange(draft.scores, 9, 18)} /{' '}
                          <span className="text-emerald-700 text-base">
                            TOTAL {sumRange(draft.scores, 0, 18)}
                          </span>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-center text-xs border-collapse bg-white">
                          <tbody>
                            <tr>
                              <td className="border p-1 font-bold bg-emerald-50 text-emerald-900 w-20">
                                SCORE
                              </td>
                              {draft.scores.slice(0, 9).map((v, i) => (
                                <td key={i} className="border p-0.5">
                                  <input
                                    type="number"
                                    min="1"
                                    max="20"
                                    value={v}
                                    onChange={(e) =>
                                      updateDraftPlayerHole(draft.tempId, 'scores', i, e.target.value)
                                    }
                                    className="w-8 text-center py-1 border border-emerald-400 font-bold text-emerald-950 rounded"
                                  />
                                </td>
                              ))}
                              <td className="border p-1 font-extrabold bg-emerald-100 text-emerald-900 w-12">
                                {sumRange(draft.scores, 0, 9)}
                              </td>
                              {draft.scores.slice(9, 18).map((v, i) => (
                                <td key={i + 9} className="border p-0.5">
                                  <input
                                    type="number"
                                    min="1"
                                    max="20"
                                    value={v}
                                    onChange={(e) =>
                                      updateDraftPlayerHole(draft.tempId, 'scores', i + 9, e.target.value)
                                    }
                                    className="w-8 text-center py-1 border border-emerald-400 font-bold text-emerald-950 rounded"
                                  />
                                </td>
                              ))}
                              <td className="border p-1 font-extrabold bg-amber-100 text-amber-900 w-12">
                                {sumRange(draft.scores, 9, 18)}
                              </td>
                              <td className="border p-1 font-extrabold bg-slate-900 text-amber-400 w-12">
                                {sumRange(draft.scores, 0, 18)}
                              </td>
                            </tr>
                            <tr>
                              <td className="border p-1 font-bold bg-slate-50 text-slate-500">PUTT</td>
                              {draft.putts.slice(0, 9).map((v, i) => (
                                <td key={i} className="border p-0.5">
                                  <input
                                    type="number"
                                    min="0"
                                    max="10"
                                    value={v}
                                    onChange={(e) =>
                                      updateDraftPlayerHole(draft.tempId, 'putts', i, e.target.value)
                                    }
                                    className="w-8 text-center py-1 border rounded text-slate-600"
                                  />
                                </td>
                              ))}
                              <td className="border p-1 font-semibold bg-slate-50">
                                {sumRange(draft.putts, 0, 9)}
                              </td>
                              {draft.putts.slice(9, 18).map((v, i) => (
                                <td key={i + 9} className="border p-0.5">
                                  <input
                                    type="number"
                                    min="0"
                                    max="10"
                                    value={v}
                                    onChange={(e) =>
                                      updateDraftPlayerHole(draft.tempId, 'putts', i + 9, e.target.value)
                                    }
                                    className="w-8 text-center py-1 border rounded text-slate-600"
                                  />
                                </td>
                              ))}
                              <td className="border p-1 font-semibold bg-slate-50">
                                {sumRange(draft.putts, 9, 18)}
                              </td>
                              <td className="border p-1 font-bold bg-slate-100">
                                {sumRange(draft.putts, 0, 18)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => {
                      setExtractedDrafts(null);
                      setImagePreview(null);
                    }}
                    className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-xl"
                  >
                    破棄する
                  </button>
                  <button
                    onClick={saveExtractedDrafts}
                    className="px-6 py-2.5 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    チェックしたメンバーのスコアをクラウドへ一括登録する
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
