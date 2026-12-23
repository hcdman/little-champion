"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Award, BookOpen, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Coins, Gift, ImagePlus, LayoutDashboard, LogOut, MessageCircle, Plus, ShieldCheck, SlidersHorizontal, Sparkles, Target, TrendingUp, X } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase/client";
import { AuthPanel } from "./components/auth-panel";

type Tab = "Tổng quan" | "Nhiệm vụ" | "Nhật ký" | "Lịch sử" | "Quà thưởng" | "Thiết lập";
type Entry = { id: number | string; title: string; detail: string; kind: "Nhiệm vụ" | "Điểm kiểm tra" | "Nhật ký"; date: string; xp: number; coins: number; status: "pending" | "approved" | "rejected"; sourceTable?: "quest_submissions" | "school_records" | "daily_logs"; questId?: string; comment?: string; evidencePath?: string; evidenceUrl?: string };
type Quest = { title: string; meta: string; xp: number; coins: number; icon: string; color: string; done: boolean; id?: string; category?: string };
type Reward = { id: string; title: string; description: string; cost: number; emoji: string; status: "pending" | "approved" | "rejected"; createdBy: "parent" | "child" };

const initialEntries: Entry[] = [
  { id: 1, title: "Ôn tập Toán: phương trình", detail: "Hoàn thành 12 bài tập · 35 phút", kind: "Nhiệm vụ", date: "Hôm nay, 16:42", xp: 15, coins: 10, status: "pending" },
  { id: 2, title: "Bài kiểm tra tiếng Anh", detail: "9 / 10 · Unit 6", kind: "Điểm kiểm tra", date: "Hôm nay, 15:10", xp: 20, coins: 30, status: "pending" },
  { id: 3, title: "Đọc sách 20 phút", detail: "Nhà giả kim · trang 54–72", kind: "Nhiệm vụ", date: "Hôm qua, 20:15", xp: 10, coins: 8, status: "approved" },
  { id: 4, title: "Phụ dọn bàn ăn", detail: "Chủ động giúp gia đình sau bữa tối", kind: "Nhiệm vụ", date: "Hôm qua, 19:30", xp: 8, coins: 5, status: "approved" },
];

const quests = [
  { title: "Ôn tập Toán", meta: "Đại số · 30 phút", xp: 15, coins: 10, icon: "∑", color: "violet", done: true },
  { title: "Đọc sách", meta: "Tự chọn · 20 phút", xp: 10, coins: 8, icon: "Aa", color: "blue", done: false },
  { title: "Giúp việc nhà", meta: "Chọn một việc phù hợp", xp: 8, coins: 5, icon: "⌂", color: "orange", done: false },
];
const starterRewards: Reward[] = [
  { id: "snack", title: "Món ăn yêu thích", description: "Con chọn món cho bữa tối cuối tuần", cost: 80, emoji: "🍜", status: "approved", createdBy: "parent" },
  { id: "outing", title: "Một buổi đi chơi", description: "Cả nhà cùng chọn địa điểm", cost: 180, emoji: "🗺️", status: "approved", createdBy: "parent" },
  { id: "book", title: "Sách mới", description: "Chọn một cuốn con muốn đọc", cost: 120, emoji: "📚", status: "approved", createdBy: "parent" },
];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [accountRole, setAccountRole] = useState<"parent" | "child" | null>(null);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [childId, setChildId] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState("Gia đình anh Hoài");
  const [userDisplayName, setUserDisplayName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [ledgerXp, setLedgerXp] = useState(0);
  const [ledgerCoins, setLedgerCoins] = useState(0);
  const [rewards, setRewards] = useState<Reward[]>(starterRewards);
  const [redemptionRequests, setRedemptionRequests] = useState<Record<string, "pending" | "approved" | "rejected">>({});
  const [redemptionIds, setRedemptionIds] = useState<Record<string, string>>({});
  const [scoreReward9, setScoreReward9] = useState("30");
  const [scoreReward10, setScoreReward10] = useState("50");
  const [savingScoreRules, setSavingScoreRules] = useState(false);
  const [formRewardCost, setFormRewardCost] = useState("100");
  const [evidenceName, setEvidenceName] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [journalComments, setJournalComments] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("Tổng quan");
  const [role, setRole] = useState<"child" | "parent">("child");
  const [entries, setEntries] = useState(initialEntries);
  const [modal, setModal] = useState<"journal" | "score" | "quest" | "createQuest" | "createReward" | null>(null);
  const [questItems, setQuestItems] = useState<Quest[]>(quests);
  const [toast, setToast] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formDetail, setFormDetail] = useState("");
  const [formScore, setFormScore] = useState("9");
  const [formXp, setFormXp] = useState("10");
  const [formCoins, setFormCoins] = useState("5");
  const [storageReady, setStorageReady] = useState(false);
  const knownStatuses = useRef<Record<string, Entry["status"]>>({});
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setAuthReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); setAuthReady(true); });
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) { setAccountRole(null); setFamilyId(null); setChildId(null); setProfileReady(false); return; }
    const currentUser = user;
    setProfileReady(false);
    let cancelled = false;
    async function loadFamilyData() {
      const { data: profile, error: profileError } = await supabase.from("profiles").select("family_id, display_name, role").eq("id", currentUser.id).single();
      if (cancelled) return;
      if (profileError || !profile) { showToast(profileError?.message ?? "Không tìm thấy hồ sơ gia đình."); setProfileReady(true); return; }
      setAccountRole(profile.role); setRole(profile.role); setFamilyId(profile.family_id); setUserDisplayName(profile.display_name);
      const [{ data: family }, { data: children }, { data: questsData }, { data: submissions }, { data: scores }, { data: journals }, { data: transactions }, { data: rewardData }, { data: redemptionData }] = await Promise.all([
        supabase.from("families").select("name, child_join_code, score_reward_9_coins, score_reward_10_coins").eq("id", profile.family_id).single(),
        supabase.from("children").select("id, display_name, grade").eq("family_id", profile.family_id).order("created_at").limit(1),
        supabase.from("quests").select("id,title,description,category,xp_reward,coin_reward,active").eq("family_id", profile.family_id).eq("active", true).order("created_at", { ascending: false }),
        supabase.from("quest_submissions").select("id,title,note,status,quest_id,submitted_at,evidence_path,quests(xp_reward,coin_reward)").eq("family_id", profile.family_id).order("submitted_at", { ascending: false }),
        supabase.from("school_records").select("id,subject,score,note,status,submitted_at,evidence_path").eq("family_id", profile.family_id).order("submitted_at", { ascending: false }),
        supabase.from("daily_logs").select("id,log_date,learned,helped,created_at,status,feedback,evidence_path").eq("family_id", profile.family_id).order("created_at", { ascending: false }),
        supabase.from("transactions").select("xp_delta,coin_delta").eq("family_id", profile.family_id),
        supabase.from("rewards").select("id,title,description,cost_coins,status,active").eq("family_id", profile.family_id).eq("active", true).order("created_at", { ascending: false }),
        supabase.from("reward_redemptions").select("id,reward_id,status").eq("family_id", profile.family_id).order("requested_at", { ascending: false }),
      ]);
      if (cancelled) return;
      const child = children?.[0]; setChildId(child?.id ?? null);
      setFamilyName(family?.name ?? "Gia đình"); setJoinCode(profile.role === "parent" ? family?.child_join_code ?? "" : "");
      setScoreReward9(String(family?.score_reward_9_coins ?? 30)); setScoreReward10(String(family?.score_reward_10_coins ?? 50));
      if (rewardData) setRewards(rewardData.map((r: any) => ({ id: r.id, title: r.title, description: r.description, cost: r.cost_coins, emoji: /món ăn/i.test(r.title) ? "🍜" : /chơi/i.test(r.title) ? "🗺️" : /sách/i.test(r.title) ? "📚" : "🎁", status: r.status, createdBy: "parent" as const })));
      if (redemptionData) {
        const latest: Record<string, "pending" | "approved" | "rejected"> = {};
        const ids: Record<string, string> = {};
        redemptionData.forEach((r: any) => { if (!latest[r.reward_id]) { latest[r.reward_id] = r.status; ids[r.reward_id] = r.id; } });
        setRedemptionRequests(latest); setRedemptionIds(ids);
      }
      if (questsData) {
        const submittedQuestIds = new Set((submissions ?? []).filter((s: any) => s.status !== "rejected" && s.quest_id).map((s: any) => s.quest_id));
        setQuestItems(questsData.map((q: any) => ({ id: q.id, title: q.title, meta: q.description || "Nhiệm vụ gia đình", xp: q.xp_reward, coins: q.coin_reward, category: q.category, icon: q.category === "study" ? "∑" : q.category === "family" ? "⌂" : "✦", color: q.category === "study" ? "blue" : q.category === "family" ? "orange" : "violet", done: submittedQuestIds.has(q.id) })));
      }
      const getEvidenceUrl = async (path?: string | null) => {
        if (!path) return undefined;
        const { data } = await supabase.storage.from("little-champion-evidence").createSignedUrl(path, 3600);
        return data?.signedUrl;
      };
      const [journalEntries, questEntries, scoreEntries] = await Promise.all([
        Promise.all((journals ?? []).map(async (j: any) => ({ id: j.id, title: j.learned || "Nhật ký hôm nay", detail: j.helped, kind: "Nhật ký" as const, date: j.log_date, xp: 0, coins: 0, status: j.status, sourceTable: "daily_logs" as const, comment: j.feedback, evidencePath: j.evidence_path ?? undefined, evidenceUrl: await getEvidenceUrl(j.evidence_path) }))),
        Promise.all((submissions ?? []).map(async (s: any) => ({ id: s.id, title: s.title, detail: s.note, kind: "Nhiệm vụ" as const, date: new Date(s.submitted_at).toLocaleString("vi-VN"), xp: s.quests?.xp_reward ?? 10, coins: s.quests?.coin_reward ?? 5, status: s.status, sourceTable: "quest_submissions" as const, questId: s.quest_id ?? undefined, evidencePath: s.evidence_path ?? undefined, evidenceUrl: await getEvidenceUrl(s.evidence_path) }))),
        Promise.all((scores ?? []).map(async (s: any) => ({ id: s.id, title: `${s.subject} · ${s.score}/10`, detail: s.note, kind: "Điểm kiểm tra" as const, date: new Date(s.submitted_at).toLocaleString("vi-VN"), xp: Number(s.score) >= 9 ? 20 : 10, coins: Number(s.score) >= 10 ? Number(family?.score_reward_10_coins ?? 50) : Number(s.score) >= 9 ? Number(family?.score_reward_9_coins ?? 30) : 10, status: s.status, sourceTable: "school_records" as const, evidencePath: s.evidence_path ?? undefined, evidenceUrl: await getEvidenceUrl(s.evidence_path) }))),
      ]);
      const loadedEntries: Entry[] = [...questEntries, ...scoreEntries, ...journalEntries].sort((a,b) => String(b.id).localeCompare(String(a.id)));
      setEntries(loadedEntries); setLedgerXp((transactions ?? []).reduce((n: number, t: any) => n + t.xp_delta, 0)); setLedgerCoins((transactions ?? []).reduce((n: number, t: any) => n + t.coin_delta, 0));
      setProfileReady(true);
    }
    loadFamilyData();
    return () => { cancelled = true; };
  }, [user]);
  // Keep an already-open child screen in sync when a parent reviews an entry on another device.
  useEffect(() => {
    if (!user || accountRole !== "child" || !familyId || !profileReady) return;
    let active = true;
    const refreshReviews = async () => {
      const [{ data: submissions }, { data: scores }, { data: journals }, { data: transactions }] = await Promise.all([
        supabase.from("quest_submissions").select("id,status").eq("family_id", familyId),
        supabase.from("school_records").select("id,status").eq("family_id", familyId),
        supabase.from("daily_logs").select("id,status,feedback").eq("family_id", familyId),
        supabase.from("transactions").select("xp_delta,coin_delta").eq("family_id", familyId),
      ]);
      if (!active) return;
      const statuses = new Map<string, { status: Entry["status"]; comment?: string }>();
      for (const row of [...(submissions ?? []), ...(scores ?? []), ...(journals ?? [])] as any[]) statuses.set(String(row.id), { status: row.status, comment: row.feedback ?? undefined });
      const newlyReviewed = entriesRef.current.find(entry => knownStatuses.current[String(entry.id)] === "pending" && statuses.get(String(entry.id))?.status !== undefined && statuses.get(String(entry.id))?.status !== "pending");
      const reviewedStatus = newlyReviewed ? statuses.get(String(newlyReviewed.id))?.status : undefined;
      for (const [id, latest] of statuses) knownStatuses.current[id] = latest.status;
      setEntries(current => current.map(entry => {
        const latest = statuses.get(String(entry.id));
        if (!latest) return entry;
        return entry.status === latest.status && (!latest.comment || latest.comment === entry.comment) ? entry : { ...entry, status: latest.status, comment: latest.comment ?? entry.comment };
      }));
      const ledger = transactions ?? [];
      setLedgerXp(ledger.reduce((sum: number, row: any) => sum + row.xp_delta, 0));
      setLedgerCoins(ledger.reduce((sum: number, row: any) => sum + row.coin_delta, 0));
      if (newlyReviewed && reviewedStatus) showToast(reviewedStatus === "approved" ? `Đã duyệt “${newlyReviewed.title}”! Phần thưởng đã được cập nhật.` : `“${newlyReviewed.title}” cần bổ sung thông tin.`);
    };
    void refreshReviews();
    const timer = window.setInterval(refreshReviews, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user, accountRole, familyId, profileReady]);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("little-champion-demo-v1");
      if (saved) {
        const data = JSON.parse(saved) as { entries?: Entry[]; quests?: Quest[] };
        if (Array.isArray(data.entries)) setEntries(data.entries);
        if (Array.isArray(data.quests)) setQuestItems(data.quests);
      }
    } catch {
      window.localStorage.removeItem("little-champion-demo-v1");
    } finally {
      setStorageReady(true);
    }
  }, []);
  useEffect(() => {
    if (!storageReady || user) return;
    try {
      window.localStorage.setItem("little-champion-demo-v1", JSON.stringify({ entries, quests: questItems }));
    } catch {
      showToast("Không thể lưu thay đổi trong trình duyệt này.");
    }
  }, [entries, questItems, storageReady, user]);
  const approved = entries.filter(e => e.status === "approved");
  const pending = entries.filter(e => e.status === "pending" && e.kind !== "Nhật ký");
  const journalEntries = entries.filter(e => e.kind === "Nhật ký");
  const xp = accountRole ? ledgerXp : 245 + approved.reduce((sum, e) => sum + e.xp, 0) - 18;
  const coins = accountRole ? ledgerCoins : 128 + approved.reduce((sum, e) => sum + e.coins, 0) - 13;
  const levelNumber = Math.floor(Math.max(0, xp) / 100) + 1;
  const nextLevelXp = levelNumber * 100;
  const levelProgress = Math.max(0, Math.min(100, ((xp % 100) / 100) * 100));
  const coinsToReward = Math.max(0, 200 - coins);
  const showToast = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };
  const submitEntry = async (kind: Entry["kind"]) => {
    const selectedQuest = kind === "Nhiệm vụ" ? questItems.find(q => q.title === formTitle) : undefined;
    const scoreCoins = Number(formScore) >= 10 ? Number(scoreReward10) : Number(formScore) >= 9 ? Number(scoreReward9) : 10;
    const title = kind === "Điểm kiểm tra" ? `${formTitle || "Bài kiểm tra"} · ${formScore}/10` : formTitle || (kind === "Nhật ký" ? "Ghi chú hôm nay" : "Nhiệm vụ mới");
    const entry: Entry = { id: Date.now(), title, detail: `${formDetail || (kind === "Nhật ký" ? "" : "Chờ phụ huynh xem và phản hồi")}${evidenceName ? ` · Ảnh: ${evidenceName}` : ""}`, kind, date: "Vừa xong", xp: kind === "Điểm kiểm tra" ? 20 : selectedQuest?.xp ?? 10, coins: kind === "Điểm kiểm tra" ? scoreCoins : selectedQuest?.coins ?? 8, status: "pending" };
    if (user && familyId) {
      if (accountRole !== "child" || !childId) { showToast("Hãy đăng nhập bằng tài khoản Tùng Dương để gửi hoạt động."); return; }
      let evidencePath: string | null = null;
      if (evidenceFile) {
        if (evidenceFile.size > 8 * 1024 * 1024) { showToast("Ảnh minh chứng cần nhỏ hơn 8 MB."); return; }
        const extension = evidenceFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        evidencePath = `${familyId}/${childId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("little-champion-evidence").upload(evidencePath, evidenceFile, { contentType: evidenceFile.type, upsert: false });
        if (uploadError) { showToast(uploadError.message); return; }
        const { data: signed } = await supabase.storage.from("little-champion-evidence").createSignedUrl(evidencePath, 3600);
        entry.evidencePath = evidencePath; entry.evidenceUrl = signed?.signedUrl;
      }
      if (kind === "Nhiệm vụ") {
        const { data, error } = await supabase.from("quest_submissions").insert({ family_id: familyId, child_id: childId, quest_id: selectedQuest?.id ?? null, title: formTitle || "Hoạt động tự chọn", note: formDetail, evidence_path: evidencePath }).select("id").single();
        if (error) { showToast(error.message); return; } entry.id = data.id; entry.sourceTable = "quest_submissions"; entry.questId = selectedQuest?.id;
      } else if (kind === "Điểm kiểm tra") {
        const { data, error } = await supabase.from("school_records").insert({ family_id: familyId, child_id: childId, subject: formTitle || "Bài kiểm tra", score: Number(formScore), note: formDetail, evidence_path: evidencePath }).select("id").single();
        if (error) { showToast(error.message); return; } entry.id = data.id; entry.sourceTable = "school_records";
      } else {
        const { data, error } = await supabase.from("daily_logs").upsert({ family_id: familyId, child_id: childId, learned: formTitle, helped: formDetail, status: "pending", feedback: "", reviewed_at: null, reviewed_by: null, evidence_path: evidencePath }, { onConflict: "child_id,log_date" }).select("id").single();
        if (error) { showToast(error.message); return; }
        entry.id = data.id; entry.sourceTable = "daily_logs"; entry.evidencePath = evidencePath ?? undefined;
      }
    }
    setEntries([entry, ...entries]);
    if (selectedQuest) setQuestItems(questItems.map(q => q.title === selectedQuest.title ? { ...q, done: true } : q));
    setModal(null); setFormTitle(""); setFormDetail(""); setEvidenceName(""); setEvidenceFile(null); showToast("Đã gửi! Phụ huynh sẽ xem và phản hồi sớm.");
  };
  const saveScoreRules = async () => {
    if (accountRole !== "parent" || !familyId) { showToast("Chỉ Anh Hoài có thể đổi luật thưởng."); return; }
    const reward9 = Number(scoreReward9); const reward10 = Number(scoreReward10);
    if (!Number.isInteger(reward9) || !Number.isInteger(reward10) || reward9 < 0 || reward10 < 0 || reward9 > 100000 || reward10 > 100000) {
      showToast("Mức xu cần là số nguyên từ 0 đến 100.000."); return;
    }
    setSavingScoreRules(true);
    const { error } = await supabase.from("families").update({ score_reward_9_coins: reward9, score_reward_10_coins: reward10 }).eq("id", familyId);
    setSavingScoreRules(false);
    if (error) { showToast(error.message); return; }
    showToast("Đã lưu luật thưởng điểm cho gia đình.");
  };
  const createQuest = async () => {
    if (!formTitle.trim()) { showToast("Hãy nhập tên nhiệm vụ trước nhé."); return; }
    const created: Quest = { title: formTitle.trim(), meta: formDetail.trim() || "Nhiệm vụ mới từ Anh Hoài", xp: Number(formXp) || 0, coins: Number(formCoins) || 0, icon: "✦", color: "violet", done: false, category: "growth" };
    if (user && familyId) {
      if (accountRole !== "parent") { showToast("Chỉ phụ huynh có thể tạo nhiệm vụ."); return; }
      const { data, error } = await supabase.from("quests").insert({ family_id: familyId, child_id: childId, title: created.title, description: created.meta, category: created.category, xp_reward: created.xp, coin_reward: created.coins }).select("id").single();
      if (error) { showToast(error.message); return; } created.id = data.id;
    }
    setQuestItems([created, ...questItems]);
    setModal(null); setFormTitle(""); setFormDetail(""); showToast("Đã tạo nhiệm vụ cho Tùng Dương.");
  };
  const createReward = async () => {
    if (!formTitle.trim()) { showToast("Hãy nhập tên phần thưởng."); return; }
    const isParent = role === "parent";
    const reward: Reward = { id: `reward-${Date.now()}`, title: formTitle.trim(), description: formDetail.trim() || "Phần thưởng do gia đình chọn", cost: Math.max(1, Number(formRewardCost) || 1), emoji: "🎁", status: isParent ? "approved" : "pending", createdBy: isParent ? "parent" : "child" };
    if (user && familyId) {
      if (isParent && accountRole !== "parent") { showToast("Chỉ phụ huynh có thể thêm phần thưởng."); return; }
      if (!isParent && (accountRole !== "child" || !childId)) { showToast("Hãy dùng tài khoản Tùng Dương để đề xuất quà."); return; }
      const { data, error } = await supabase.from("rewards").insert({ family_id: familyId, child_id: isParent ? null : childId, title: reward.title, description: reward.description, cost_coins: reward.cost, status: reward.status, suggested_by: user.id }).select("id").single();
      if (error) { showToast(error.message); return; } reward.id = data.id;
    }
    setRewards([reward, ...rewards]);
    setModal(null); setFormTitle(""); setFormDetail(""); showToast(isParent ? "Đã thêm phần thưởng vào cửa hàng." : "Đã gửi đề xuất quà cho Anh Hoài duyệt.");
  };
  const reviewRewardProposal = async (reward: Reward, status: "approved" | "rejected") => {
    if (user && familyId) {
      const { error } = await supabase.from("rewards").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", reward.id).eq("family_id", familyId);
      if (error) { showToast(error.message); return; }
    }
    setRewards(rewards.map(item => item.id === reward.id ? { ...item, status } : item));
    showToast(status === "approved" ? `Đã duyệt “${reward.title}” với giá ${reward.cost} xu.` : "Đã từ chối đề xuất quà.");
  };
  const requestReward = async (reward: Reward) => {
    if (coins < reward.cost) { showToast(`Cần thêm ${reward.cost - coins} xu để đổi phần thưởng này.`); return; }
    if (user && familyId) {
      if (accountRole !== "child" || !childId) { showToast("Chỉ Tùng Dương có thể gửi yêu cầu đổi quà."); return; }
      const { data, error } = await supabase.from("reward_redemptions").insert({ family_id: familyId, child_id: childId, reward_id: reward.id, cost_snapshot: reward.cost }).select("id").single();
      if (error) { showToast(error.message); return; }
      setRedemptionIds({ ...redemptionIds, [reward.id]: data.id });
    }
    setRedemptionRequests({ ...redemptionRequests, [reward.id]: "pending" });
    showToast("Đã gửi yêu cầu đổi quà cho Anh Hoài.");
  };
  const reviewReward = async (reward: Reward, status: "approved" | "rejected") => {
    const redemptionId = redemptionIds[reward.id];
    if (user && familyId) {
      if (accountRole !== "parent" || !redemptionId) { showToast("Không tìm thấy yêu cầu đổi quà để duyệt."); return; }
      const { error } = await supabase.from("reward_redemptions").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString(), feedback: status === "rejected" ? "Mình sẽ trao đổi về phần thưởng này nhé." : "" }).eq("id", redemptionId).eq("family_id", familyId);
      if (error) { showToast(error.message); return; }
    }
    setRedemptionRequests({ ...redemptionRequests, [reward.id]: status });
    if (status === "approved") setLedgerCoins(coins - reward.cost);
    showToast(status === "approved" ? "Đã duyệt đổi quà và trừ xu." : "Đã từ chối yêu cầu đổi quà.");
  };
  const reviewJournal = async (entry: Entry, status: "approved" | "rejected") => {
    const feedback = journalComments[String(entry.id)]?.trim() || (status === "approved" ? "Cảm ơn con đã chia sẻ hôm nay." : "Con bổ sung thêm một chút nhé.");
    if (user && familyId) {
      const { error } = await supabase.from("daily_logs").update({ status, feedback, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", entry.id).eq("family_id", familyId);
      if (error) { showToast(error.message); return; }
    }
    setEntries(entries.map(e=>e.id===entry.id?{...e,status,comment:feedback}:e));
    showToast(status === "approved" ? "Đã lưu lời động viên." : "Đã gửi nhắc nhở nhẹ nhàng cho Tùng Dương.");
  };
  const decide = async (id: number | string, status: "approved" | "rejected") => {
    const entry = entries.find(e => e.id === id);
    if (user && entry?.sourceTable) {
      if (accountRole !== "parent") { showToast("Chỉ phụ huynh có thể duyệt."); return; }
      const reviewUpdate: Record<string, unknown> = { status, reviewed_at: new Date().toISOString(), reviewed_by: user.id };
      if (status === "rejected" && entry.sourceTable === "quest_submissions") reviewUpdate.feedback = "Bạn bổ sung thêm thông tin nhé.";
      const { error } = await supabase.from(entry.sourceTable).update(reviewUpdate).eq("id", id).eq("family_id", familyId);
      if (error) { showToast(error.message); return; }
      if (status === "approved" && (entry.sourceTable === "school_records" || entry.sourceTable === "quest_submissions")) {
        setLedgerXp(ledgerXp + entry.xp); setLedgerCoins(ledgerCoins + entry.coins);
      }
    }
    setEntries(entries.map(e => e.id === id ? { ...e, status } : e));
    showToast(status === "approved" ? "Đã duyệt, điểm thưởng đã được ghi nhận." : "Đã gửi lại để bổ sung thông tin.");
  };
  const nav: { name: Tab; icon: typeof LayoutDashboard }[] = [{ name: "Tổng quan", icon: LayoutDashboard }, { name: "Nhiệm vụ", icon: Target }, { name: "Nhật ký", icon: BookOpen }, { name: "Quà thưởng", icon: Gift }, { name: "Lịch sử", icon: Activity }, ...(role === "parent" ? [{ name: "Thiết lập" as Tab, icon: SlidersHorizontal }] : [])];

  if (!authReady) return <main className="auth-screen"><div className="auth-card auth-loading">Đang kết nối Supabase…</div></main>;
  if (!user) return <AuthPanel onAuth={setUser}/>;
  if (!profileReady) return <main className="auth-screen"><div className="auth-card auth-loading">Đang tải dữ liệu gia đình…</div></main>;

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><b>little champion</b><small>HẢI TRÌNH CỦA TÙNG DƯƠNG</small></div></div>
      <div className="family-switch"><div className="avatar avatar-parent">H</div><div><b>{familyName}</b><small>{accountRole === "parent" ? "Tài khoản phụ huynh" : "Tài khoản Tùng Dương"}</small></div><ChevronDown size={15}/></div>
      <div className="side-label">MENU CHÍNH</div>
      <nav>{nav.map(item => <button key={item.name} onClick={() => setTab(item.name)} className={`nav-item ${tab === item.name ? "active" : ""}`}><item.icon size={18}/><span>{item.name}</span>{item.name === "Nhiệm vụ" && <i className="nav-count">3</i>}</button>)}</nav>
      <div className="side-label parent-label">TÀI KHOẢN</div><button className="nav-item" onClick={async()=>{await supabase.auth.signOut();setUser(null);}}><LogOut size={17}/><span>Đăng xuất</span></button>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><ShieldCheck size={18}/></div>{accountRole === "parent" && joinCode ? <><b>Mã gia đình</b><p>Cho Tùng Dương dùng mã này khi tạo tài khoản.</p><button onClick={async()=>{await navigator.clipboard.writeText(joinCode);showToast("Đã sao chép mã gia đình.");}}>{joinCode} · Sao chép</button></> : <><b>Cứ tiến bộ từng chút</b><p>Mỗi nỗ lực đều đáng được ghi nhận.</p></>}</div></div>
    </aside>
    <section className="main-area">
      <header className="topbar"><div className="crumb">Không gian của gia đình <span>/</span> <b>{role === "child" ? "Của Tùng Dương" : "Anh Hoài"}</b></div><div className="top-actions"><span className="today"><CalendarDays size={16}/> Thứ Ba, 22 tháng 12</span><div className="profile"><div className={`avatar ${role === "child" ? "avatar-child" : "avatar-parent"}`}>{role === "child" ? "D" : "H"}</div><div><b>{userDisplayName || user.email}</b><small>{role === "child" ? "Lớp 9 · Nhà thám hiểm" : "Quản lý gia đình"}</small></div></div></div></header>
      <div className="content">
        <section className="welcome-row voyage-hero">
          <div className="voyage-copy"><div className="eyebrow"><span className="live-dot"/> HẢI TRÌNH HÔM NAY</div><h1>{role === "child" ? <>Chào buổi chiều, Tùng Dương <span className="wave">✦</span></> : "Chào anh Hoài"}</h1><p>{role === "child" ? "Mỗi ngày một chuyến đi mới. Cùng xem hôm nay mình tiến được đến đâu nhé!" : "Cùng đồng hành trên hành trình của Tùng Dương."}</p></div>
          <div className="voyage-art" aria-hidden="true"><svg viewBox="0 0 760 250" preserveAspectRatio="xMidYMid slice">
            <defs><linearGradient id="voyageSky" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#9b86f4"/><stop offset=".48" stopColor="#4c8fe7"/><stop offset="1" stopColor="#73d3e7"/></linearGradient><linearGradient id="voyageSea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#39b7dc"/><stop offset="1" stopColor="#1766a3"/></linearGradient><linearGradient id="voyageSail" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff4d9"/><stop offset="1" stopColor="#f3c5a8"/></linearGradient></defs>
            <rect width="760" height="250" fill="url(#voyageSky)"/><circle cx="115" cy="54" r="26" fill="#ffeaa8" opacity=".75"/><path d="M0 88 Q85 44 170 84 T350 72 T540 70 T760 76 V0 H0Z" fill="#fff" opacity=".12"/><path d="M385 180 486 69l83 75 71-105 120 110v68H385Z" fill="#586dba" opacity=".7"/><path d="m435 181 106-95 73 63 66-80 80 65v63Z" fill="#8b9be0" opacity=".75"/><path d="M0 177Q72 159 137 177T270 173q79-25 162 0t159 0q86-22 169 4v73H0Z" fill="url(#voyageSea)"/><path d="M0 204q44-17 88 0t88 0 88 0 88 0 88 0 88 0 88 0 88 0 88 0" fill="none" stroke="#a5eeed" strokeWidth="7" opacity=".75"/><path d="M0 228q52-18 104 0t104 0 104 0 104 0 104 0 104 0 104 0 104 0" fill="none" stroke="#67d3ed" strokeWidth="9" opacity=".8"/>
            <path d="M532 161q66-101 141-78l87 56v48H523Z" fill="#4e5c9c"/><path d="M628 100h25v62h-25z" fill="#fff1d8"/><path d="M623 99h35l-8-15h-19z" fill="#e7838d"/><path d="M625 118h31v8h-31z" fill="#e7838d"/><path d="M625 142h31v7h-31z" fill="#e7838d"/><path d="M631 82h19v5h-19z" fill="#fcebbd"/><circle cx="641" cy="112" r="4" fill="#7bc9dc"/><g className="hero-ship"><path d="M64 183 286 183 267 212Q177 230 83 212Z" fill="#b7406f" stroke="#ffe6c8" strokeWidth="3"/><path d="M174 181V68" stroke="#6d3e57" strokeWidth="5"/><path d="M170 76 105 173h67Z" fill="url(#voyageSail)" stroke="#f7d5c0" strokeWidth="2"/><path d="M180 91 267 177h-85Z" fill="#fff0d8" stroke="#f7d5c0" strokeWidth="2"/><path d="M174 68 174 49l22 11-22 10" fill="#ee7897"/><path d="M97 155h70M190 156h55" stroke="#e984a8" strokeWidth="6" opacity=".85"/><path d="M104 214q85 8 155-1" fill="none" stroke="#ffd797" strokeWidth="3"/></g><path d="M0 239q62-14 126 0t126 0 126 0 126 0 126 0 126 0" fill="none" stroke="#c5f3ec" strokeWidth="4" opacity=".7"/>
          </svg><div className="voyage-motion" aria-hidden="true"><i className="wind-streak wind-one"/><i className="wind-streak wind-two"/><i className="sea-ripple ripple-one"/><i className="sea-ripple ripple-two"/><i className="sea-ripple ripple-three"/></div></div>
          <div className="welcome-actions">{role === "child" ? <><button className="secondary-btn" onClick={() => setModal("score")}><Award size={16}/> Thêm điểm</button><button className="primary-btn" onClick={() => setModal("journal")}><Plus size={17}/> Ghi nhận hôm nay</button></> : <button className="primary-btn" onClick={() => {setFormTitle("");setModal("createQuest");}}><Plus size={17}/> Tạo nhiệm vụ</button>}</div>
        </section>
        {(tab === "Nhiệm vụ" || tab === "Lịch sử") && <section className="panel detail-screen"><div className="panel-head"><div><div className="section-kicker">KHÔNG GIAN CỦA TÙNG DƯƠNG</div><h2>{tab === "Nhiệm vụ" ? "Nhiệm vụ của bạn" : "Lịch sử hoạt động và giao dịch"}</h2></div>{tab === "Nhiệm vụ" && (role === "parent" ? <button className="primary-btn small-primary" onClick={() => {setFormTitle("");setFormDetail("");setModal("createQuest");}}><Plus size={15}/> Tạo nhiệm vụ</button> : <button className="primary-btn small-primary" onClick={() => {setFormTitle("");setFormDetail("");setEvidenceName("");setEvidenceFile(null);setModal("quest");}}><Plus size={15}/> Gửi hoạt động</button>)}</div>{tab === "Nhiệm vụ" ? questItems.map(q=>{const submission=entries.find(e=>e.kind==="Nhiệm vụ"&&(q.id?e.questId===q.id:e.title===q.title));const submitted=submission?.status==="pending"||submission?.status==="approved"||(!submission&&q.done);return <div className="approval-row" key={q.title}><div className={`quest-art ${q.color}`}>{q.icon}</div><div className="activity-copy"><b>{q.title}</b><small>{q.meta} · Thưởng {q.xp} XP và {q.coins} xu khi được duyệt</small></div>{role === "child" ? submitted ? <span className={`submitted ${submission?.status??"pending"}`}><Clock3 size={13}/> {submission?.status==="approved"?"Đã duyệt":submission?.status==="rejected"?"Cần bổ sung":"Đã gửi, chờ duyệt"}</span> : <button className="submit-btn" onClick={()=>{setFormTitle(q.title);setFormDetail(q.meta);setEvidenceName("");setEvidenceFile(null);setModal("quest");}}>Gửi hoàn thành →</button> : <span className="status approved">Đang giao</span>}</div>}) : entries.map(e=><div className="approval-row" key={e.id}><div className={`activity-icon ${e.kind === "Điểm kiểm tra" ? "score-activity" : "quest-activity"}`}>{e.kind === "Điểm kiểm tra" ? <Award size={17}/> : <Check size={17}/>}</div><div className="activity-copy"><b>{e.title}</b><small>{e.detail} · {e.date}</small>{e.evidenceUrl && <a className="evidence-link" href={e.evidenceUrl} target="_blank" rel="noreferrer"><ImagePlus size={13}/> Xem ảnh minh chứng</a>}</div><div className="approval-reward">{e.status === "approved" ? `+${e.xp} XP` : "Chờ duyệt"}<span>{e.status === "approved" ? `+${e.coins} xu` : "Chưa cộng thưởng"}</span></div><span className={`status ${e.status}`}>{e.status === "pending" ? "Chờ duyệt" : e.status === "approved" ? "Đã ghi nhận" : "Cần bổ sung"}</span></div>)}</section>}
        {tab === "Nhật ký" && <section className="panel detail-screen"><div className="panel-head"><div><div className="section-kicker">GHI LẠI HÀNH TRÌNH</div><h2>{role === "parent" ? "Nhật ký cần đồng hành" : "Nhật ký học tập"}</h2></div>{role === "child" && <button className="primary-btn small-primary" onClick={()=>{setFormTitle("");setFormDetail("");setEvidenceName("");setEvidenceFile(null);setModal("journal");}}><Plus size={15}/> Viết nhật ký</button>}</div>{journalEntries.length ? journalEntries.map(entry=><div className="journal-review-row" key={entry.id}><div className="activity-icon journal-activity"><BookOpen size={17}/></div><div className="journal-review-copy"><b>{entry.title}</b><small>{entry.detail || "Chưa thêm ghi chú"} · {entry.date}</small>{entry.evidenceUrl && <a className="evidence-link" href={entry.evidenceUrl} target="_blank" rel="noreferrer"><ImagePlus size={13}/> Xem ảnh minh chứng</a>}{entry.comment && <p className="journal-comment">“{entry.comment}”</p>}</div>{role === "parent" && entry.status === "pending" ? <div className="journal-review-actions"><input value={journalComments[String(entry.id)] ?? ""} onChange={e=>setJournalComments({...journalComments,[String(entry.id)]:e.target.value})} placeholder="Lời nhắn động viên…"/><div><button className="approve-btn" onClick={()=>reviewJournal(entry,"approved")}><Check size={14}/> Duyệt & gửi lời nhắn</button><button className="reject-btn" onClick={()=>reviewJournal(entry,"rejected")} aria-label="Yêu cầu con bổ sung"><MessageCircle size={14}/></button></div></div> : <span className={`status ${entry.status}`}>{entry.status === "pending" ? "Chờ Anh Hoài xem" : entry.status === "approved" ? "Đã phản hồi" : "Cần bổ sung"}</span>}</div>) : <div className="detail-empty"><BookOpen size={23}/><b>{role === "parent" ? "Chưa có nhật ký nào cần xem" : "Ghi lại một điều bạn học được hôm nay"}</b><span>Chia sẻ ngắn giúp cả nhà cùng nhìn thấy tiến bộ.</span>{role === "child" && <button className="text-link" onClick={()=>setModal("journal")}>Viết mục đầu tiên →</button>}</div>}</section>}
        {tab === "Quà thưởng" && <section className="panel reward-shop"><div className="panel-head"><div><div className="section-kicker">KHO BÁU CỦA GIA ĐÌNH</div><h2>{role === "parent" ? "Quản lý phần thưởng" : "Đổi xu lấy điều mình thích"}</h2></div><button className={role === "parent" ? "primary-btn small-primary" : "secondary-btn"} onClick={()=>{setFormTitle("");setFormDetail("");setFormRewardCost("100");setModal("createReward");}}><Plus size={15}/> {role === "parent" ? "Thêm phần thưởng" : "Đề xuất phần quà"}</button></div><div className="reward-balance"><Coins size={17}/> Số dư hiện tại <b>{coins} xu</b>{role === "child" && <span>Quà mới cần Anh Hoài duyệt trước khi đổi.</span>}</div><div className="reward-grid">{rewards.filter(reward=>reward.status!=="rejected").map(reward=><article className={`reward-card ${reward.status === "pending" ? "reward-pending" : ""}`} key={reward.id}><div className="reward-art">{reward.emoji}</div><div className="reward-card-copy"><b>{reward.title}</b><p>{reward.description}</p><span><Coins size={13}/> {reward.cost} xu</span></div>{reward.status === "pending" ? role === "parent" ? <div className="reward-review"><button className="approve-btn" onClick={()=>reviewRewardProposal(reward,"approved")}><Check size={14}/> Duyệt vào cửa hàng</button><button className="reject-btn" onClick={()=>reviewRewardProposal(reward,"rejected")} aria-label="Từ chối đề xuất"><X size={14}/></button></div> : <span className="status pending">Chờ Anh Hoài duyệt</span> : role === "child" ? <button className="submit-btn" disabled={redemptionRequests[reward.id] === "pending" || redemptionRequests[reward.id] === "approved"} onClick={()=>requestReward(reward)}>{redemptionRequests[reward.id] === "pending" ? "Chờ duyệt đổi" : redemptionRequests[reward.id] === "approved" ? "Đã đổi" : "Xin đổi quà"}</button> : redemptionRequests[reward.id] === "pending" ? <div className="reward-review"><button className="approve-btn" onClick={()=>reviewReward(reward,"approved")}><Check size={14}/> Duyệt đổi</button><button className="reject-btn" onClick={()=>reviewReward(reward,"rejected")} aria-label="Từ chối đổi quà"><X size={14}/></button></div> : <span className="status approved">{redemptionRequests[reward.id] === "approved" ? "Đã đổi" : "Đang mở"}</span>}</article>)}</div><div className="preview-note">Quà, đề xuất, duyệt và đổi đã nối Supabase; khi Anh Hoài duyệt yêu cầu đổi, database kiểm tra số dư rồi trừ xu đúng một lần.</div></section>}
        {tab === "Thiết lập" && <section className="panel settings-panel"><div className="section-kicker">LUẬT THƯỞNG CỦA GIA ĐÌNH</div><h2>Ghi nhận điểm số theo cách khích lệ</h2><p className="settings-intro">Điểm 9 được 20 XP; điểm 10 cũng được 20 XP. Điểm dưới 9 nhận 10 XP và 10 xu. Bài kiểm tra luôn chờ Anh Hoài duyệt trước khi cộng thưởng.</p><div className="score-rule-row"><div className="score-rule-icon">9</div><div><b>Đạt từ 9 đến dưới 10 điểm</b><small>XP ghi nhận: 20</small></div><label>Xu thưởng<input type="number" min="0" max="100000" step="1" value={scoreReward9} onChange={e=>setScoreReward9(e.target.value)}/></label></div><div className="score-rule-row"><div className="score-rule-icon gold">10</div><div><b>Đạt 10 điểm</b><small>XP ghi nhận: 20</small></div><label>Xu thưởng<input type="number" min="0" max="100000" step="1" value={scoreReward10} onChange={e=>setScoreReward10(e.target.value)}/></label></div><div className="settings-footer"><span><ShieldCheck size={15}/> Mức mới áp dụng cho các lần duyệt tiếp theo.</span><button className="primary-btn small-primary" disabled={savingScoreRules} onClick={saveScoreRules}>{savingScoreRules ? "Đang lưu…" : "Lưu thiết lập"}</button></div><div className="preview-note">Mức thưởng đồng bộ trên thiết bị của Anh Hoài và Tùng Dương.</div></section>}
        <div className="dashboard-grid" style={{display:tab === "Tổng quan" ? undefined : "none"}}>
          <section className="left-column">
            <div className="stats-grid">
              <article className="stat-card xp-card"><div className="stat-top"><span className="stat-icon xp-icon"><Sparkles size={17}/></span><span className="trend"><TrendingUp size={13}/> Tiến độ dài hạn</span></div><div className="stat-value">{xp}<small> XP</small></div><div className="stat-name">Kinh nghiệm tích lũy</div><div className="progress-label"><span>Cấp {levelNumber} · Người khám phá</span><b>{xp % 100} / 100 XP</b></div><div className="progress"><i style={{width:`${levelProgress}%`}}/></div><div className="stat-foot">Còn <b>{nextLevelXp - xp} XP</b> để lên cấp tiếp theo</div></article>
              <article className="stat-card coin-card"><div className="stat-top"><span className="stat-icon coin-icon"><Coins size={17}/></span><button className="more" onClick={() => showToast(`Bạn có ${coins} xu đang sẵn sàng sử dụng.`)}>•••</button></div><div className="stat-value">{coins}<small> xu</small></div><div className="stat-name">Xu có thể sử dụng</div><div className="coin-goal"><div className="reward-emoji">🎧</div><div><b>Tai nghe mới</b><small>{coinsToReward ? `Còn ${coinsToReward} xu nữa` : "Đã đủ xu đổi quà"}</small></div><span className="goal-pill">200 xu</span></div></article>
            </div>
            <section className="panel quests-panel"><div className="panel-head"><div><div className="section-kicker">HẢI TRÌNH HÔM NAY</div><h2>Nhiệm vụ hôm nay <span className="count-pill">{questItems.filter(q=>q.done).length} / {questItems.length}</span></h2></div><div className="quest-head-actions">{role === "parent" && <button className="text-link" onClick={() => {setFormTitle("");setFormDetail("");setModal("createQuest");}}><Plus size={13}/> Tạo nhiệm vụ</button>}<button className="text-link" onClick={() => setTab("Nhiệm vụ")}>Xem tất cả <span>→</span></button></div></div><div className="quest-list">{questItems.slice(0,4).map(q => <div className={`quest-row ${q.done ? "quest-done" : ""}`} key={q.title}><div className={`quest-art ${q.color}`}>{q.icon}</div><div className="quest-info"><b>{q.title}</b><small>{q.meta}</small><div className="reward-line"><span>✦ {q.xp} XP</span><span>◉ {q.coins} xu</span></div></div>{role === "parent" ? <span className="submitted">Đang giao</span> : q.done ? <span className="submitted"><Clock3 size={13}/> Chờ duyệt</span> : <button className="submit-btn" onClick={() => {setFormTitle(q.title); setFormDetail(q.meta); setModal("quest");}}>Gửi hoàn thành <span>→</span></button>}</div>)}</div><div className="quest-footer"><span><Sparkles size={14}/> Hoàn thành nhiệm vụ để nhận thêm XP</span><div className="mini-progress"><i/></div></div></section>
            <section className="panel activity-panel"><div className="panel-head"><div><div className="section-kicker">NHỮNG NỖ LỰC GẦN ĐÂY</div><h2>Hoạt động mới nhất</h2></div><button className="text-link" onClick={() => setTab("Lịch sử")}>Xem lịch sử <span>→</span></button></div><div className="activity-list">{entries.slice(0,3).map(e => <div className="activity-row" key={e.id}><div className={`activity-icon ${e.kind === "Điểm kiểm tra" ? "score-activity" : e.kind === "Nhật ký" ? "journal-activity" : "quest-activity"}`}>{e.kind === "Điểm kiểm tra" ? <Award size={17}/> : e.kind === "Nhật ký" ? <BookOpen size={17}/> : <Check size={17}/>}</div><div className="activity-copy"><b>{e.title}</b><small>{e.detail}</small></div><span className={`status ${e.status}`}>{e.status === "pending" ? "Chờ duyệt" : e.status === "approved" ? "Đã ghi nhận" : "Cần bổ sung"}</span><span className="activity-time">{e.date}</span></div>)}</div></section>
          </section>
          <aside className="right-column"><section className="level-card"><div className="level-top"><div><span>CẤP ĐỘ HIỆN TẠI</span><h3>Người khám phá</h3></div><div className="level-badge">✦</div></div><div className="level-illustration ship-scene" aria-hidden="true"><svg viewBox="0 0 190 100" role="img"><circle cx="156" cy="20" r="10" fill="#e7bd71"/><path d="M20 67 Q55 59 91 67 T165 67 T208 67" fill="none" stroke="#80aebb" strokeWidth="2"/><path d="M11 77 Q44 69 78 77 T147 77 T209 77" fill="none" stroke="#5d91a5" strokeWidth="2"/><path d="M38 59 L151 59 L139 76 Q94 85 54 76 Z" fill="#9b5840" stroke="#f1d8aa" strokeWidth="2"/><path d="M95 58 L95 19 L132 54 Z" fill="#f3e5c5" stroke="#f1d8aa" strokeWidth="2"/><path d="M91 56 L91 28 L63 54 Z" fill="#d9e5df" stroke="#f1d8aa" strokeWidth="2"/><path d="M93 17 L93 8 L107 14 L93 20" fill="#bd4d3c"/><path d="M112 59 Q130 55 148 59" fill="none" stroke="#e8bc6e" strokeWidth="2"/><circle cx="72" cy="66" r="2" fill="#f3d79d"/><circle cx="87" cy="69" r="2" fill="#f3d79d"/><circle cx="103" cy="69" r="2" fill="#f3d79d"/></svg></div><div className="level-bottom"><div><b>Cấp {levelNumber}</b><span> · Còn {nextLevelXp - xp} XP đến cấp {levelNumber + 1}</span></div><div className="level-bar"><i style={{width:`${levelProgress}%`}}/></div><div className="level-caption"><span>{xp} XP</span><span>{nextLevelXp} XP</span></div></div></section>
            <section className="panel streak-panel"><div className="streak-head"><div><div className="section-kicker">NHỊP ĐỘ CỦA BẠN</div><h2>Tuần này</h2></div><div className="streak-number">🔥 <b>4</b><small>ngày tích cực</small></div></div><div className="week-days">{["T2","T3","T4","T5","T6","T7","CN"].map((d,i)=><div className="day" key={d}><span>{d}</span><i className={i<4?"day-active":""}>{i<4?"✓":"·"}</i></div>)}</div><p className="gentle-note">Mỗi ngày một chút cũng là tiến bộ 🌱</p></section>
            <section className="encouragement"><div className="quote-mark">“</div><p>Con đã rất kiên trì với môn Toán tuần này. Anh rất tự hào về nỗ lực của em!</p><div className="quote-author"><div className="avatar avatar-parent">H</div><span><b>Anh Hoài</b><small>Hôm nay, 16:10</small></span><MessageCircle size={16}/></div></section>
            <div className="weekly-card"><div className="weekly-icon"><Target size={17}/></div><div><b>Mục tiêu tuần</b><p>Đọc sách 3 ngày trong tuần</p></div><div className="weekly-count">1<span>/3</span></div></div>
          </aside>
        </div>
        {role === "parent" && <section className="parent-queue panel"><div className="panel-head"><div><div className="section-kicker">CẦN PHẢN HỒI</div><h2>Hàng chờ duyệt <span className="count-pill">{pending.length}</span></h2></div><span className="parent-hint"><ShieldCheck size={15}/> Điểm chỉ được cộng sau khi duyệt</span></div>{pending.length ? pending.map(e=><div className="approval-row" key={e.id}><div className={`activity-icon ${e.kind === "Điểm kiểm tra" ? "score-activity" : "quest-activity"}`}>{e.kind === "Điểm kiểm tra" ? <Award size={17}/> : <Check size={17}/>}</div><div className="activity-copy"><b>{e.title}</b><small>{e.detail} · {e.date}</small>{e.evidenceUrl && <a className="evidence-link" href={e.evidenceUrl} target="_blank" rel="noreferrer"><ImagePlus size={13}/> Xem ảnh minh chứng</a>}</div><div className="approval-reward">✦ {e.xp} XP <span>◉ {e.coins} xu</span></div><button className="approve-btn" onClick={()=>decide(e.id,"approved")}><Check size={15}/> Duyệt</button><button className="reject-btn" aria-label="Yêu cầu bổ sung" onClick={()=>decide(e.id,"rejected")}><MessageCircle size={15}/></button></div>) : <div className="empty">Tất cả đã được xem rồi. Cảm ơn bạn đã đồng hành cùng con! 🌱</div>}</section>}
      </div>
    </section>
    {toast && <div className="toast"><span><Check size={16}/></span>{toast}<button onClick={()=>setToast("")}><X size={14}/></button></div>}
    {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null)}}><div className="modal"><div className="modal-head"><div><div className="section-kicker">{modal === "createQuest" || modal === "createReward" ? "QUẢN LÝ GIA ĐÌNH" : "GHI NHẬN NỖ LỰC"}</div><h2>{modal === "createQuest" ? "Tạo nhiệm vụ cho Tùng Dương" : modal === "createReward" ? "Thêm phần thưởng" : modal === "score" ? "Thêm điểm kiểm tra" : modal === "journal" ? "Nhật ký hôm nay" : "Gửi hoàn thành nhiệm vụ"}</h2></div><button className="close-btn" onClick={()=>setModal(null)}><X size={18}/></button></div><label>{modal === "score" ? "Môn học / bài kiểm tra" : modal === "journal" ? "Hôm nay bạn đã làm gì?" : modal === "createReward" ? "Tên phần thưởng" : "Tên nhiệm vụ"}<input value={formTitle} onChange={e=>setFormTitle(e.target.value)} placeholder={modal === "score" ? "Ví dụ: Kiểm tra Toán chương 3" : modal === "createQuest" ? "Ví dụ: Ôn tiếng Anh 20 phút" : "Viết vài từ thôi cũng được"}/></label>{modal === "score" && <label>Điểm số (thang 10)<input type="number" min="0" max="10" step="0.25" value={formScore} onChange={e=>setFormScore(e.target.value)}/></label>}{modal === "createReward" && <label>Giá đổi (xu)<input type="number" min="0" value={formRewardCost} onChange={e=>setFormRewardCost(e.target.value)}/></label>}{(modal === "journal" || modal === "score" || modal === "quest") && <label className="file-label"><span><ImagePlus size={15}/> Ảnh minh chứng (tối đa 8 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={e=>{const file=e.target.files?.[0]??null;if(file&&file.size>8*1024*1024){showToast("Ảnh minh chứng cần nhỏ hơn 8 MB.");e.currentTarget.value="";return;}setEvidenceFile(file);setEvidenceName(file?.name??"");}}/>{evidenceName && <small>Đã chọn: {evidenceName}</small>}</label>}{modal === "createQuest" && <div className="reward-inputs"><label>XP<input type="number" min="0" value={formXp} onChange={e=>setFormXp(e.target.value)}/></label><label>Xu<input type="number" min="0" value={formCoins} onChange={e=>setFormCoins(e.target.value)}/></label></div>}<label>{modal === "createQuest" || modal === "createReward" ? "Mô tả" : "Ghi chú thêm"}<textarea value={formDetail} onChange={e=>setFormDetail(e.target.value)} placeholder={modal === "createQuest" ? "Ví dụ: Làm 10 bài trong sách bài tập" : modal === "createReward" ? "Ví dụ: Cả nhà chọn món ăn con thích" : "Một điều bạn muốn nhớ về hôm nay…"} rows={3}/></label><div className="approval-note"><ShieldCheck size={17}/><span>{modal === "createQuest" ? "Nhiệm vụ sẽ hiện ở chế độ của Tùng Dương." : modal === "createReward" ? role === "parent" ? "Phần thưởng sẽ hiện trong cửa hàng của gia đình." : "Anh Hoài duyệt rồi quà mới xuất hiện để đổi." : modal === "journal" ? "Nhật ký và ảnh chỉ chia sẻ trong gia đình; Anh Hoài sẽ phản hồi." : "Phụ huynh sẽ xem trước khi XP và xu được cộng."}</span></div><button className="primary-btn modal-submit" onClick={()=>modal === "createQuest" ? createQuest() : modal === "createReward" ? createReward() : submitEntry(modal === "score" ? "Điểm kiểm tra" : modal === "journal" ? "Nhật ký" : "Nhiệm vụ")}>{modal === "createQuest" ? "Tạo nhiệm vụ" : modal === "createReward" ? "Thêm phần thưởng" : "Gửi để phụ huynh xem"} <span>→</span></button></div></div>}
  </main>;
}
