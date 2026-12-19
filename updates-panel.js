const $=id=>document.getElementById(id), owner=$('editor'), section=$('direct-updates'), panel=$('direct-update-review');
const project='https://twsjbaxsssqdwbvujjrc.supabase.co';
const valid=v=>typeof v==='string'&&v.length<=512&&/^https:\/\/((www\.)?mediafire\.com\/file\/[a-zA-Z0-9]+(\/[a-zA-Z0-9_.~%+-]+){0,2}\/?|t\.me\/[a-zA-Z][a-zA-Z0-9_]{4,31}\/[1-9][0-9]*)$/.test(v);
const direct=v=>typeof v==='string'&&v.length<=512&&/^https:\/\/download[0-9]{1,5}\.mediafire\.com\/(?:[A-Za-z0-9_-]{1,128}\/){1,4}[A-Za-z0-9_.-]{1,128}\.apk$/.test(v);
const isDigest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validPair=(url,hash)=>hash?direct(url)&&isDigest(hash):valid(url);
const token=()=>{try{const a=JSON.parse(localStorage.getItem('sawtiyat-panel-v1')||'null');return typeof a?.access_token==='string'?a.access_token:null;}catch{return null;}};
const alive=()=>!owner.hidden&&Boolean(token());
let current=null,preview=null,busy=false,seq=0,loaded=false;
const status=t=>$('direct-update-status').textContent=t;
async function rpc(action,data){
 if(!alive())throw Error('owner_required');
 const r=await fetch(project+'/rest/v1/rpc/'+action,{method:'POST',body:JSON.stringify(data),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'content-type':'application/json',authorization:'Bearer '+token(),apikey:section.dataset.publicId}});
 if(!r.ok)throw Error(r.status===403||r.status===401?'owner_required':'reload');
 return r.json();
}
async function load(){const g=++seq;loaded=false;update();try{const r=await rpc('sawtiyat_direct_update_owner',{});if(!alive()||g!==seq)return;
 if(r!==null&&(!Number.isInteger(r.versionCode)||!validPair(r.url,r.apkSha256)||typeof r.revision!=='string'))throw Error('reload');
 current=r;loaded=true;$('direct-version').value=r?.versionCode??'';$('direct-url').value=r?.url??'';$('direct-apk-digest').value=r?.apkSha256??'';syncDigest();status(r?'يوجد إعلان تحديث منشور.':'لا يوجد تحديث منشور حاليًا.');
 }catch(e){if(alive()&&g===seq)status('تعذّر تحميل حالة التحديث. جرّب تحديث الصفحة.');}finally{update();}}
function update(){$('direct-preview').disabled=!loaded||busy;$('direct-remove').disabled=!loaded||!current||busy;$('direct-confirm').disabled=busy||!preview||!$('direct-confirm-check').checked;$('direct-cancel').disabled=busy;}
function syncDigest(){const flag=direct($('direct-url').value.trim());$('direct-digest-row').hidden=!flag;$('direct-apk-digest').required=flag;if(!flag)$('direct-apk-digest').value='';}
$('direct-url').addEventListener('input',syncDigest);
function review(item){if(!loaded||busy||panel.open)return;preview=Object.freeze({...item,revision:current?.revision??null});$('direct-confirm-check').checked=false;
 $('direct-review-text').textContent=item.version===null?'سيختفي إعلان التحديث ولن تتغيّر أي تسجيلات.':`الإصدار ${item.version}. يظهر الإعلان فقط لمن لديه إصدار أقدم ويفتح نسخة التحميل الخارجي وهو متصل.`;
 $('direct-reviewed-url').hidden=item.url===null;$('direct-reviewed-url').textContent=item.url??'';if(item.digest)$('direct-reviewed-url').textContent+="\nSHA-256: "+item.digest;
 $('direct-confirm').textContent=item.version===null?'تأكيد إلغاء إعلان التحديث':'تأكيد نشر إعلان التحديث';$('direct-review-status').textContent='';update();panel.showModal();}
$('direct-update-form').onsubmit=e=>{e.preventDefault();const version=$('direct-version').valueAsNumber,url=$('direct-url').value.trim(),digest=$('direct-apk-digest').value.trim().toLowerCase()||null;if(!Number.isInteger(version)||version<1||version>2100000000||!validPair(url,digest)){status('أدخل رقم الإصدار ورابط تحميل HTTPS صالحًا من MediaFire أو رابط منشور تيليجرام.');return;}review({version,url,digest});};
$('direct-remove').onclick=()=>review({version:null,url:null,digest:null});
function close(){if(busy)return;preview=null;if(panel.open)panel.close();update();}
$('direct-cancel').onclick=close;panel.addEventListener('cancel',e=>{e.preventDefault();close();});$('direct-confirm-check').onchange=update;
$('direct-confirm').onclick=async()=>{if(!preview||busy||!$('direct-confirm-check').checked)return;const stable=preview;busy=true;update();try{
 if(await rpc('sawtiyat_direct_update_commit_v2',{expected:stable.revision,next_version:stable.version,next_url:stable.url,next_apk_sha256:stable.digest,confirm:true})!==true)throw Error('reload');
 busy=false;close();await load();
 }catch(e){$('direct-review-status').textContent='تعذّر تأكيد الإجراء. تحقّق من الحالة الحالية قبل المحاولة مرة أخرى.';$('direct-confirm-check').checked=false;}finally{busy=false;update();}};
function session(){const show=alive();if(section.hidden===!show)return;section.hidden=!show;if(show)load();else{++seq;current=null;preview=null;loaded=false;busy=false;close();$('direct-update-form').reset();status('');}}
new MutationObserver(session).observe(owner,{attributes:true,attributeFilter:['hidden']});session();
