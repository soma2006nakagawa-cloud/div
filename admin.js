import cloud from "./firebase-features.js";
import {
  formatManagedTime,
  mergeShelterSettings,
  settingsFromShelter,
  shelterStatus
} from "./shelter-settings.js";

const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const baseShelters=window.ShibakoreData.shelters();
let shelterOverrides=[];
let mergedShelters=[];
let selectedShelterId=null;

function message(id,text,type=""){
  const element=document.getElementById(id);
  if(!element)return;
  element.textContent=text;
  element.className=`feature-message ${type}`;
}

async function renderAnnouncements(){
  const root=document.getElementById("adminAnnouncements");
  const values=await cloud.listAnnouncements();
  root.innerHTML=values.map(item=>`<article class="review-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p><div class="feature-actions"><button class="feature-button danger" data-delete-announcement="${item.id}">削除</button></div></article>`).join("")||`<div class="feature-empty">お知らせはありません。</div>`;
}

async function renderSpots(){
  const root=document.getElementById("adminSpotList");
  const values=await cloud.listManagedSpots(true);
  root.innerHTML=values.map(item=>`<article class="review-card"><h3>${escapeHtml(item.icon||"📍")} ${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description||"")}</p><span class="badge ${item.published?"":"red"}">${item.published?"公開中":"下書き"}</span><div class="feature-actions"><button class="feature-button danger" data-delete-spot="${item.id}">削除</button></div></article>`).join("")||`<div class="feature-empty">追加スポットはありません。</div>`;
}

async function renderQuizzes(){
  const root=document.getElementById("adminQuizList");
  const values=await cloud.listManagedQuizzes(true);
  root.innerHTML=values.map(item=>`<article class="review-card"><h3>${escapeHtml(item.question)}</h3><p>正解：${escapeHtml(item.choices?.[item.answerIndex]||"")}</p><span class="badge ${item.published?"":"red"}">${item.published?"公開中":"下書き"}</span><div class="feature-actions"><button class="feature-button danger" data-delete-quiz="${item.id}">削除</button></div></article>`).join("")||`<div class="feature-empty">追加クイズはありません。</div>`;
}

async function renderReviews(){
  const root=document.getElementById("adminReviewList");
  const values=await cloud.listAdminReviews();
  root.innerHTML=values.map(item=>`<article class="review-card"><div class="review-head"><span class="review-avatar">${escapeHtml(item.avatarEmoji||"👤")}</span><div><h3>${escapeHtml(item.userName)}</h3><span class="badge ${item.status==="hidden"?"red":""}">${item.status==="hidden"?"非表示":"公開中"}</span></div></div><p>${escapeHtml(item.text)}</p><div class="feature-actions"><button class="feature-button secondary" data-review-status="${item.id}" data-next-status="${item.status==="hidden"?"visible":"hidden"}">${item.status==="hidden"?"再表示":"非表示"}</button><button class="feature-button danger" data-delete-review="${item.id}">削除</button></div></article>`).join("")||`<div class="feature-empty">口コミはありません。</div>`;
}

function populateShelterModels(){
  const select=document.getElementById("shelterEditorArModel");
  const values=[...new Map(baseShelters
    .filter(item=>item.ar?.model)
    .map(item=>[item.ar.model,{model:item.ar.model,name:item.name}])).values()];
  select.innerHTML=values.map(item=>`<option value="${escapeHtml(item.model)}">${escapeHtml(item.name)} — ${escapeHtml(item.model.split("/").pop())}</option>`).join("");
}

function renderShelterSummary(){
  const counts={open:0,preparing:0,closed:0,unknown:0};
  mergedShelters.forEach(item=>{
    const key=Object.hasOwn(counts,item.status)?item.status:"unknown";
    counts[key]+=1;
  });
  document.getElementById("shelterAdminSummary").innerHTML=`
    <div><strong>${counts.open}</strong><span>開設中</span></div>
    <div><strong>${counts.preparing}</strong><span>開設準備中</span></div>
    <div><strong>${counts.closed}</strong><span>閉鎖・未開設</span></div>
    <div><strong>${counts.unknown}</strong><span>情報未確認</span></div>`;
}

function filteredShelters(){
  const query=document.getElementById("shelterAdminSearch").value.normalize("NFKC").trim().toLowerCase();
  const filter=document.getElementById("shelterAdminFilter").value;
  return mergedShelters.filter(item=>{
    if(filter!=="all"&&item.status!==filter)return false;
    if(!query)return true;
    return [item.name,item.region,item.address,item.notes,item.statusNote]
      .some(value=>String(value||"").normalize("NFKC").toLowerCase().includes(query));
  });
}

function renderShelterList(){
  const root=document.getElementById("shelterAdminList");
  const values=filteredShelters();
  root.innerHTML=values.map(item=>{
    const state=shelterStatus(item.status);
    const update=item.managed?`<p>最終更新：${escapeHtml(formatManagedTime(item.managedUpdatedAt))}</p>`:"<p>固定JSONの初期設定</p>";
    return `<article class="shelter-admin-row">
      <div><h3>${escapeHtml(item.name)}</h3><div class="shelter-row-badges"><span class="shelter-status ${state.className}">${state.label}</span><span class="shelter-ar-state ${item.ar?.enabled===false?"off":""}">AR ${item.ar?.enabled===false?"OFF":"ON"}</span>${item.managed?'<span class="badge blue">変更あり</span>':""}</div><p>${escapeHtml(item.region||"")}　${escapeHtml(item.address||"")}</p>${update}</div>
      <button class="feature-button secondary" type="button" data-edit-shelter="${escapeHtml(item.id)}">編集</button>
    </article>`;
  }).join("")||`<div class="feature-empty">条件に合う避難所はありません。</div>`;
}

function closeShelterEditor(){
  selectedShelterId=null;
  document.getElementById("shelterAdminForm").hidden=true;
}

function openShelterEditor(id){
  const shelter=mergedShelters.find(item=>String(item.id)===String(id));
  if(!shelter)return;
  selectedShelterId=shelter.id;
  const values=settingsFromShelter(shelter);
  document.getElementById("shelterEditorId").value=shelter.id;
  document.getElementById("shelterEditorName").textContent=shelter.name;
  document.getElementById("shelterEditorAddress").textContent=`${shelter.region||""} ${shelter.address||""}`.trim();
  document.getElementById("shelterEditorStatus").value=values.status;
  document.getElementById("shelterEditorStatusNote").value=values.statusNote;
  document.getElementById("shelterEditorNotes").value=values.notes;
  document.getElementById("shelterEditorArEnabled").checked=values.arEnabled;
  document.getElementById("shelterEditorArRadius").value=values.arRadius;
  document.getElementById("shelterEditorArHeight").value=values.arHeight;
  document.getElementById("shelterEditorArModel").value=values.arModel;
  document.getElementById("resetShelterSettings").disabled=!shelter.managed;
  const editor=document.getElementById("shelterAdminForm");
  editor.hidden=false;
  editor.scrollIntoView({behavior:"smooth",block:"start"});
}

function editorSettings(){
  return {
    status:document.getElementById("shelterEditorStatus").value,
    statusNote:document.getElementById("shelterEditorStatusNote").value,
    notes:document.getElementById("shelterEditorNotes").value,
    arEnabled:document.getElementById("shelterEditorArEnabled").checked,
    arRadius:Number(document.getElementById("shelterEditorArRadius").value),
    arHeight:Number(document.getElementById("shelterEditorArHeight").value),
    arModel:document.getElementById("shelterEditorArModel").value
  };
}

async function refreshShelterSettings(){
  shelterOverrides=await cloud.listShelterSettings();
  mergedShelters=mergeShelterSettings(baseShelters,shelterOverrides);
  renderShelterSummary();
  renderShelterList();
}

const historyFieldLabels={
  status:"開設状況",statusNote:"開設状況メモ",notes:"特記事項",
  arEnabled:"AR表示",arRadius:"AR表示範囲",arHeight:"AR表示高さ",arModel:"ARモデル",reset:"初期設定へ戻す"
};

async function renderShelterHistory(){
  const root=document.getElementById("shelterHistoryList");
  const values=await cloud.listShelterUpdateHistory();
  root.innerHTML=values.map(item=>{
    const fields=(item.changedFields||[]).map(field=>historyFieldLabels[field]||field).join("、");
    const action=item.action==="reset"?"初期設定に戻しました":"設定を更新しました";
    return `<article class="shelter-history-item"><h3>${escapeHtml(item.shelterName||item.shelterId)}</h3><p>${action}</p><p>変更：${escapeHtml(fields||"設定")}</p><p>担当：${escapeHtml(item.updatedByName||"管理者")}</p><time>${escapeHtml(formatManagedTime(item.updatedAt))}</time></article>`;
  }).join("")||`<div class="feature-empty">更新履歴はまだありません。</div>`;
}

async function loadShelterAdmin(){
  populateShelterModels();
  await Promise.all([refreshShelterSettings(),renderShelterHistory()]);
  message("shelterAdminMessage",`${baseShelters.length}件の避難所を読み込みました。`,`success`);
}

document.getElementById("announcementForm").addEventListener("submit",async event=>{
  event.preventDefault();
  try{
    await cloud.createAnnouncement({title:document.getElementById("announcementTitle").value,body:document.getElementById("announcementBody").value,level:document.getElementById("announcementLevel").value});
    event.target.reset();
    message("announcementAdminMessage","公開しました。","success");
    await renderAnnouncements();
  }catch(error){message("announcementAdminMessage",error.message,"error")}
});

document.getElementById("spotAdminForm").addEventListener("submit",async event=>{
  event.preventDefault();
  try{
    await cloud.saveManagedSpot(null,{name:document.getElementById("adminSpotName").value.trim(),lat:Number(document.getElementById("adminSpotLat").value),lng:Number(document.getElementById("adminSpotLng").value),category:document.getElementById("adminSpotCategory").value.trim(),icon:document.getElementById("adminSpotIcon").value.trim()||"📍",description:document.getElementById("adminSpotDescription").value.trim(),published:document.getElementById("adminSpotPublished").checked});
    event.target.reset();
    document.getElementById("adminSpotPublished").checked=true;
    message("spotAdminMessage","スポットを保存しました。","success");
    await renderSpots();
  }catch(error){message("spotAdminMessage",error.message,"error")}
});

document.getElementById("quizAdminForm").addEventListener("submit",async event=>{
  event.preventDefault();
  try{
    const choices=[...document.querySelectorAll(".quiz-choice")].map(input=>input.value.trim());
    await cloud.saveManagedQuiz(null,{question:document.getElementById("adminQuizQuestion").value.trim(),choices,answerIndex:Number(document.getElementById("adminQuizAnswer").value),published:document.getElementById("adminQuizPublished").checked});
    event.target.reset();
    document.getElementById("adminQuizPublished").checked=true;
    message("quizAdminMessage","クイズを保存しました。","success");
    await renderQuizzes();
  }catch(error){message("quizAdminMessage",error.message,"error")}
});

document.getElementById("shelterAdminForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const shelter=mergedShelters.find(item=>item.id===selectedShelterId);
  if(!shelter)return;
  const button=document.getElementById("saveShelterSettings");
  button.disabled=true;
  message("shelterAdminMessage","避難所設定を保存しています…");
  try{
    await cloud.saveShelterSettings(shelter,editorSettings(),settingsFromShelter(shelter));
    await Promise.all([refreshShelterSettings(),renderShelterHistory()]);
    message("shelterAdminMessage",`${shelter.name}の設定を保存しました。`,`success`);
    openShelterEditor(shelter.id);
  }catch(error){message("shelterAdminMessage",error.message,"error")}
  finally{button.disabled=false}
});

document.getElementById("resetShelterSettings").addEventListener("click",async()=>{
  const shelter=mergedShelters.find(item=>item.id===selectedShelterId);
  if(!shelter||!shelter.managed)return;
  if(!confirm(`${shelter.name}の管理設定を削除して、app-data.jsonの初期設定に戻しますか？`))return;
  try{
    await cloud.resetShelterSettings(shelter,settingsFromShelter(shelter));
    await Promise.all([refreshShelterSettings(),renderShelterHistory()]);
    message("shelterAdminMessage",`${shelter.name}を初期設定に戻しました。`,`success`);
    openShelterEditor(shelter.id);
  }catch(error){message("shelterAdminMessage",error.message,"error")}
});

document.getElementById("closeShelterEditor").addEventListener("click",closeShelterEditor);
document.getElementById("shelterAdminSearch").addEventListener("input",renderShelterList);
document.getElementById("shelterAdminFilter").addEventListener("change",renderShelterList);

document.getElementById("adminContent").addEventListener("click",async event=>{
  try{
    const shelterEdit=event.target.closest("[data-edit-shelter]");
    const announcement=event.target.closest("[data-delete-announcement]");
    const spot=event.target.closest("[data-delete-spot]");
    const quiz=event.target.closest("[data-delete-quiz]");
    const reviewStatus=event.target.closest("[data-review-status]");
    const reviewDelete=event.target.closest("[data-delete-review]");
    if(shelterEdit){openShelterEditor(shelterEdit.dataset.editShelter);return}
    if(announcement&&!confirm("このお知らせを削除しますか？"))return;
    if(spot&&!confirm("この追加スポットを削除しますか？"))return;
    if(quiz&&!confirm("この追加クイズを削除しますか？"))return;
    if(reviewDelete&&!confirm("この口コミを削除しますか？"))return;
    if(announcement){await cloud.deleteAnnouncement(announcement.dataset.deleteAnnouncement);await renderAnnouncements()}
    else if(spot){await cloud.deleteManagedSpot(spot.dataset.deleteSpot);await renderSpots()}
    else if(quiz){await cloud.deleteManagedQuiz(quiz.dataset.deleteQuiz);await renderQuizzes()}
    else if(reviewStatus){await cloud.moderateReview(reviewStatus.dataset.reviewStatus,reviewStatus.dataset.nextStatus);await renderReviews()}
    else if(reviewDelete){await cloud.deleteReview(reviewDelete.dataset.deleteReview);await renderReviews()}
  }catch(error){alert(error.message)}
});

const user=await cloud.waitForAuth();
const gateMessage=document.getElementById("adminGateMessage");
if(!user){
  gateMessage.textContent="マイページからログインしてください。";
}else if(!(await cloud.isAdmin())){
  gateMessage.textContent="このアカウントには管理者権限がありません。Firebaseの admins コレクションに、次のUIDをドキュメントIDとして登録してください。";
  const uid=document.getElementById("adminUid");
  uid.hidden=false;
  uid.textContent=user.uid;
}else{
  gateMessage.textContent="管理者としてログイン中です。";
  document.getElementById("adminContent").hidden=false;
  const loaders=[
    renderAnnouncements(),renderSpots(),renderQuizzes(),renderReviews(),
    loadShelterAdmin().catch(error=>{
      message("shelterAdminMessage",`避難所管理を読み込めません：${error.message}`,"error");
      document.getElementById("shelterAdminList").innerHTML='<div class="feature-empty">Firestoreルールを確認してください。</div>';
      document.getElementById("shelterHistoryList").innerHTML='<div class="feature-empty">履歴を読み込めませんでした。</div>';
    })
  ];
  await Promise.allSettled(loaders);
}
