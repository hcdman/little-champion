"use client";

import { FormEvent, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase/client";

export function AuthPanel({ onAuth }: { onAuth: (user: User) => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [accountType, setAccountType] = useState<"parent" | "child">("parent");
  const [name, setName] = useState("");
  const [family, setFamily] = useState("Gia đình anh Hoài");
  const [familyCode, setFamilyCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) onAuth(data.user);
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: accountType === "parent" ? { role: "parent", display_name: name, family_name: family } : { role: "child", display_name: name, family_code: familyCode } } });
        if (error) throw error;
        if (data.user && data.session) onAuth(data.user);
        else setMessage("Đã tạo tài khoản. Hãy kiểm tra email để xác nhận, rồi đăng nhập.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không thể kết nối. Vui lòng thử lại.";
      setMessage(message.toLowerCase().includes("email rate limit")
        ? "Supabase đã chạm giới hạn email xác nhận. Đừng gửi lại liên tục; hãy dùng địa chỉ được phép hoặc tắt xác nhận email khi thử nghiệm."
        : message);
    } finally { setBusy(false); }
  }

  return <main className="auth-screen"><div className="auth-card"><div className="auth-logo">⚓</div><div className="section-kicker">LITTLE CHAMPION · HẢI TRÌNH GIA ĐÌNH</div><h1>{mode === "signin" ? "Chào mừng trở lại" : "Tạo tài khoản gia đình"}</h1><p>{mode === "signin" ? "Đăng nhập để tiếp tục hành trình." : "Phụ huynh tạo gia đình trước; Tùng Dương có thể tham gia bằng mã gia đình."}</p>
      {mode === "signup" && <div className="auth-tabs"><button className={accountType === "parent" ? "selected" : ""} onClick={()=>setAccountType("parent")} type="button">Phụ huynh</button><button className={accountType === "child" ? "selected" : ""} onClick={()=>setAccountType("child")} type="button">Tùng Dương</button></div>}
      <form onSubmit={submit}>{mode === "signup" && <><label>{accountType === "parent" ? "Tên phụ huynh" : "Tên hiển thị"}<input required value={name} onChange={e=>setName(e.target.value)} placeholder={accountType === "parent" ? "Anh Hoài" : "Tùng Dương"}/></label>{accountType === "parent" ? <label>Tên gia đình<input required value={family} onChange={e=>setFamily(e.target.value)}/></label> : <label>Mã gia đình<input required value={familyCode} onChange={e=>setFamilyCode(e.target.value.toUpperCase())} placeholder="Nhập mã Anh Hoài gửi"/></label>}</>}
        <label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="ten@email.com"/></label><label>Mật khẩu<input required type="password" minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/></label>
        {message && <div className="auth-message">{message}</div>}<button className="primary-btn auth-submit" disabled={busy}>{busy ? "Đang xử lý…" : mode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}</button></form>
      <button className="auth-switch" onClick={()=>{setMode(mode === "signin" ? "signup" : "signin");setMessage("");}}>{mode === "signin" ? "Chưa có tài khoản? Tạo tài khoản" : "Đã có tài khoản? Đăng nhập"}</button>
      <small className="auth-note">Dữ liệu gia đình được bảo vệ bằng quyền truy cập theo tài khoản.</small></div></main>;
}
