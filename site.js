// 홈페이지 공통: 위 메뉴·아래 정보, 로그인 상태, 안내창, 이용기간·가입 안내 글. 모두 KMG 안에 넣어 다른 화면 코드와 이름이 안 겹침
(function(){
const FB={apiKey:"AIzaSyAZs4r6dXDTVto7j8dNJ63MX_o19tel5FI",authDomain:"kmgsoft-server.firebaseapp.com",projectId:"kmgsoft-server",messagingSenderId:"657963769025"};
const DAY=86400000, FREE_UNTIL=Date.UTC(2027,1,28,15), TRIAL_DAYS=3, TRIAL_WINDOW=7*DAY; // 2027-02-28 끝(한국시간)까지 모두 무료. 앱 AccessGuard·서버 core.js 와 같은 값
const NAV=[["tool.html","자료 만들기"],["share.html","공유자료"],["guide.html","사용설명서"]];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const page=location.pathname.split("/").pop()||"index.html";
// 집 모양 번호판 표시 (로고)
const MARK='<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2 26 10v13a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V10Z" fill="#0b4ea2"/><path d="M8.5 16.2l4 4 7.2-8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let freeTo=FREE_UNTIL;
// 위 메뉴 그리기 (로그인했으면 [내 계정], 아니면 [로그인][회원가입])
function header(){ let h=document.querySelector(".k-top"); if(!h){ h=document.createElement("header"); h.className="k-top"; document.body.prepend(h); }
  h.innerHTML=`<div class="k-in"><a class="k-logo" href="index.html">${MARK}시설물관리</a><nav class="k-nav" aria-label="메뉴">${NAV.map(([u,t])=>`<a href="${u}"${u===page?' aria-current="page"':""}>${t}</a>`).join("")}</nav><div class="k-user">${ls.get("kmg_in")?'<a class="k-btn w s" href="account.html">내 계정</a>':'<a class="k-btn w s" href="login.html">로그인</a><a class="k-btn s" href="signup.html">회원가입</a>'}</div></div>`; }
// 아래 정보 그리기
function footer(){ if(document.querySelector(".k-foot")) return; const f=document.createElement("footer"); f.className="k-foot";
  f.innerHTML='<div class="k-in"><div><div style="margin-bottom:8px"><a href="terms.html">이용약관</a><a href="privacy.html">개인정보처리방침</a><a href="https://open.kakao.com/o/smaraWZi" target="_blank" rel="noopener">카카오톡 문의</a><a href="mailto:alsrn880311@naver.com">이메일 문의</a><a href="delete.html">회원 탈퇴</a></div>© 2026 케이엠지소프트</div><div class="br"><img src="vision_logo.png" alt="비전기술" width="67" height="24">KMGSoft</div></div>'; document.body.append(f); }
// 안내창. html 이 있으면 그대로, 없으면 글자로. [확인]=true, 취소·바깥=false
function dlg({title,text,html,ok="확인",cancel}){ return new Promise(res=>{ const d=document.createElement("dialog"); d.className="k-dlg";
  d.innerHTML=`<div class="in"><h2>${esc(title)}</h2><div class="bd">${html||esc(text)}</div><div class="bt">${cancel?`<button type="button" class="k-btn w" data-v="0">${esc(cancel)}</button>`:""}<button type="button" class="k-btn" data-v="1">${esc(ok)}</button></div></div>`;
  let v=false; d.addEventListener("click",e=>{ const b=e.target.closest("[data-v]"); if(b){ v=b.dataset.v==="1"; d.close(); } }); d.addEventListener("close",()=>{ d.remove(); res(v); }); document.body.append(d); d.showModal(); d.querySelector('[data-v="1"]').focus(); }); }
// 글자 하나 입력받는 창 (취소면 null)
function ask(title,label,val=""){ return new Promise(res=>{ const d=document.createElement("dialog"); d.className="k-dlg"; d.innerHTML=`<form class="in" method="dialog"><h2>${esc(title)}</h2><div class="k-f" style="margin:0"><label for="k-ask">${esc(label)}</label><input id="k-ask" type="text" maxlength="80"></div><div class="bt"><button type="button" class="k-btn w" data-x>취소</button><button class="k-btn">저장</button></div></form>`;
  let v=null; const i=d.querySelector("input"); i.value=val; d.querySelector("[data-x]").onclick=()=>d.close(); d.querySelector("form").onsubmit=()=>{ v=i.value.trim(); }; d.addEventListener("close",()=>{ d.remove(); res(v); }); document.body.append(d); d.showModal(); i.select(); }); }
// 잠깐 뜨는 알림
function toast(t){ document.querySelector(".k-toast")?.remove(); const e=document.createElement("div"); e.className="k-toast"; e.setAttribute("role","status"); e.textContent=t; document.body.append(e); setTimeout(()=>e.remove(),2800); }
// 스크립트 하나 불러오기
const js=u=>new Promise((ok,no)=>{ const s=document.createElement("script"); s.src=u; s.async=false; s.onload=ok; s.onerror=()=>no(new Error("인터넷 연결을 확인하세요")); document.head.append(s); });
let loading=null, rt=null;
// 서버 연결 준비 (처음 한 번만 불러옴)
function load(){ return loading||(loading=(async()=>{ const b="https://www.gstatic.com/firebasejs/10.12.2/firebase-"; await js(b+"app-compat.js"); await Promise.all([js(b+"auth-compat.js"),js(b+"firestore-compat.js")]);
  const app=window.firebase.initializeApp(FB); const auth=window.firebase.auth(), db=window.firebase.firestore(); auth.languageCode="ko"; auth.onAuthStateChanged(u=>{ const was=ls.get("kmg_in"); ls.set("kmg_in",u?(u.email||"1"):null); if(!!was!==!!u) header(); }); return {app,auth,db}; })().catch(e=>{ loading=null; throw e; })); }
// 실시간 서버 (공유 점검내용)
async function rtdb(){ if(rt) return rt; const {app,db}=await load(); await js("https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"); const s=await db.collection("config").doc("public").get(); const url=(s.exists&&s.get("rtdbUrl")||"").trim(); if(!url) throw new Error("실시간 서버 주소가 설정되지 않았습니다"); return rt=app.database(url); }
// 지금 로그인한 사람 (처음 상태가 정해질 때까지 기다림)
async function user(){ const {auth}=await load(); return new Promise(r=>{ const off=auth.onAuthStateChanged(u=>{ off(); r(u); }); }); }
// 들어가도 되는 회원인지: ok / login(로그인 안 함) / blocked / profile(회원정보 없음) / verify(메일 인증 전)
async function state(){ const u=await user(); if(!u) return {code:"login"}; const {auth,db}=await load(); const s=await db.collection("users").doc(u.uid).get(); const d=s.data()||{};
  if(d.blocked===true){ await auth.signOut(); return {code:"blocked"}; } if(d.isTester===true||d.verifyExempt===true) return {code:"ok",u,d}; if(d.profileDone!==true) return {code:"profile",u,d}; if(!u.emailVerified) return {code:"verify",u,d}; return {code:"ok",u,d}; }
// 로그인이 꼭 필요한 화면: 아니면 로그인·가입 화면으로 보내고 끝난 뒤 돌아오게
async function need(){ const r=await state(); if(r.code==="ok") return r; if(r.code==="blocked") await dlg({title:"계정 차단",text:"관리자가 차단한 계정입니다. 문의해 주세요."}); location.replace(r.code==="profile"?"signup.html":"login.html?next="+encodeURIComponent(page)); return new Promise(()=>{}); }
// 로그인 뒤 돌아갈 화면 (이 홈페이지 안의 화면만)
function next(){ const n=new URLSearchParams(location.search).get("next")||""; return /^[a-z]+\.html$/.test(n)&&!/^(login|signup)/.test(n)?n:"account.html"; }
// 서버 설정에서 무료 기간 읽기
async function conf(){ const {db}=await load(); try{ const s=await db.collection("config").doc("public").get(); const v=s.exists&&s.get("freeUntil"); if(typeof v==="number") freeTo=v; }catch(e){} return freeTo; }
const f2=n=>String(n).padStart(2,"0");
// 날짜 글자 (한국시간)
function day(t,hm){ const d=new Date(t+9*3600000); return `${d.getUTCFullYear()}년 ${d.getUTCMonth()+1}월 ${d.getUTCDate()}일`+(hm?` ${f2(d.getUTCHours())}:${f2(d.getUTCMinutes())}`:""); }
// 모두 무료 기간 마지막 날 (지났으면 빈 글자 → 안내에서 저절로 빠짐)
const freeText=()=>Date.now()<freeTo?day(freeTo-1000):"";
const n=v=>typeof v==="number"?v:0;
const until=d=>Math.max(n(d.paidUntil),n(d.couponUntil),n(d.trialUntil),n(d.validUntil));
// 무료체험 남은 날 수 (앱 AccessGuard.trialLeft 와 같은 규칙)
function trialLeft(d){ const s=n(d.trialStart); if(!s) return d.trialOk===true&&d.rejoin!==true&&d.trialUntil===undefined?TRIAL_DAYS:0; return Date.now()>=s+TRIAL_WINDOW?0:Math.max(0,TRIAL_DAYS-n(d.trialCount)); }
// 이용기간 한 줄 제목과 설명 (앱 SubUi.notice 와 같은 내용)
function period(d){ if(d.isTester===true) return {h:"운영자 계정",t:"기간 제한이 없습니다."}; const now=Date.now(), end=until(d), free=freeText(), left=trialLeft(d);
  if(free&&end<=freeTo) return {h:`${free}까지 무료`,t:left===TRIAL_DAYS?"그 뒤에는 신규 회원 무료체험 3일이 따로 있습니다.\n앱에서 처음 쓴 날부터 7일 안에 3일을 쓸 수 있습니다.":""};
  if(end<=now) return left>0?{h:n(d.trialStart)?`무료체험 ${left}일 남음`:"무료체험 3일을 쓸 수 있음",t:n(d.trialStart)?`${day(n(d.trialStart)+TRIAL_WINDOW,1)}까지 써야 합니다. 지나면 없어집니다.`:"앱에서 처음 쓴 날부터 7일 안에 3일을 쓸 수 있습니다. 웹 로그인으로는 깎이지 않습니다."}:{h:"이용권 없음",t:"결제와 쿠폰 사용은 앱의 [내 계정 → 이용권 · 결제]에서 합니다."};
  const h=`${day(end,1)}까지 이용`; if(end===n(d.paidUntil)) return {h,t:`${d.subPlan==="yearly"?"연간":"월간"} 구독 중입니다. `+(d.subAutoRenew===true?"이날 자동으로 다음 결제가 되고 기간이 이어집니다.":"자동결제가 꺼져 있어 이날 이용이 끝납니다.")};
  if(end===n(d.couponUntil)) return {h,t:"쿠폰으로 이용 중입니다."}; if(end===n(d.trialUntil)) return {h,t:`무료체험 ${n(d.trialCount)||1}일째입니다. (모두 3일)\n`+(left?`남은 ${left}일은 ${day(n(d.trialStart)+TRIAL_WINDOW,1)}까지 써야 합니다. 지나면 없어집니다.`:"마지막 무료체험입니다.")}; return {h,t:""}; }
// 가입 전에 보여줄 안내 (앱 SubUi.joinText 와 같은 내용)
function joinHtml(){ const f=freeText(); return (f?`<h4>${f}까지 모두 무료</h4><ul><li>이 기간에는 무료체험 날짜가 깎이지 않습니다.</li></ul>`:"")+
  '<h4>신규 가입자만 3일 무료</h4><ul><li>신규 기준은 이메일과 휴대폰번호입니다. 전에 가입한 적 있는 번호면 무료체험이 없습니다.</li><li>가입만 해서는 안 깎입니다. 앱에서 처음 쓴 날부터 7일 안에 3일을 쓸 수 있고, 쓴 날만 1일씩 깎입니다.</li><li>7일이 지나면 남은 날은 없어집니다.</li></ul><h4>초대코드</h4><ul><li>가입할 때 초대코드를 넣으면 코드 주인이 쿠폰을 받습니다.</li><li>가입자가 첫 결제를 하면 30일 무료쿠폰, 그다음 결제부터는 결제할 때마다 7일 무료쿠폰입니다.</li></ul>'; }
// 오류 → 한글
function emsg(e){ const c=(e&&e.code||"")+""; const M={"auth/invalid-credential":"아이디 또는 비밀번호가 틀렸습니다","auth/wrong-password":"아이디 또는 비밀번호가 틀렸습니다","auth/user-not-found":"아이디 또는 비밀번호가 틀렸습니다","auth/invalid-login-credentials":"아이디 또는 비밀번호가 틀렸습니다","auth/invalid-email":"이메일 형식이 아닙니다","auth/too-many-requests":"시도가 너무 많습니다. 잠시 후 다시 해주세요","auth/network-request-failed":"인터넷 연결을 확인하세요","auth/email-already-in-use":"이미 가입된 이메일입니다. 로그인하거나 비밀번호 찾기를 이용하세요.","auth/weak-password":"비밀번호가 너무 약합니다 (6자 이상)","auth/admin-restricted-operation":"지금은 신규 가입을 받지 않고 있습니다.","auth/operation-not-allowed":"지금은 신규 가입을 받지 않고 있습니다.","auth/user-disabled":"사용이 정지된 계정입니다","auth/invalid-verification-code":"인증번호가 틀렸습니다","auth/code-expired":"인증번호 시간이 지났습니다. 다시 받아 주세요.","auth/invalid-phone-number":"휴대폰번호를 확인하세요","auth/captcha-check-failed":"이 홈페이지에서는 아직 문자 인증이 열려 있지 않습니다. 앱에서 가입해 주세요.","auth/quota-exceeded":"오늘 보낼 수 있는 문자를 다 썼습니다. 내일 다시 해주세요.","auth/requires-recent-login":"다시 로그인한 뒤 해주세요"};
  if(M[c]) return M[c]; if(/permission.denied/i.test(c)) return "권한이 없습니다"; if(c==="unavailable") return "인터넷 연결을 확인하세요"; return (e&&e.message)||String(e); }
window.KMG={FB,esc,ls,dlg,ask,toast,js,load,rtdb,user,state,need,next,conf,day,freeText,until,trialLeft,period,joinHtml,emsg,header};
header(); if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",footer); else footer();
})();
