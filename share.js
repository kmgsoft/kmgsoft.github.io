// 공유자료 화면: 목록(내가 올린 것 + 공유받은 것), 파일 올리기·바꾸기·받기, 공유 아이디·올리기 금지, 여러 폰이 작업한 결과를 합친 CSV 받기. 앱 ShareRepo 와 같은 저장 방식
(function(){
const $=i=>document.getElementById(i), esc=KMG.esc, CHUNK=900000, SP_MAX=20, isSp=k=>/^sp\d*$/.test(k); let U=null, DB=null, me="", busy=false, openId="";
const mb=b=>b<1048576?Math.max(1,Math.round(b/1024))+"KB":(b/1048576).toFixed(1)+"MB";
const dt=t=>{ if(!t) return ""; const d=new Date(t); return `${d.getMonth()+1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
const ekey=e=>e.trim().toLowerCase().split(".").join(","); // 실시간 서버 자리 이름 (점→쉼표)
const sps=p=>Object.keys(p).filter(k=>isSp(k)&&p[k]).sort((a,b)=>(p[a].at||0)-(p[b].at||0));
const own=p=>p.ownerUid===U.uid, canUp=p=>own(p)||!(p.noUpload||[]).includes(me);
const err=(t,e)=>KMG.dlg({title:t,text:KMG.emsg(e)});
const sure=(title,text,ok)=>KMG.dlg({title,text,ok,cancel:"취소"});
async function sha(buf){ return [...new Uint8Array(await crypto.subtle.digest("SHA-256",buf))].map(b=>b.toString(16).padStart(2,"0")).join(""); }
// 내려받는 작업 결과 종류
const OUT=[["csv","시설물 전체 목록","올린 CSV에 점검한 시설물만 점검완으로 바꾼 것"],["log","점검 기록","점검한 시설물만. 점검내용과 옮긴 좌표가 들어 있음"],["mt","유지보수 목록","유지보수용으로 복사해 고친 것"],["np","신규선점 목록","새로 찍은 자리"]];
// 삭제 두 번째 확인
const really=n=>sure("진짜로 삭제하시겠습니까?",`${n}\n\n삭제하면 되돌릴 수 없습니다.`,"진짜 삭제");
// 파일로 저장
function save(data,name){ const a=document.createElement("a"); a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data])); a.download=name.replace(/[\\/:*?"<>|]/g,"_"); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),60000); }
// 목록 다시 그리기
async function load(){ const [a,b]=await Promise.all([DB.collection("projects").where("ownerUid","==",U.uid).get(),DB.collection("projects").where("memberEmails","array-contains",me).get()]); const m=new Map(); [...a.docs,...b.docs].forEach(d=>m.set(d.id,{id:d.id,...d.data()}));
  const ps=[...m.values()].sort((x,y)=>(y.updatedAt||0)-(x.updatedAt||0)), L=$("list"); L.innerHTML=""; if(!ps.length){ L.innerHTML='<p class="k-note">아직 공유자료가 없습니다. [새 공유자료]를 만들어 CSV와 공간데이터를 올리세요.\n다른 사람 자료를 받으려면 그 사람에게 내 아이디를 공유 아이디로 추가해 달라고 하세요.</p>'; return; }
  if(!m.has(openId)) openId=ps[0].id; ps.forEach(p=>L.append(card(p))); }
// 새 공유자료 만들기
$("new").onclick=async()=>{ const nm=await KMG.ask("새 공유자료","이름 (예: 전주 덕진구 2026 일제조사)"); if(nm===null) return; const now=Date.now(), ref=DB.collection("projects").doc();
  try{ const r=await KMG.rtdb(); await ref.set({name:nm||"공유자료",ownerUid:U.uid,ownerEmail:me,memberEmails:[],createdAt:now,updatedAt:now}); try{ await r.ref("projOwner/"+ref.id).set(U.uid); }catch(e){ await ref.delete().catch(()=>{}); throw e; } openId=ref.id; await load(); }catch(e){ err("만들지 못했습니다",e); } };
// 공유자료 하나
function card(p){ const c=document.createElement("details"); c.className="pj"; c.open=p.id===openId; const sp=sps(p), mem=p.memberEmails||[], ban=p.noUpload||[], up=canUp(p), mine=own(p);
  const file=(k,kind)=>{ const m=p[k]; return `<div class="li"><div class="nm"><b>${esc(m.name)}</b><span>${kind}, ${mb(m.size)}, ${dt(m.at)}</span></div><button class="k-btn w s" data-a="get" data-k="${k}">원본 받기</button>${up?`<button class="k-btn w s" data-a="put" data-k="${k}">바꾸기</button>`:""}${mine?`<button class="k-btn r s" data-a="rmf" data-k="${k}">삭제</button>`:""}</div>`; };
  c.innerHTML=`<summary><div class="tt"><b>${esc(p.name)}</b><span>${mine?"내가 올린 자료":esc(p.ownerEmail)+" 님이 공유"}, 파일 ${(p.csv?1:0)+sp.length}개, 공유 아이디 ${mem.length}명</span></div></summary><div class="in">
   <div data-p hidden style="margin-bottom:20px"><div class="bar"><i></i></div><span class="k-sub" role="status"></span></div>
   <section class="bx out"><div class="top"><h3>작업 결과 (PC로 내려받는 파일)</h3><p>모든 폰에서 작업한 내용을 지금 시각 기준으로 합쳐서 만듭니다. 사진은 각 폰에 있습니다.</p></div>
    ${OUT.map(([x,t,d])=>`<div class="li"><div class="nm"><b>${t}</b><span>${d}</span></div><button class="k-btn s" data-a="out" data-k="${x}">받기</button></div>`).join("")}
    <div class="ft"><button class="k-btn full" data-a="out" data-k="all">전부 한 번에 받기 (압축파일)</button></div></section>
   <section class="bx"><div class="top"><h3>올린 파일 (앱이 불러오는 원본)</h3><p>처음 올린 그대로입니다. 현장에서 작업한 내용은 들어 있지 않습니다.</p></div>
    ${p.csv?file("csv","시설물 CSV"):`<div class="li"><div class="nm"><span>시설물 CSV가 아직 없습니다</span></div>${up?'<button class="k-btn s" data-a="put" data-k="csv">CSV 올리기</button>':""}</div>`}${sp.map(k=>file(k,"공간데이터")).join("")}
    ${up&&sp.length<SP_MAX?'<div class="ft"><button class="k-btn w s" data-a="put" data-k="sp+">공간데이터 추가</button></div>':""}${up?"":'<div class="ft k-sub">올린 사람이 파일 올리기를 막아 둔 자료입니다. 받기만 됩니다.</div>'}</section>
   ${mine?`<section class="bx"><div class="top"><h3>공유 아이디</h3><p>이 자료로 같이 일하는 사람입니다.</p></div><form class="k-row" data-add><input class="k-i" type="email" placeholder="같이 일할 사람의 이메일" aria-label="공유할 이메일" required><button class="k-btn">추가</button></form>${mem.map(e=>`<div class="li"><div class="nm"><b>${esc(e)}</b><span>${ban.includes(e)?"올리기 금지, 불러와서 작업만 됨":"파일 올리기 됨"}</span></div><button class="k-btn w s" data-a="ban" data-e="${esc(e)}">${ban.includes(e)?"금지 풀기":"올리기 금지"}</button><button class="k-btn r s" data-a="rmm" data-e="${esc(e)}">삭제</button></div>`).join("")}</section>
   <div class="k-row"><button class="k-btn w s" data-a="ren">이름 바꾸기</button><button class="k-btn r s" data-a="del">공유자료 삭제</button></div>`:""}</div>`;
  c.addEventListener("toggle",()=>{ if(c.open) openId=p.id; });
  const pb=c.querySelector("[data-p]"), prog=(t,k,n)=>{ pb.hidden=!t; pb.querySelector("span").textContent=t||""; pb.querySelector("i").style.width=n?Math.round(k*100/n)+"%":"0"; };
  // 오래 걸리는 일: 버튼 잠그고 진행 보여준 뒤 풀기
  const run=async(fn,bad)=>{ if(busy) return; busy=true; openId=p.id; const bs=[...c.querySelectorAll("button")]; bs.forEach(b=>b.disabled=true); let re=true; try{ re=await fn(); }catch(e){ await err(bad,e); re=false; } busy=false; bs.forEach(b=>b.disabled=false); prog(""); if(re!==false) await load().catch(e=>err("목록을 다시 읽지 못했습니다",e)); };
  const A={
   get:k=>run(async()=>{ save(await down(p,k,(a,n)=>prog("받는 중",a,n)),isSp(k)&&!/\.zip$/i.test(p[k].name)?p[k].name+".zip":p[k].name); return false; },"받지 못했습니다"),
   put:k=>pick(k==="csv"?$("fcsv"):$("fsp"),fs=>run(async()=>{ if(k==="csv"){ const buf=await fs[0].arrayBuffer(); if((MERGE.text(buf.slice(0,8000)).split(/\r?\n/)[0]||"").split(",").length<12) throw new Error("시설물 CSV 형식이 아닙니다 (칸 수 부족)"); await upload(p,"csv",buf,fs[0].name,{},(a,n)=>prog("CSV 올리는 중",a,n)); }
     else{ const one=k==="sp+"?fs.map(f=>[f]):[fs]; for(const [i,g] of one.entries()){ const no=one.length>1?`(${i+1}/${one.length}) `:""; const o=await slim(g,t=>prog(no+t)); await upload(p,k,o.buf,g[0].name.replace(/\.zip$/i,"")+(g.length>1?` 외 ${g.length-1}개`:""),{layers:o.layers,srcCount:g.length},(a,n)=>prog(no+"공간데이터 올리는 중",a,n)); } } KMG.toast("올렸습니다"); },"올리지 못했습니다. 기존 파일은 그대로입니다")),
   rmf:async k=>{ if(await sure("파일 삭제",`${p[k].name}\n\n서버에서 지웁니다. 이미 받은 폰의 파일은 그대로 남습니다.`,"삭제")&&await really(p[k].name)) run(async()=>{ await DB.collection("projects").doc(p.id).update({[k]:firebase.firestore.FieldValue.delete(),updatedAt:Date.now()}); await wipe(p,k); },"지우지 못했습니다"); },
   ban:(k,e)=>run(async()=>{ const F=firebase.firestore.FieldValue; await DB.collection("projects").doc(p.id).update({noUpload:ban.includes(e)?F.arrayRemove(e):F.arrayUnion(e),updatedAt:Date.now()}); },"바꾸지 못했습니다"),
   rmm:async(k,e)=>{ if(await sure("공유 아이디 삭제",`${e}\n\n이 사람은 더는 이 자료를 받거나 주고받지 못합니다.`,"삭제")) run(()=>members(p,mem.filter(x=>x!==e)),"지우지 못했습니다"); },
   ren:async()=>{ const n=await KMG.ask("이름 바꾸기","공유자료 이름",p.name); if(n) run(()=>DB.collection("projects").doc(p.id).update({name:n,updatedAt:Date.now()}).then(()=>true),"바꾸지 못했습니다"); },
   del:async()=>{ if(await sure("공유자료 삭제",`${p.name}\n\n올린 파일과 점검 공유 기록이 서버에서 모두 지워지고 되돌릴 수 없습니다.`,"삭제")&&await really(p.name)) run(async()=>{ prog("삭제하는 중"); await remove(p); },"지우지 못했습니다"); },
   out:k=>run(async()=>{ await merge(p,k,prog); return false; },"작업 결과를 받지 못했습니다") };
  c.addEventListener("click",e=>{ const b=e.target.closest("[data-a]"); if(b&&!b.disabled&&!busy) A[b.dataset.a](b.dataset.k,b.dataset.e); });
  const f=c.querySelector("[data-add]"); if(f) f.onsubmit=e=>{ e.preventDefault(); const v=f.querySelector("input").value.trim().toLowerCase(); if(v===me){ KMG.toast("내 아이디는 넣지 않아도 됩니다"); return; } if(mem.includes(v)){ KMG.toast("이미 있는 아이디입니다"); return; } if(mem.length>=200){ KMG.toast("공유 아이디는 200명까지입니다"); return; } run(async()=>{ if(!await joined(v)) return false; await members(p,[...mem,v]); },"추가하지 못했습니다"); };
  return c; }
// 파일 고르기
function pick(i,cb){ i.value=""; i.onchange=()=>{ const fs=[...i.files]; if(fs.length) cb(fs); }; i.click(); }
// 추가할 아이디가 가입·메일 인증까지 끝난 계정인지 서버에 확인. 아니면 가입부터 하라고 안내 (앱 ShareUi.joined 와 같음)
async function joined(e){ const {app}=await KMG.load(); if(!app.functions) await KMG.js("https://www.gstatic.com/firebasejs/10.12.2/firebase-functions-compat.js"); const r=await app.functions("asia-northeast3").httpsCallable("memberCheck")({email:e}); if(r.data&&r.data.ok===true) return true;
  await KMG.dlg({title:"가입 안 된 아이디",text:`${e}\n\n아직 가입하지 않았거나 메일 인증을 끝내지 않은 아이디입니다.\n이 아이디로 먼저 회원가입을 한 뒤 다시 추가하세요.`}); return false; }
// 공유 아이디 저장: 실시간 서버 + 목록 (빠진 사람의 올리기 금지 표시도 같이 뺌)
async function members(p,list){ const r=await KMG.rtdb(), m={}; list.forEach(x=>m[ekey(x)]=true); await r.ref("projMembers/"+p.id).set(m); await DB.collection("projects").doc(p.id).update({memberEmails:list,noUpload:(p.noUpload||[]).filter(x=>list.includes(x)),updatedAt:Date.now()}); }
// 파일 조각 지우기
async function wipe(p,k){ const m=p[k], col=DB.collection("projects").doc(p.id).collection("chunks"); if(m) for(let i=0;i<m.chunks;i++) await col.doc(`${k}_${m.ver}_${i}`).delete().catch(()=>{}); }
// 공유자료 통째로 지우기
async function remove(p){ for(const k of Object.keys(p)) if((k==="csv"||isSp(k))&&p[k]) await wipe(p,k); try{ const r=await KMG.rtdb(); for(const n of ["rows","newPoints","newNumBase","newNumCounter","projMembers","projOwner"]) await r.ref(n+"/"+p.id).remove().catch(()=>{}); }catch(e){} await DB.collection("projects").doc(p.id).delete(); }
// 서버 파일 받기 (조각 이어 붙이고 깨졌는지 확인)
async function down(p,k,onP){ const m=p[k], col=DB.collection("projects").doc(p.id).collection("chunks"), out=new Uint8Array(m.size); let at=0;
  for(let i=0;i<m.chunks;i++){ const s=await col.doc(`${k}_${m.ver}_${i}`).get(); if(!s.exists) throw new Error("파일이 방금 바뀌었습니다. 화면을 새로고침한 뒤 다시 받으세요."); const u=s.get("d").toUint8Array(); if(at+u.length>m.size) throw new Error("받은 파일이 깨졌습니다. 다시 받으세요."); out.set(u,at); at+=u.length; onP&&onP(i+1,m.chunks); }
  if(at!==m.size||(m.hash&&await sha(out)!==m.hash)) throw new Error("받은 파일이 깨졌습니다. 다시 받으세요."); return out; }
// 작업 결과 받기: 올린 CSV + 실시간 점검·유지보수·신규를 합쳐 고른 것 하나(want) 또는 전부(all, 압축파일)
async function merge(p,want,prog){ prog("작업 내용 읽는 중"); const doc=await DB.collection("projects").doc(p.id).get(); if(!doc.exists) throw new Error("삭제된 공유자료입니다"); p={id:p.id,...doc.data()}; const r=await KMG.rtdb(); const [a,b]=await Promise.all([r.ref("rows/"+p.id).once("value"),r.ref("newPoints/"+p.id).once("value")]);
  const csv=p.csv?await down(p,"csv",(k,n)=>prog("CSV 받는 중",k,n)):null; prog("합치는 중"); const base=(p.csv?p.csv.name:p.name).replace(/\.csv$/i,""), o=MERGE.build(csv,a.val(),b.val(),base,p.csv?.ver||0), T=k=>OUT.find(x=>x[0]===k)[1], N={csv:`점검완 ${o.insp}건 표시`,log:`${o.insp}건`,mt:`${o.maint}건`,np:`${o.news}건`};
  const fs=want==="all"?o.files:o.files.filter(f=>f.kind===want); if(!fs.length){ await KMG.dlg({title:"받을 내용이 없습니다",text:want==="all"?"아직 올린 CSV도, 공유된 작업도 없습니다.":want==="csv"?"시설물 CSV를 아직 안 올렸습니다.":`아직 공유된 ${T(want)}이 없습니다.`}); return; }
  const d=new Date(), s=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`; if(want==="all"){ const z=new JSZip(); fs.forEach(f=>z.file(f.name.replace(/[\\/:*?"<>|]/g,"_"),f.text)); save(await z.generateAsync({type:"blob",compression:"DEFLATE"}),`${base}_작업결과_${s}.zip`); } else save(fs[0].text,fs[0].name);
  await KMG.dlg({title:"받았습니다",html:"<ul>"+fs.map(f=>`<li><b>${T(f.kind)}</b> ${N[f.kind]}<br>${esc(f.name)}</li>`).join("")+"</ul>"+(o.miss?`<p>지금 CSV에 없는 일련번호의 점검 ${o.miss}건은 뺐습니다. CSV를 바꿔 올렸을 때 생깁니다.</p>`:"")+"<p>인터넷이 끊긴 폰의 작업은 그 폰이 다시 연결돼야 들어옵니다.</p>"}); }
// 파일 올리기 (앱과 같은 방식): 새 조각 전부 → 정보 교체 → 옛 조각 삭제. 실패하면 올리던 조각만 지움. 올리는 사이 남이 바꿨으면 멈춤
async function upload(p,kind0,buf,name,extra,onP){ if(!buf.byteLength) throw new Error("빈 파일입니다"); if(buf.byteLength>900*1048576) throw new Error("파일이 너무 큽니다 (900MB 초과)");
  const pref=DB.collection("projects").doc(p.id), now=(await pref.get()).data()||{}; let kind=kind0; if(kind==="sp+"){ kind="sp"; for(let i=2;now[kind];i++) kind="sp"+i; if(kind!=="sp"&&+kind.slice(2)>SP_MAX) throw new Error(`공간데이터는 공유자료 하나에 ${SP_MAX}개까지입니다`); }
  const old=now[kind], ver=Date.now(), n=Math.ceil(buf.byteLength/CHUNK), col=pref.collection("chunks"), hash=await sha(buf), drop=async()=>{ for(let k=0;k<n;k++) await col.doc(`${kind}_${ver}_${k}`).delete().catch(()=>{}); };
  try{ for(let k=0;k<n;k++){ await col.doc(`${kind}_${ver}_${k}`).set({d:firebase.firestore.Blob.fromUint8Array(new Uint8Array(buf,k*CHUNK,Math.min(CHUNK,buf.byteLength-k*CHUNK)))}); onP(k+1,n); }
    await DB.runTransaction(async tx=>{ const c=((await tx.get(pref)).data()||{})[kind]; if((c?c.ver:0)!==(old?old.ver:0)) throw new Error("올리는 사이 다른 사람이 이 파일을 바꿨습니다. 새로고침한 뒤 다시 올리세요."); tx.update(pref,{[kind]:{ver,name,size:buf.byteLength,chunks:n,hash,at:ver,...extra},updatedAt:ver}); }); }
  catch(e){ await drop(); throw e; }
  if(old&&old.ver) for(let k=0;k<old.chunks;k++) await col.doc(`${kind}_${old.ver}_${k}`).delete().catch(()=>{}); }
// 앱이 쓰는 공간데이터 레이어 (앱 SpatialLayer와 같은 이름 규칙)
const LAYERS=[["건물",["건물등","건물"],["_BD_EXTR","KADB_BDNO_GRNT_TRGT_BD"]],["건물군",["건물군"],["_EQB_EXTR","KADB_BDNO_GRNT_TRGT_EQB"]],["건물번호판",["건물번호판"],["KAFF_BNP"]],
 ["도로명판",["도로명판","일반도로명판","이면도로명판","예고용도로명판","명예도로명판","벽면부착형도로명판"],["KAFF_RDNP","KAFF_FSRD_RDNP","KAFF_FPRNT_RDNP","KAFF_HNRD_NMPL"]],["기초번호판",["기초번호판"],["KAFF_BSNP"]],["사물주소판",["사물주소판"],["KAFF_AOTP"]],["주소정보안내판",["주소정보안내판"],["KAFF_AIGD"]],
 ["기초구간",["기초구간"],["KARR_BSIS_SCTN"]],["도로구간",["도로구간"],["KARR_ROAD_SCTN"]],["실폭도로",["실폭도로"],["KARR_RWD_MNG"]],
 ["명예도로구간",["명예도로구간"],["KARR_HNRD_SCTN"],1],["교차로",["교차로"],["KARR_CRSRD"],1],["단지내도로",["단지내도로"],["KADB_CPRD"],1],["출입구",["주출입구","보조출입구","동출입구","주차장출입구"],["KADB_ENTRC"],1],["연결선",["연결선"],["KADB_CNLN"],1],["도로시설물",["도로시설물"],["KAFF_RDFC"],1],["통리경계",["통리경계"],["KARA_TLI_BNDRY"],1],["기초구역",["기초구역"],[],1],["시군구경계",["시군구경계"],["KARA_SGG_BNDRY"],1],["법정읍면동",["법정읍면동"],["KARA_SEMD_BNDRY"],1],["법정리",["법정리"],["KARA_STLI_BNDRY"],1],["행정동",["지적기반행정동","지형기반행정동"],["KARA_LND_DONG","KARA_TPGRPH_DONG"],1],["연속지적",["지형기반연속지적","연속지적"],["KAPQ_CCM"],1]];
const KOR=LAYERS.flatMap(l=>l[1].map(a=>[a.replace(/\s/g,""),l])).sort((a,b)=>b[0].length-a[0].length), ENG=LAYERS.flatMap(l=>l[2].map(a=>[a.toUpperCase(),l])).sort((a,b)=>b[0].length-a[0].length);
// 압축 안 파일 이름 → 레이어 (긴 이름부터 비교, 못 찾으면 null)
function match(name){ const n=name.split("/").pop().replace(/\s/g,""); for(const [a,l] of KOR) if(n.includes(a)) return l; const u=n.toUpperCase(); for(const [a,l] of ENG) if(u.includes(a)) return l; return null; }
// 고른 통파일들 → 앱이 쓰는 레이어만 담은 zip (이름 못 알아본 압축은 앱이 내용으로 판별하도록 같이 담음)
async function slim(files,onMsg){ const out=new JSZip(); const layers=new Set(); let added=0;
  for(let i=0;i<files.length;i++){ onMsg(`공간데이터 고르는 중... (${i+1}/${files.length})`); let z; try{ z=await JSZip.loadAsync(files[i]); }catch(e){ throw new Error(`${i+1}번째 파일이 압축(zip)이 아니거나 깨졌습니다`); }
    for(const e of Object.values(z.files)){ if(e.dir) continue; const l=match(e.name); if(l&&l[3]) continue; if(!l&&!/\.zip$/i.test(e.name)) continue; out.file(`${i+1}_`+e.name.split("/").pop(), await e.async("uint8array")); if(l) layers.add(l[0]); added++; } }
  if(!added) throw new Error("고른 파일에 앱이 쓰는 공간데이터(건물·기초구간·도로구간 등)가 없습니다");
  onMsg("공간데이터 묶는 중..."); const u8=await out.generateAsync({type:"uint8array",compression:"DEFLATE",compressionOptions:{level:1}});
  return {buf:u8.buffer.slice(u8.byteOffset,u8.byteOffset+u8.byteLength),layers:[...layers]}; }
(async()=>{ U=(await KMG.need()).u; DB=(await KMG.load()).db; me=(U.email||"").trim().toLowerCase(); $("new").disabled=false; await load(); })().catch(e=>{ $("list").innerHTML=`<p class="k-msg err">${esc(KMG.emsg(e))}</p>`; });
})();
