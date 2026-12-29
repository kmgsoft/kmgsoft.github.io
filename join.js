// 회원가입 진행: 안내창 → 약관 → 이메일 인증 → 휴대폰 문자 인증 → 회원정보. 앱 Signup.kt 와 같은 칸·같은 규칙으로 저장. 중간에 닫아도 로그인하면 이어서 함
(function(){
const $=i=>document.getElementById(i); let U=null, DB=null, AU=null, vid=null, ver=null, phone="", ps="", bizR=null, pollId=0, sent=0, smsAt=0;
const say=(t,c)=>{ $("msg").textContent=t||""; $("msg").className="k-msg "+(c||""); };
const LEG_P="[개인정보 수집·이용 동의 (필수)]\n\n1. 수집 항목\n· 필수: 이메일, 비밀번호, 이름, 휴대폰번호(문자 인증)\n· 사업자 회원: 회사명, 사업자등록번호\n· 자동 수집: 접속·오류 기록 등 서비스 이용 기술정보\n· 부정이용 방지: 기기 식별값, 휴대폰번호 해시값, 사업자등록번호 (중복 체험·반복 환불 등 부정이용 방지·대조용)\n· 로그인 기록: 로그인·로그아웃 일시, 기기 모델, 앱 버전 (GPS 위치 미포함)\n\n2. 이용 목적\n· 회원 식별·로그인, 구독 계약 및 요금 청구, 고객 지원·문의 응대, 본인 확인, 부정이용 방지, 서비스 운영·개선\n\n3. 보관 및 이용 기간\n· 회원 탈퇴 또는 삭제 요청 시까지 보관하며, 요청 시 지체 없이 파기합니다. 관련 법령에 보존 의무가 있으면 그 기간 동안 보관합니다.\n· 부정이용 방지를 위해 휴대폰번호는 복원 불가능한 해시값으로만 탈퇴일로부터 3년간 보관한 뒤 자동 파기합니다.\n· 로그인 기록은 기록일로부터 1년간 보관한 뒤 자동 파기합니다.\n\n4. 동의 거부 권리 및 불이익\n· 동의하지 않을 수 있습니다. 다만 필수 항목에 동의하지 않으면 회원가입과 서비스 이용이 제한됩니다.\n\n비밀번호는 암호화되어 저장되며 회사도 원래 글자를 볼 수 없습니다. 계정 정보는 Google Firebase(Google Cloud) 서버에 저장됩니다.";
const LEG_T="[이용약관 요약]\n\n· 서비스는 구글(지도·항공사진)·스마트KAIS·브이월드 등 외부 서비스와 연동되며, 이들의 장애·정책변경·접속차단으로 일부 기능이 제한될 수 있습니다. 이 경우에도 앱의 나머지 기능은 쓸 수 있습니다.\n· 서비스는 점검·장애·불가항력 시 중단될 수 있고 \"있는 그대로\" 제공되며, 회사의 고의·중과실이 아닌 한 그로 인한 손해에 책임을 지지 않습니다.\n· 결제는 구글 플레이로 하며, 환불은 월간·연간 모두 쓴 날만큼 빼고 해 드립니다(회사 잘못이면 전액). 단순 변심 환불이 2회 이상이면 새 결제가 제한될 수 있습니다.\n· 신규 회원 무료체험은 앱에서 처음 쓴 날부터 7일 안에 3일이며, 휴대폰번호 하나에 한 번입니다.\n· 무료체험 중복 수령, 비정상·우회 결제, 앱 변조 등 부정이용이 확인되면 해당 계정과 연결된 계정의 이용이 제한·차단될 수 있습니다.";
// 단계 바꾸기
function step(i){ for(let k=0;k<5;k++) $("s"+k).hidden=k!==i; [...$("stp").children].forEach((e,k)=>e.classList.toggle("on",k<=i)); $("has").hidden=i>0; say(""); }
// 국제 번호로 (01012345678 → +821012345678)
const e164=p=>"+82"+p.replace(/\D/g,"").replace(/^0/,"");
const digits=v=>v.replace(/\D/g,"");
// 탈퇴 번호 확인값 (앱 PhoneVerify.wdKey 와 같음)
async function wdKey(p){ return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("kmgsoft-wd-v1|"+p)))].map(b=>b.toString(16).padStart(2,"0")).join(""); }
// 사업자등록번호 검사 (국세청 가중치)
function bizOk(n){ if(!/^\d{10}$/.test(n)) return false; const w=[1,3,7,1,3,7,1,3,5]; let s=0; for(let i=0;i<9;i++) s+=n[i]*w[i]; s+=Math.floor(n[8]*5/10); return (10-s%10)%10===+n[9]; }
// 국세청 상태조회 (앱 BizCore.status 와 같은 판단). 통신 오류는 나중에 앱이 다시 확인
async function nts(no){ const R=(verified,msg,block)=>({no,verified,msg,block:!!block}); try{ const s=await DB.collection("config").doc("public").get(); const key=((s.exists&&s.get("ntsKey"))||"").trim(); if(!key) return R(false,"국세청 확인 대기");
  const r=await fetch("https://api.odcloud.kr/api/nts-businessman/v1/status?serviceKey="+(key.includes("%")?key:encodeURIComponent(key)),{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({b_no:[no]})}); if(!r.ok) return R(false,`국세청 확인 실패 (코드 ${r.status}) — 나중에 다시 확인`);
  const d=((await r.json()).data||[])[0]||{}, c=d.b_stt_cd||""; if(c==="01") return R(true,"국세청 확인 완료 (계속사업자)"); if(c==="02") return R(false,"휴업 중인 사업자는 사용할 수 없습니다.",1); if(c==="03") return R(false,"폐업한 사업자는 사용할 수 없습니다.",1); if((d.tax_type||"").includes("등록되지 않은")) return R(false,"국세청에 등록되지 않은 사업자등록번호입니다.\n새로 개업한 사업자는 반영까지 1~2일 걸릴 수 있습니다.",1); return R(false,"국세청 확인 실패 — 나중에 다시 확인"); }catch(e){ return R(false,"국세청 확인 실패 (인터넷) — 나중에 다시 확인"); } }
// 6자리 초대코드 (0·O·1·I 제외)
function code6(){ const c="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(6))].map(b=>c[b%32]).join(""); }
// 초대코드 새로 만들기 (이미 있는 코드면 서버가 거절 → 다른 코드로)
async function newCode(d){ for(let i=0;i<6;i++){ const c=code6(); try{ await DB.collection("inviteCodes").doc(c).set({uid:U.uid,createdAt:Date.now(),...d}); return c; }catch(e){} } return null; }

// 처음: 로그인된 계정이 있으면 하던 단계부터, 없으면 안내창 → 약관
async function begin(){ $("legP").textContent=LEG_P; $("legT").textContent=LEG_T; step(0);
  const l=await KMG.load(); DB=l.db; AU=l.auth; await KMG.conf(); const r=await KMG.state(); if(r.code==="ok"||r.code==="verify"){ location.replace(r.code==="ok"?"account.html":"login.html"); return; } U=r.u||null;
  if(!await KMG.dlg({title:"가입 전에 확인하세요",html:KMG.joinHtml(),ok:"확인했습니다",cancel:"취소"})&&!U){ location.href="index.html"; return; }
  if(U) say(`${U.email} 계정으로 이어서 가입합니다.`); }
$("c1").onchange=$("c2").onchange=()=>{ $("b0").disabled=!($("c1").checked&&$("c2").checked); };
$("b0").onclick=()=>{ KMG.ls.set("kmg_agree",String(Date.now())); after(); };
// 다음에 할 단계 고르기
function after(){ if(!U){ step(1); return; } if(!U.emailVerified){ step(1); waiting(); return; } if(U.phoneNumber&&!ps){ phone="0"+U.phoneNumber.replace("+82",""); linked().then(()=>step(3)); return; } if(!ps){ step(2); return; } step(3); }

// 이메일: 계정을 만들고 인증메일 보냄
$("f1").onsubmit=async e=>{ e.preventDefault(); if($("p1").value!==$("p2").value){ say("비밀번호가 서로 다릅니다","err"); return; } $("b1").disabled=true; say("계정을 만드는 중");
  try{ U=(await AU.createUserWithEmailAndPassword($("em").value.trim(),$("p1").value)).user; await U.sendEmailVerification(); sent=Date.now(); say(""); waiting(); }catch(x){ if(U&&!U.emailVerified){ waiting(); say("인증메일을 보내지 못했습니다. [메일 다시 보내기]를 누르세요.","err"); } else say(KMG.emsg(x),"err"); } $("b1").disabled=false; };
// 메일 링크를 누를 때까지 3초마다 확인
function waiting(){ $("f1").hidden=true; $("wait").hidden=false; $("wt").textContent=`${U.email} 로 인증메일을 보냈습니다.\n메일의 링크를 누르면 이 화면이 저절로 넘어갑니다. 안 보이면 스팸함을 확인하세요.`; clearInterval(pollId);
  pollId=setInterval(async()=>{ try{ await U.reload(); if(AU.currentUser&&AU.currentUser.emailVerified){ clearInterval(pollId); U=AU.currentUser; await U.getIdToken(true); after(); } }catch(x){} },3000); }
$("re1").onclick=async()=>{ const l=60-Math.floor((Date.now()-sent)/1000); if(l>0){ KMG.toast(l+"초 뒤에 다시 보낼 수 있습니다"); return; } try{ await U.sendEmailVerification(); sent=Date.now(); say(""); KMG.toast("인증메일을 보냈습니다"); }catch(x){ KMG.toast(KMG.emsg(x)); } };
// 다른 이메일로: 방금 만든 (정보 없는) 계정을 지우고 처음부터
$("out1").onclick=async()=>{ clearInterval(pollId); try{ await U.delete(); }catch(x){ await AU.signOut(); } U=null; $("wait").hidden=true; $("f1").hidden=false; say(""); };

// 휴대폰: 인증번호 보내기 (사람 확인은 구글 보이지 않는 reCAPTCHA)
$("sms").onclick=async()=>{ const p=digits($("ph").value); if(!/^01\d{8,9}$/.test(p)){ say("휴대폰번호를 확인하세요 (예: 01012345678)","err"); return; } const l=60-Math.floor((Date.now()-smsAt)/1000); if(l>0){ say(l+"초 뒤에 다시 받을 수 있습니다"); return; }
  $("sms").disabled=true; say("인증번호를 보내는 중"); try{ if(!ver) ver=new firebase.auth.RecaptchaVerifier("cap",{size:"invisible"}); vid=await new firebase.auth.PhoneAuthProvider().verifyPhoneNumber(e164(p),ver); phone=p; smsAt=Date.now(); $("codeBox").hidden=false; $("sms").textContent="다시 받기"; $("cd").focus(); say("문자로 온 6자리를 적으세요."); }
  catch(x){ try{ ver&&ver.clear(); }catch(e){} ver=null; $("cap").innerHTML=""; say(KMG.emsg(x),"err"); } $("sms").disabled=false; };
// 인증번호 확인 → 계정에 번호 붙이기. 다른 계정 번호면 무료체험 없이 진행할지 물어봄
$("cok").onclick=async()=>{ const c=digits($("cd").value); if(c.length!==6||!vid){ say("6자리를 적으세요","err"); return; } if(digits($("ph").value)!==phone){ say("번호를 바꿨으면 인증번호를 다시 받으세요","err"); return; } $("cok").disabled=true; say("확인하는 중");
  try{ const k=firebase.auth.PhoneAuthProvider.credential(vid,c); if(U.phoneNumber) await U.updatePhoneNumber(k); else await U.linkWithCredential(k); U=AU.currentUser; await linked(); step(3); }
  catch(x){ if(x.code==="auth/credential-already-in-use"||x.code==="auth/account-exists-with-different-credential"){ say(""); if(await KMG.dlg({title:"이미 가입된 휴대폰번호",text:"이 번호는 다른 계정에 등록돼 있습니다.\n이 번호로 가입하면 무료체험 3일이 없습니다.",ok:"이 번호로 가입",cancel:"취소"})){ ps="dup"; step(3); } } else say(KMG.emsg(x),"err"); } $("cok").disabled=false; };
// 번호가 붙은 뒤: 전에 탈퇴한 번호인지 확인
async function linked(){ await U.getIdToken(true); ps="ok"; try{ const w=await DB.collection("withdrawn").doc(await wdKey(U.phoneNumber)).get(); if(w.exists){ const x=w.get("expireAt"); if(!x||x.toMillis()>Date.now()) ps="re"; } }catch(e){} }

// 회원정보
document.querySelectorAll('[name="ty"]').forEach(r=>r.onchange=()=>{ $("biz").hidden=document.querySelector('[name="ty"]:checked').value!=="biz"; });
// 사업자번호 [확인]: 국세청 상태 + 이미 등록된 회사면 회사명 채움
$("bchk").onclick=async()=>{ const no=digits($("bn").value), m=$("bm"); if(!bizOk(no)){ m.className="k-msg err"; m.textContent="사업자등록번호를 확인하세요 (숫자 10자리)"; return; } m.className="k-msg"; m.textContent="국세청에 확인하는 중"; bizR=await nts(no); m.className="k-msg "+(bizR.block?"err":bizR.verified?"ok":""); m.textContent=bizR.msg;
  if(!bizR.block) try{ const c=await DB.collection("companies").doc(no).get(); const n=c.exists&&c.get("companyName"); if(n&&!$("co").value.trim()) $("co").value=n; }catch(e){} };
$("f3").onsubmit=async e=>{ e.preventDefault(); const biz=document.querySelector('[name="ty"]:checked').value==="biz", name=$("nm").value.trim(), no=digits($("bn").value), co=$("co").value.trim(), iv=$("iv").value.trim().toUpperCase();
  const bad=!name?"이름을 적으세요":biz&&!bizOk(no)?"사업자등록번호를 확인하세요 (숫자 10자리)":biz&&!co?"회사명을 적으세요":iv&&!/^[A-Z0-9]{4,12}$/.test(iv)?"초대코드는 영문과 숫자만 적으세요":""; if(bad){ say(bad,"err"); return; }
  $("b3").disabled=true; say("가입하는 중"); try{ await save(biz,name,no,co,iv); }catch(x){ say(x.k?x.message:"저장하지 못했습니다. "+KMG.emsg(x),"err"); } $("b3").disabled=false; };
const stop=t=>{ const e=new Error(t); e.k=1; return e; };
// 저장 (앱 Signup.write 와 같은 순서): 초대코드 확인 → 국세청 → 내 초대코드 → 회원 문서 → 회사 문서
async function save(biz,name,no,co,iv){ const now=Date.now(); let ref=null;
  if(iv){ const s=await DB.collection("inviteCodes").doc(iv).get(); if(!s.exists||!s.get("uid")) throw stop("없는 초대코드입니다. 코드를 확인하거나 비워 두세요."); const isCo=s.get("kind")==="company"; if(!isCo&&s.get("uid")===U.uid) throw stop("내 초대코드는 쓸 수 없습니다."); ref={uid:s.get("uid"),biz:isCo?s.get("bizNo")||"":""}; }
  if(biz&&(!bizR||bizR.no!==no||!bizR.verified)) bizR=await nts(no); if(biz&&bizR.block) throw stop(bizR.msg);
  const ur=DB.collection("users").doc(U.uid), cur=(await ur.get()).data()||{}, at=Number(KMG.ls.get("kmg_agree"))||now;
  const m={email:(U.email||"").trim(),name,phone,memberType:biz?"biz":"personal",marketing:$("mk").checked,profileDone:true,appVersion:"web",agreedTerms:{ver:"2026-12-29",privacyAt:at,termsAt:at},phoneVerified:ps==="ok"||ps==="re"};
  if(biz) Object.assign(m,{bizNo:no,companyName:co,ceoName:"",openDate:"",bizVerified:bizR.verified,bizMsg:bizR.msg,bizCheckedAt:now}); if(ps==="dup") m.phoneDup=true; if(ps==="re") m.rejoin=true;
  if(!("trialOk" in cur)) m.trialOk=ps==="ok"; if(!("createdAt" in cur)){ m.createdAt=now; m.signupDevice="web"; } if(!("userExt" in cur)) m.userExt={}; if(ref&&!("referredBy" in cur)){ m.referredBy=iv; m.referredByUid=ref.uid; if(ref.biz) m.referredBiz=ref.biz; }
  if(!cur.myInviteCode){ const c=await newCode({memberType:m.memberType,bizNo:biz?no:""}); if(c) m.myInviteCode=c; }
  await ur.set(m,{merge:true}); if(biz) try{ await company(no,co,now); }catch(e){}
  $("dt").textContent=`앱을 설치하고 ${U.email} 로 로그인하세요.`+(biz&&!bizR.verified?"\n\n지금은 국세청 확인이 되지 않아, 다음에 앱에 로그인할 때 다시 확인합니다.":""); KMG.ls.set("kmg_agree",null); step(4); $("stp").hidden=true; }
// 회사 문서: 없으면 등록, 확인되면 표시, 회사 초대코드 없으면 발급
async function company(no,co,now){ const r=DB.collection("companies").doc(no), s=await r.get(); if(!s.exists) await r.set({companyName:co,ceoName:"",openDate:"",verified:bizR.verified,checkedAt:now,createdBy:U.uid,createdAt:now,bizMsg:bizR.msg}); else if(bizR.verified&&s.get("verified")!==true) await r.update({verified:true,checkedAt:now,bizMsg:bizR.msg});
  if(!(s.exists&&s.get("inviteCode"))){ const c=await newCode({memberType:"biz",bizNo:no,kind:"company"}); if(c) await r.update({inviteCode:c}); } }
begin().catch(x=>say(KMG.emsg(x),"err"));
})();
