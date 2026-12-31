// 공유자료의 여러 폰 작업을 CSV로 합치기 (화면과 상관없는 계산만). 만드는 파일 형식은 앱이 폰에 저장하는 것과 같음
(function(root){
const DONE="점검완", NONE="없음", LAT=1, LNG=2, SERIAL=4, NAME=5, SURVEY=7, ADDR=8, KIND=11, BACK=14, DETAIL=17, FLAG="__위치불명확카이스검색추천";
const LOC_HEAD=["설치위치도로명","설치위치본번","설치위치부번"], TAIL=["도로명","시작본번","시작부번","종료본번","종료부번","뒷면도로명","뒷면시작본번","뒷면시작부번","뒷면종료본번","뒷면종료부번",...LOC_HEAD];
const NP=["작업번호","위도","경도","전체내용","시설물종류","도로명","시작본번","시작부번","종료본번","종료부번","방향","설치지점","뒷면도로명","뒷면시작본번","뒷면시작부번","뒷면종료본번","뒷면종료부번","설치시설물","사용대상","가로","세로","읍면동","기타내용","추가내용","설치위치",...LOC_HEAD];
const NPO=[0,1,2,...NP.map((_,i)=>i).slice(4),3]; // 신규 파일에 쓰는 칸 순서 (전체내용은 맨 뒤)
// 바이트 → 글자 (UTF-8, 아니면 엑셀 한글 저장 형식)
function text(buf){ try{ return new TextDecoder("utf-8",{fatal:true}).decode(buf); }catch(e){ return new TextDecoder("euc-kr").decode(buf); } }
// CSV 글자 → 줄·칸 (따옴표 안 줄바꿈·쉼표 처리)
function dec(s0){ const s=s0.replace(/^\uFEFF/,""), out=[]; let row=[], b="", q=false; const end=()=>{ row.push(b); b=""; if(row.length>1||row[0]!=="") out.push(row); row=[]; };
  for(let i=0;i<s.length;i++){ const c=s[i]; if(q){ if(c==='"'){ if(s[i+1]==='"'){ b+='"'; i++; } else q=false; } else b+=c; } else if(c==='"') q=true; else if(c===","){ row.push(b); b=""; } else if(c==="\r"){} else if(c==="\n") end(); else b+=c; }
  if(b!==""||row.length) end(); return out; }
// 한 줄 → CSV 글자
const enc=a=>a.map(v=>{ v=String(v??""); return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }).join(",")+"\r\n";
const fit=(a,n)=>Array.from({length:Math.max(n,a.length)},(_,i)=>a[i]??"");
// 주소 글 → 도로명, 시작본번, 시작부번, 종료본번, 종료부번
function parts(s){ const t=(s||"").trim(); if(!t||t===NONE) return ["","","","",""]; const g=/^(.*?\S)\s+(\d+)(?:-(\d+))?(?:\s*([→↔↑←↓~])\s*(?:(\d+)(?:-(\d+))?)?)?$/.exec(t); if(!g) return [t,"","","",""]; return [g[1],g[2],g[3]||"0",g[5]||"",g[5]?(g[6]||"0"):""]; }
const keyOf=r=>(r[SERIAL]||"").trim()||"이름|"+(r[NAME]||"");
// csv=올린 CSV 바이트(없으면 null), rows·points=실시간 서버 내용, base=파일 이름 앞부분. 결과: files[{kind,name,text}], 점검·유지보수·신규 건수
// ver=올린 CSV의 판(시각): 그 전에 한 위치조정은 새 CSV가 대신하므로 뺌
function build(csv,rows,points,base,ver=0){
  const data=csv?dec(text(csv)):[], files=[], insp=[], maint=[], fix=[]; let miss=0;
  for(const v of Object.values(rows||{})){ let d; try{ d=JSON.parse(v.d); }catch(e){ continue; } if(d.cf){ if((v.t||0)>=ver&&+d.la>=30&&+d.la<=45&&+d.lo>=120&&+d.lo<=135) fix.push(d); } else if(d.mt){ if(d.del!==true&&Array.isArray(d.c)&&d.c.length>=18) maint.push(d); } else if(String(d.serial||"").trim()) insp.push(d); }
  const at=(a,b)=>(a.at||0)-(b.at||0); insp.sort(at); maint.sort(at); fix.sort(at);
  if(data.length>1){ const idx=new Map(); for(let i=1;i<data.length;i++){ const s=(data[i][SERIAL]||"").trim(); if(s) (idx.get(s)||idx.set(s,[]).get(s)).push(i); }
    const h=fit(data[0],18), drop=new Set(h.map((v,i)=>i>=18&&/^[xy]$/i.test(v.trim())?i:-1).filter(i=>i>=0)), cut=a=>drop.size?a.filter((_,i)=>!drop.has(i)):a; for(const d of fix){ const l=idx.get(String(d.cf).trim()), i=l&&l[(d.n||1)-1]; if(i===undefined) continue; const r=data[i]=[...data[i]]; r[LAT]=String(d.la); r[LNG]=String(d.lo); if(d.emd&&r.length>16) r[16]=String(d.emd); if(!d.back) for(const k of [5,DETAIL]) if(r[k]) r[k]=r[k].split(FLAG).join(""); } // 앱에서 카이스 좌표로 옮긴 위치
    const orig=data.map(r=>r), logs=new Map(); // UTMK x·y 칸은 좌표가 바뀌면 틀어지므로 기록 파일에서 뺌 (앱과 같음)
    for(const d of insp){ const l=idx.get(String(d.serial).trim()), i=l&&(l[(d.n||1)-1]??l[0]); if(i===undefined){ miss++; continue; } const r=data[i]=fit(data[i],SURVEY+1); r[SURVEY]=DONE;
      const a=fit(orig[i],Math.max(18,orig[i].length)); a[SURVEY]=DONE; a[DETAIL]=d.log!==undefined?d.log:(d.det||"").trim()||"빠른점검처리상세내용없음"; if(typeof d.la==="number"&&typeof d.lo==="number"){ a[LAT]=String(d.la); a[LNG]=String(d.lo); } logs.delete(i); logs.set(i,a); }
    files.push({kind:"csv",name:base+"_점검반영.csv",text:"\uFEFF"+data.map(enc).join("")});
    if(logs.size){ const lh=[...h]; if(!lh[DETAIL].trim()) lh[DETAIL]="점검세부내용"; files.push({kind:"log",name:base+"_점검내용기록파일.csv",text:"\uFEFF"+enc(cut(lh))+[...logs.values()].map(a=>enc(cut(a))).join("")}); }
    if(maint.length){ const mh=[...h]; if(!mh[DETAIL].trim()) mh[DETAIL]="점검내용"; const ch=cut(mh), by=new Map(); for(const r of orig.slice(1)) if(!by.has(keyOf(r))) by.set(keyOf(r),r);
      files.push({kind:"mt",name:base+"_유지보수용목록내용.csv",text:"\uFEFF"+enc([...ch,...TAIL])+maint.map(d=>{ const src=d.c.length<ch.length?by.get(d.mt):null, b=src?cut(fit(src,h.length)):[]; const c=Array.from({length:ch.length},(_,i)=>i<d.c.length?String(d.c[i]??""):b[i]??""); const loc=[0,1,2].map(i=>String((d.loc||[])[i]??"")); return enc([...c,...parts(c[ADDR]),...((c[KIND]||"").includes("도로명판")?parts(c[BACK]):["","","","",""]),...loc]); }).join("")}); } }
  const np=[]; for(const v of Object.values(points||{})){ try{ const a=JSON.parse(v.d); if(Array.isArray(a)&&String(a[0]??"").trim()) np.push(fit(a.map(x=>String(x??"")),NP.length).slice(0,NP.length)); }catch(e){} }
  if(np.length){ np.sort((a,b)=>a[0].localeCompare(b[0],"ko",{numeric:true})); files.push({kind:"np",name:base+"_신규선점.csv",text:"\uFEFF"+enc(NPO.map(i=>NP[i]))+np.map(r=>enc(NPO.map(i=>r[i]))).join("")}); }
  return {files,insp:insp.length-miss,maint:maint.length,news:np.length,miss}; }
root.MERGE={build,dec,enc,text}; if(typeof module!=="undefined") module.exports=root.MERGE;
})(typeof window!=="undefined"?window:globalThis);
