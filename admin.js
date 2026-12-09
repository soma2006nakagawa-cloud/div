import cloud from "./firebase-features.js";
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
function message(id,text,type=""){const element=document.getElementById(id);element.textContent=text;element.className=`feature-message ${type}`}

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

document.getElementById("announcementForm").addEventListener("submit",async event=>{event.preventDefault();try{await cloud.createAnnouncement({title:document.getElementById("announcementTitle").value,body:document.getElementById("announcementBody").value,level:document.getElementById("announcementLevel").value});event.target.reset();message("announcementAdminMessage","公開しました。","success");await renderAnnouncements()}catch(error){message("announcementAdminMessage",error.message,"error")}});
document.getElementById("spotAdminForm").addEventListener("submit",async event=>{event.preventDefault();try{await cloud.saveManagedSpot(null,{name:document.getElementById("adminSpotName").value.trim(),lat:Number(document.getElementById("adminSpotLat").value),lng:Number(document.getElementById("adminSpotLng").value),category:document.getElementById("adminSpotCategory").value.trim(),icon:document.getElementById("adminSpotIcon").value.trim()||"📍",description:document.getElementById("adminSpotDescription").value.trim(),published:document.getElementById("adminSpotPublished").checked});event.target.reset();document.getElementById("adminSpotPublished").checked=true;message("spotAdminMessage","スポットを保存しました。","success");await renderSpots()}catch(error){message("spotAdminMessage",error.message,"error")}});
document.getElementById("quizAdminForm").addEventListener("submit",async event=>{event.preventDefault();try{const choices=[...document.querySelectorAll(".quiz-choice")].map(input=>input.value.trim());await cloud.saveManagedQuiz(null,{question:document.getElementById("adminQuizQuestion").value.trim(),choices,answerIndex:Number(document.getElementById("adminQuizAnswer").value),published:document.getElementById("adminQuizPublished").checked});event.target.reset();document.getElementById("adminQuizPublished").checked=true;message("quizAdminMessage","クイズを保存しました。","success");await renderQuizzes()}catch(error){message("quizAdminMessage",error.message,"error")}});

document.getElementById("adminContent").addEventListener("click",async event=>{
  try{
    const announcement=event.target.closest("[data-delete-announcement]");
    const spot=event.target.closest("[data-delete-spot]");
    const quiz=event.target.closest("[data-delete-quiz]");
    const reviewStatus=event.target.closest("[data-review-status]");
    const reviewDelete=event.target.closest("[data-delete-review]");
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
if(!user)gateMessage.textContent="マイページからログインしてください。";
else if(!(await cloud.isAdmin())){
  gateMessage.textContent="このアカウントには管理者権限がありません。Firebaseの admins コレクションに、次のUIDをドキュメントIDとして登録してください。";
  const uid=document.getElementById("adminUid");uid.hidden=false;uid.textContent=user.uid;
}else{
  gateMessage.textContent="管理者としてログイン中です。";
  document.getElementById("adminContent").hidden=false;
  await Promise.all([renderAnnouncements(),renderSpots(),renderQuizzes(),renderReviews()]);
}
