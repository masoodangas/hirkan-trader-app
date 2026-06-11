import { useState, useEffect } from "react";

// ── STORAGE ───────────────────────────────────────────────────────────────────
const STORAGE_KEY = "hirkan_journal_v2";
function loadTrades() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveTrades(t) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(t)); } catch {}
}

// ── API ───────────────────────────────────────────────────────────────────────
async function callClaude({ system, messages, useSearch = false }) {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 3000,
    system,
    messages,
  };
  if (useSearch) body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return (data.content || []).map(b => b.text || "").filter(Boolean).join("\n");
}

function toBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
const C = {
  gold:"#c9a227", goldLt:"#e8c96a", goldDk:"#7a5c10",
  bg:"#09090c", s1:"#111116", s2:"#18181f", s3:"#1e1e28",
  bd:"#232330", bd2:"#2a2a3a",
  text:"#e0d8cc", muted:"#6a6478", muted2:"#9a8f80",
  green:"#34d399", red:"#f87171", orange:"#fb923c",
};

// ── SHARED UI ─────────────────────────────────────────────────────────────────
function Btn({ children, onClick, disabled, sm, danger }) {
  const base = {
    display:"inline-flex", alignItems:"center", gap:7,
    background: danger ? "transparent" : `linear-gradient(135deg,${C.gold},#9a7218)`,
    color: danger ? C.red : "#09090c",
    border: danger ? `1px solid ${C.red}33` : "none",
    borderRadius:10, padding: sm ? "8px 16px" : "11px 20px",
    fontSize: sm ? 12 : 14, fontWeight:"700", cursor:"pointer",
    opacity: disabled ? .5 : 1, fontFamily:"inherit",
    transition:"opacity .15s",
  };
  return <button style={base} onClick={onClick} disabled={disabled}>{children}</button>;
}

function Card({ children, style }) {
  return <div style={{ background:C.s2, border:`1px solid ${C.bd2}`, borderRadius:14, overflow:"hidden", ...style }}>{children}</div>;
}

function ResultText({ text }) {
  return (
    <div style={{ padding:16, lineHeight:1.9, fontSize:13 }}>
      {text.split("\n").map((line, i) => {
        const buy  = /BUY|خرید|صعود/i.test(line);
        const sell = /SELL|فروش|نزول/i.test(line);
        const head = /^#{1,3}\s|^[۱-۹\d][\.\-\)]/.test(line);
        const star = /⭐/.test(line);
        return (
          <p key={i} style={{
            margin:"2px 0",
            color: buy ? C.green : sell ? C.red : head || star ? C.goldLt : C.muted2,
            fontWeight: head ? "700" : "normal",
            paddingRight: head ? 0 : 4,
          }}>{line || "\u00A0"}</p>
        );
      })}
    </div>
  );
}

function EmptyState({ icon, title, hint }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10, padding:"48px 0", color:C.muted }}>
      <div style={{ fontSize:36, opacity:.25 }}>{icon}</div>
      <div style={{ fontSize:15, color:C.muted2 }}>{title}</div>
      <div style={{ fontSize:12 }}>{hint}</div>
    </div>
  );
}

function SectionHead({ icon, title, sub }) {
  return (
    <div style={{ display:"flex", gap:12, paddingBottom:16, borderBottom:`1px solid ${C.bd}`, alignItems:"flex-start" }}>
      <span style={{ fontSize:26, color:C.gold, lineHeight:1, marginTop:2 }}>{icon}</span>
      <div>
        <div style={{ fontSize:16, fontWeight:"700", color:C.text }}>{title}</div>
        <div style={{ fontSize:12, color:C.muted, marginTop:3, lineHeight:1.6 }}>{sub}</div>
      </div>
    </div>
  );
}

function StatPill({ label, value, color }) {
  return (
    <div style={{ background:C.s2, border:`1px solid ${C.bd}`, borderRadius:12, padding:"12px 8px", display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
      <span style={{ fontSize:18, fontWeight:"700", color: color || C.gold }}>{value}</span>
      <span style={{ fontSize:10, color:C.muted, textAlign:"center", lineHeight:1.4 }}>{label}</span>
    </div>
  );
}

function Spinner() {
  const [dots, setDots] = useState(".");
  useEffect(() => {
    const t = setInterval(() => setDots(d => d.length >= 3 ? "." : d + "."), 400);
    return () => clearInterval(t);
  }, []);
  return <span style={{ color:C.gold }}>{dots}</span>;
}

// ── CHART TAB ─────────────────────────────────────────────────────────────────
const SMC_SYSTEM = `تو یک تحلیلگر ارشد Smart Money Concepts و Price Action هستی، متخصص XAU/USD در تایم‌فریم‌های اینتراروز.

وظیفه‌ات: از روی چارت‌های آپلودشده، سطوح کلیدی BUY و SELL را شناسایی کن.

قوانین پاسخ:
- فقط فارسی
- فقط سطوح اینتراروز (1H، 15M، 5M) — بدون تحلیل دیلی/ویکلی
- برای هر سطح: محدوده قیمتی + نوع (OB/FVG/Liquidity/...) + درجه اهمیت (⭐ تا ⭐⭐⭐⭐⭐) + جهت (BUY/SELL)
- از اصطلاحات SMC استفاده کن: Order Block، Fair Value Gap، Liquidity Pool، BOS، CHoCH، Imbalance، Premium/Discount Zone
- مکانیکال و دقیق باش — بدون تحلیل‌های کلیشه‌ای
- سیگنال مستقیم نده — فقط سطوح را معرفی کن
- پاسخ را کامل و بدون قطع شدن بنویس`;

function ChartTab() {
  const [slots, setSlots] = useState({ "1H":null, "15M":null, "5M":null });
  const [prevs, setPrevs] = useState({ "1H":null, "15M":null, "5M":null });
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (tf, file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("فقط فایل تصویری قبول می‌شود"); return; }
    if (file.size > 5 * 1024 * 1024) { setError("حجم فایل نباید بیشتر از ۵MB باشد"); return; }
    setError("");
    try {
      const b64 = await toBase64(file);
      const mime = file.type === "image/png" ? "image/png"
                 : file.type === "image/gif" ? "image/gif"
                 : file.type === "image/webp" ? "image/webp"
                 : "image/jpeg";
      setSlots(p => ({ ...p, [tf]: { b64, mime } }));
      setPrevs(p => ({ ...p, [tf]: URL.createObjectURL(file) }));
    } catch { setError("خطا در خواندن فایل"); }
  };

  const clearSlot = (tf) => {
    setSlots(p => ({ ...p, [tf]: null }));
    setPrevs(p => ({ ...p, [tf]: null }));
  };

  const analyze = async () => {
    const loaded = Object.entries(slots).filter(([, v]) => v);
    if (!loaded.length) { setError("حداقل یک چارت آپلود کن"); return; }
    setLoading(true); setResult(""); setError("");

    const content = [];
    for (const [tf, img] of loaded) {
      content.push({ type:"text", text:`--- چارت تایم‌فریم ${tf} ---` });
      content.push({ type:"image", source:{ type:"base64", media_type: img.mime, data: img.b64 } });
    }
    content.push({
      type:"text",
      text:`تایم‌فریم‌های ارسال‌شده: ${loaded.map(([tf])=>tf).join("، ")}

لطفاً سطوح کلیدی اینتراروز XAU/USD را کامل شناسایی کن:

## ۱. سطوح BUY
(هر سطح با قیمت، نوع، اهمیت ⭐)

## ۲. سطوح SELL  
(هر سطح با قیمت، نوع، اهمیت ⭐)

## ۳. FVG و Imbalance های فعال

## ۴. مناطق Liquidity

## ۵. جمع‌بندی ساختار فعلی`
    });

    try {
      const text = await callClaude({ system:SMC_SYSTEM, messages:[{ role:"user", content }] });
      setResult(text);
    } catch(e) { setError("خطا: " + e.message); }
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <SectionHead icon="◈" title="تحلیل سطوح اینتراروز" sub="چارت‌های ۱H، ۱۵M و ۵M را آپلود کن — AI سطوح SMC را با درجه اهمیت شناسایی می‌کند" />

      {/* Upload grid — stacks on mobile */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10 }}>
        {["1H","15M","5M"].map(tf => (
          <label key={tf} style={{
            background: prevs[tf] ? "transparent" : C.s2,
            border:`2px dashed ${prevs[tf] ? C.bd2 : C.bd}`,
            borderRadius:12, minHeight:130, cursor:"pointer",
            display:"flex", alignItems:"center", justifyContent:"center",
            overflow:"hidden", position:"relative", flexDirection:"column",
          }}>
            <input type="file" accept="image/*" style={{ display:"none" }}
              onChange={e => handleFile(tf, e.target.files[0])} />
            {prevs[tf] ? (
              <>
                <img src={prevs[tf]} style={{ width:"100%", height:130, objectFit:"cover", display:"block" }} alt={tf} />
                <div style={{ position:"absolute", top:6, right:6, background:`${C.gold}ee`, color:"#09090c", fontSize:10, fontWeight:"700", padding:"2px 7px", borderRadius:5 }}>{tf}</div>
                <button style={{ position:"absolute", top:6, left:6, background:"#000000aa", border:"none", color:"#fff", cursor:"pointer", borderRadius:5, padding:"1px 6px", fontSize:12 }}
                  onClick={e => { e.preventDefault(); clearSlot(tf); }}>✕</button>
              </>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6, padding:10 }}>
                <span style={{ fontSize:22, color:C.muted }}>⊕</span>
                <span style={{ fontSize:15, fontWeight:"700", color:C.goldLt }}>{tf}</span>
                <span style={{ fontSize:10, color:C.muted, textAlign:"center" }}>آپلود چارت</span>
              </div>
            )}
          </label>
        ))}
      </div>

      {error && <div style={{ background:"#2a0d0d", border:`1px solid ${C.red}44`, borderRadius:8, padding:"10px 14px", color:C.red, fontSize:13 }}>{error}</div>}

      <Btn onClick={analyze} disabled={loading}>
        {loading ? <><Spinner /> در حال تحلیل سطوح...</> : <>◈ شناسایی سطوح کلیدی</>}
      </Btn>

      {result && (
        <Card>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"11px 14px", borderBottom:`1px solid ${C.bd}`, background:C.s3 }}>
            <span style={{ fontSize:12, color:C.muted2, letterSpacing:".5px" }}>سطوح شناسایی‌شده · XAU/USD</span>
            <button style={{ background:"none", border:`1px solid ${C.bd2}`, borderRadius:6, color:C.muted, cursor:"pointer", fontSize:11, padding:"3px 10px" }}
              onClick={() => navigator.clipboard.writeText(result)}>کپی</button>
          </div>
          <ResultText text={result} />
        </Card>
      )}
    </div>
  );
}

// ── NEWS TAB ──────────────────────────────────────────────────────────────────
const NEWS_SYSTEM = `تو یک تحلیلگر فاندامنتال متخصص طلا (XAU/USD) هستی.

وظایف:
- اخبار مهم امروز را که روی طلا تأثیر دارند جمع‌آوری و خلاصه کن
- هر خبر را با تأثیر رتبه‌بندی کن: 🔴 تأثیر بالا / 🟡 تأثیر متوسط / 🟢 تأثیر کم
- موارد: فدرال رزرو، DXY، CPI/PPI/NFP، رویدادهای ژئوپلیتیک، ریسک‌آف/ریسک‌آن
- در پایان: جمع‌بندی سنتیمنت طلا (صعودی/نزولی/خنثی)
- فقط فارسی
- پاسخ را کامل و بدون قطع شدن بنویس — تمام جملات را کامل کن`;

function NewsTab() {
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchTime, setFetchTime] = useState("");
  const [error, setError] = useState("");

  const fetch_ = async () => {
    setLoading(true); setResult(""); setError("");
    const today = new Date().toLocaleDateString("fa-IR");
    try {
      const text = await callClaude({
        system: NEWS_SYSTEM,
        messages: [{ role:"user", content:`امروز ${today} است. اخبار و رویدادهای اقتصادی مهم امروز که بر قیمت طلا XAU/USD تأثیر می‌گذارند را به‌طور کامل خلاصه کن. شامل: داده‌های اقتصادی آمریکا، سخنرانی مقامات فدرال رزرو، تحرکات DXY، تنش‌های ژئوپلیتیک، و جریان ریسک. پاسخ را به‌طور کامل بنویس و هیچ جمله‌ای را ناتمام رها نکن.` }],
        useSearch: true,
      });
      setResult(text);
      setFetchTime(new Date().toLocaleTimeString("fa-IR"));
    } catch(e) { setError("خطا در دریافت اخبار: " + e.message); }
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <SectionHead icon="◉" title="اخبار روزانه طلا" sub="مهم‌ترین رویدادهای اقتصادی با تأثیر بر XAU/USD — دریافت مستقیم از منابع خبری" />

      <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
        <Btn onClick={fetch_} disabled={loading}>
          {loading ? <><Spinner /> در حال دریافت...</> : <>◉ دریافت اخبار امروز</>}
        </Btn>
        {fetchTime && <span style={{ fontSize:11, color:C.muted }}>آخرین بروزرسانی: {fetchTime}</span>}
      </div>

      {error && <div style={{ background:"#2a0d0d", border:`1px solid ${C.red}44`, borderRadius:8, padding:"10px 14px", color:C.red, fontSize:13 }}>{error}</div>}

      {!result && !loading && !error && (
        <EmptyState icon="◉" title="اخبار امروز هنوز دریافت نشده" hint="دکمه بالا را بزن" />
      )}

      {result && (
        <Card>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"11px 14px", borderBottom:`1px solid ${C.bd}`, background:C.s3 }}>
            <span style={{ fontSize:12, color:C.muted2 }}>اخبار و فاندامنتال · {fetchTime}</span>
            <button style={{ background:"none", border:`1px solid ${C.bd2}`, borderRadius:6, color:C.muted, cursor:"pointer", fontSize:11, padding:"3px 10px" }}
              onClick={() => navigator.clipboard.writeText(result)}>کپی</button>
          </div>
          <ResultText text={result} />
        </Card>
      )}
    </div>
  );
}

// ── JOURNAL TAB ───────────────────────────────────────────────────────────────
const EMPTY_FORM = { date:"", direction:"Long", tf:"15M", entry:"", sl:"", tp:"", result:"سود", pnl:"", emotion:"خنثی", reason:"" };

function JournalTab({ trades, setTrades }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [open, setOpen] = useState(false);
  const f = (k, v) => setForm(p => ({ ...p, [k]:v }));

  const rr = form.entry && form.sl && form.tp
    ? Math.abs((+form.tp - +form.entry) / (+form.entry - +form.sl)).toFixed(2)
    : null;

  const add = () => {
    if (!form.entry || !form.date) return;
    const updated = [{ ...form, id:Date.now(), rr }, ...trades];
    setTrades(updated); saveTrades(updated);
    setForm(EMPTY_FORM); setOpen(false);
  };

  const remove = id => { const u = trades.filter(t => t.id !== id); setTrades(u); saveTrades(u); };

  const wins = trades.filter(t => t.result === "سود").length;
  const losses = trades.filter(t => t.result === "ضرر").length;
  const wr = trades.length ? Math.round(wins / trades.length * 100) : 0;

  const inp = (label, key, placeholder) => (
    <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
      <label style={{ fontSize:11, color:C.muted }}>{label}</label>
      <input style={{ background:C.s3, border:`1px solid ${C.bd2}`, borderRadius:8, padding:"9px 11px", color:C.text, fontSize:13, outline:"none", fontFamily:"inherit", width:"100%", boxSizing:"border-box" }}
        value={form[key]} onChange={e => f(key, e.target.value)} placeholder={placeholder} />
    </div>
  );

  const sel = (label, key, opts) => (
    <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
      <label style={{ fontSize:11, color:C.muted }}>{label}</label>
      <select style={{ background:C.s3, border:`1px solid ${C.bd2}`, borderRadius:8, padding:"9px 11px", color:C.text, fontSize:13, outline:"none", fontFamily:"inherit", width:"100%", boxSizing:"border-box" }}
        value={form[key]} onChange={e => f(key, e.target.value)}>
        {opts.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <SectionHead icon="◫" title="ژورنال معاملات" sub="تریدها در حافظه مرورگر ذخیره می‌شوند" />

      {trades.length > 0 && (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
          <StatPill label="کل" value={trades.length} />
          <StatPill label="سودده" value={wins} color={C.green} />
          <StatPill label="ضررده" value={losses} color={C.red} />
          <StatPill label="Win Rate" value={`${wr}%`} color={wr >= 50 ? C.green : C.red} />
        </div>
      )}

      <Btn sm onClick={() => setOpen(p => !p)}>{open ? "✕ بستن" : "＋ ترید جدید"}</Btn>

      {open && (
        <Card style={{ padding:16 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            {inp("تاریخ","date","۱۴۰۴/۰۳/۲۱")}
            {sel("جهت","direction",["Long","Short"])}
            {sel("تایم‌فریم","tf",["1H","15M","5M"])}
            {inp("ورود","entry","قیمت")}
            {inp("SL","sl","حد ضرر")}
            {inp("TP","tp","هدف")}
            {sel("نتیجه","result",["سود","ضرر","بی‌تفاوت"])}
            {inp("P&L ($)","pnl","+150 یا -80")}
            {sel("حالت روانی","emotion",["خنثی","طمع","ترس","خستگی","اعتماد بالا"])}
            <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
              <label style={{ fontSize:11, color:C.muted }}>RR</label>
              <div style={{ background:C.s3, border:`1px solid ${rr && +rr>=2 ? C.green : rr ? C.red : C.bd2}`, borderRadius:8, padding:"9px 11px", fontSize:13, fontWeight:"700", textAlign:"center", color: rr && +rr>=2 ? C.green : rr ? C.red : C.muted }}>
                {rr ? `1 : ${rr}` : "—"}
              </div>
            </div>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:12 }}>
            <label style={{ fontSize:11, color:C.muted }}>دلیل ورود</label>
            <textarea style={{ background:C.s3, border:`1px solid ${C.bd2}`, borderRadius:8, padding:"9px 11px", color:C.text, fontSize:13, outline:"none", fontFamily:"inherit", minHeight:72, resize:"vertical", width:"100%", boxSizing:"border-box" }}
              value={form.reason} onChange={e => f("reason", e.target.value)} placeholder="چه ست‌آپی دیدی؟ کدام سطح؟" />
          </div>
          <Btn onClick={add}>ذخیره</Btn>
        </Card>
      )}

      {trades.length === 0 && !open && <EmptyState icon="◫" title="هنوز تریدی ثبت نشده" hint="اولین معامله خود را ثبت کن" />}

      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {trades.map(t => (
          <Card key={t.id}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"9px 13px", borderBottom:`1px solid ${C.bd}`, background:C.s3, flexWrap:"wrap", gap:6 }}>
              <div style={{ display:"flex", gap:7, alignItems:"center", flexWrap:"wrap" }}>
                <span style={{ border:`1px solid ${t.direction==="Long"?C.green:C.red}`, color:t.direction==="Long"?C.green:C.red, borderRadius:5, padding:"1px 7px", fontSize:11, fontWeight:"700" }}>{t.direction}</span>
                <span style={{ fontSize:11, color:C.muted2 }}>XAU/USD</span>
                <span style={{ fontSize:10, color:C.muted, background:C.s1, padding:"1px 6px", borderRadius:4 }}>{t.tf}</span>
                <span style={{ fontSize:10, color:C.muted }}>{t.date}</span>
              </div>
              <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                <span style={{ fontSize:12, fontWeight:"700", color:t.result==="سود"?C.green:t.result==="ضرر"?C.red:C.gold }}>{t.result}</span>
                <button style={{ background:"none", border:"none", color:C.muted, cursor:"pointer", fontSize:13 }} onClick={() => remove(t.id)}>✕</button>
              </div>
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", padding:"8px 13px", gap:0 }}>
              {[["ورود",t.entry],["SL",t.sl],["TP",t.tp],["RR",t.rr?`1:${t.rr}`:"—"],["P&L",t.pnl],["روانی",t.emotion]].map(([l,v]) => (
                <div key={l} style={{ padding:"4px 12px", borderLeft:`1px solid ${C.bd}`, minWidth:60 }}>
                  <div style={{ fontSize:10, color:C.muted }}>{l}</div>
                  <div style={{ fontSize:12, color:C.muted2, fontWeight:"600", marginTop:1 }}>{v||"—"}</div>
                </div>
              ))}
            </div>
            {t.reason && <div style={{ padding:"7px 13px 10px", fontSize:12, color:C.muted, fontStyle:"italic", borderTop:`1px solid ${C.bd}` }}>{t.reason}</div>}
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── REVIEW TAB ────────────────────────────────────────────────────────────────
const REVIEW_SYSTEM = `تو یک مربی حرفه‌ای ترید هستی. صادق، دقیق، و بدون تعارف باش. فقط فارسی پاسخ بده. پاسخ را کامل بنویس و هیچ جمله‌ای را ناتمام رها نکن.`;

function ReviewTab({ trades }) {
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const wins = trades.filter(t => t.result==="سود").length;
  const losses = trades.filter(t => t.result==="ضرر").length;
  const wr = trades.length ? Math.round(wins/trades.length*100) : 0;

  const emotionMap = trades.reduce((a,t) => { a[t.emotion]=(a[t.emotion]||0)+1; return a; }, {});
  const topEmotion = Object.entries(emotionMap).sort((a,b)=>b[1]-a[1])[0]?.[0] || "—";
  const lossEmotion = trades.filter(t=>t.result==="ضرر").reduce((a,t)=>{ a[t.emotion]=(a[t.emotion]||0)+1; return a; },{});
  const worstEmotion = Object.entries(lossEmotion).sort((a,b)=>b[1]-a[1])[0]?.[0] || "—";

  const analyze = async () => {
    if (trades.length < 3) { setError("حداقل ۳ ترید ثبت کن"); return; }
    setLoading(true); setResult(""); setError("");
    const rows = trades.map(t =>
      `[${t.date}] ${t.direction}|${t.tf}|ورود:${t.entry}|SL:${t.sl}|TP:${t.tp}|RR:${t.rr||"—"}|${t.result}|P&L:${t.pnl}|روانی:${t.emotion}|دلیل:${t.reason}`
    ).join("\n");

    try {
      const text = await callClaude({
        system: REVIEW_SYSTEM,
        messages:[{ role:"user", content:`تحلیل ژورنال ترید XAU/USD — ${trades.length} معامله
Win Rate: ${wr}% | سود:${wins} | ضرر:${losses}

${rows}

لطفاً به‌طور کامل تحلیل کن:
## ۱. پترن‌های اشتباه تکراری
## ۲. رابطه حالت روانی با نتیجه
## ۳. عملکرد در هر تایم‌فریم
## ۴. مشکلات RR و مدیریت ریسک
## ۵. سه اقدام عملی فوری برای بهبود
## ۶. جمع‌بندی کلی

تمام بخش‌ها را کامل بنویس.` }],
      });
      setResult(text);
    } catch(e) { setError("خطا: " + e.message); }
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <SectionHead icon="◎" title="بررسی اشتباهات" sub="AI الگوهای ضعف، مشکلات روانی و خطاهای تکراری را پیدا می‌کند" />

      {trades.length >= 3 ? (
        <>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:8 }}>
            <StatPill label="Win Rate" value={`${wr}%`} color={wr>=50?C.green:C.red} />
            <StatPill label="کل تریدها" value={trades.length} />
            <StatPill label="شایع‌ترین روانی" value={topEmotion} color={C.orange} />
            <StatPill label="روانی در ضررها" value={worstEmotion} color={C.red} />
          </div>
          {error && <div style={{ background:"#2a0d0d", border:`1px solid ${C.red}44`, borderRadius:8, padding:"10px 14px", color:C.red, fontSize:13 }}>{error}</div>}
          <Btn onClick={analyze} disabled={loading}>
            {loading ? <><Spinner /> در حال تحلیل...</> : <>◎ تحلیل کامل با AI</>}
          </Btn>
          {result && (
            <Card>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"11px 14px", borderBottom:`1px solid ${C.bd}`, background:C.s3 }}>
                <span style={{ fontSize:12, color:C.muted2 }}>گزارش عملکرد</span>
                <button style={{ background:"none", border:`1px solid ${C.bd2}`, borderRadius:6, color:C.muted, cursor:"pointer", fontSize:11, padding:"3px 10px" }}
                  onClick={() => navigator.clipboard.writeText(result)}>کپی</button>
              </div>
              <ResultText text={result} />
            </Card>
          )}
        </>
      ) : (
        <EmptyState icon="◎" title="داده کافی وجود ندارد" hint={`${3 - trades.length} ترید دیگر ثبت کن`} />
      )}
    </div>
  );
}

// ── APP ───────────────────────────────────────────────────────────────────────
const TABS = [
  { id:"chart",   icon:"◈", label:"تحلیل چارت" },
  { id:"news",    icon:"◉", label:"اخبار" },
  { id:"journal", icon:"◫", label:"ژورنال" },
  { id:"review",  icon:"◎", label:"اشتباهات" },
];

export default function App() {
  const [tab, setTab] = useState("chart");
  const [trades, setTrades] = useState(loadTrades);

  const panels = {
    chart:   <ChartTab />,
    news:    <NewsTab />,
    journal: <JournalTab trades={trades} setTrades={setTrades} />,
    review:  <ReviewTab trades={trades} />,
  };

  return (
    <div dir="rtl" style={{ minHeight:"100vh", background:C.bg, color:C.text, fontFamily:"'Vazirmatn','Tahoma',sans-serif", fontSize:14, display:"flex", flexDirection:"column" }}>

      {/* HEADER */}
      <header style={{ background:C.s1, borderBottom:`1px solid ${C.bd}`, position:"sticky", top:0, zIndex:100 }}>
        <div style={{ maxWidth:860, margin:"0 auto", padding:"12px 16px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:38, height:38, borderRadius:9, background:`linear-gradient(135deg,${C.gold},${C.goldDk})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:19, fontWeight:"900", color:"#09090c", fontFamily:"Georgia,serif", flexShrink:0 }}>H</div>
            <div>
              <div style={{ fontSize:15, fontWeight:"700", color:C.goldLt, letterSpacing:"2px", fontFamily:"Georgia,serif" }}>HIRKAN TRADER</div>
              <div style={{ fontSize:10, color:C.muted, marginTop:1, letterSpacing:"1px" }}>SMC · ICT · XAU/USD</div>
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:6, background:C.s2, border:`1px solid ${C.bd2}`, borderRadius:20, padding:"4px 11px" }}>
            <span style={{ width:6, height:6, borderRadius:"50%", background:C.gold, boxShadow:`0 0 6px ${C.gold}`, display:"inline-block" }} />
            <span style={{ fontSize:10, color:C.muted2, letterSpacing:"1px" }}>GOLD</span>
          </div>
        </div>
      </header>

      {/* NAV — bottom on mobile */}
      <nav style={{ background:C.s1, borderBottom:`1px solid ${C.bd}`, position:"sticky", top:62, zIndex:99 }}>
        <div style={{ maxWidth:860, margin:"0 auto", display:"flex" }}>
          {TABS.map(t => (
            <button key={t.id}
              style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3, padding:"10px 4px", background:"none", border:"none", borderBottom:`2px solid ${tab===t.id?C.gold:"transparent"}`, color: tab===t.id?C.goldLt:C.muted, cursor:"pointer", fontSize:11, transition:"color .15s", fontFamily:"inherit" }}
              onClick={() => setTab(t.id)}>
              <span style={{ fontSize:18, lineHeight:1 }}>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* MAIN */}
      <main style={{ flex:1, padding:"20px 14px 40px" }}>
        <div style={{ maxWidth:860, margin:"0 auto" }}>
          {panels[tab]}
        </div>
      </main>

      {/* FOOTER */}
      <footer style={{ textAlign:"center", padding:"14px", color:C.muted, fontSize:10, borderTop:`1px solid ${C.bd}`, letterSpacing:".5px" }}>
        HIRKAN TRADER · Powered by Claude AI · این ابزار سیگنال مستقیم نمی‌دهد
      </footer>
    </div>
  );
}
