import cloud from "./firebase-features.js";
const spot=window.ShibakoreCurrentSpot;
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);

function renderFavorite(){
  const button=document.getElementById("favoriteButton");
  if(!button||!spot)return;
  const favorite=window.ShibakoreUser.isFavorite(spot.id);
  button.classList.toggle("active",favorite);
  button.textContent=favorite?"♥ お気に入り登録済み":"♡ お気に入りに追加";
}

document.getElementById("favoriteButton")?.addEventListener("click",()=>{
  window.ShibakoreUser.toggleFavorite(spot.id);
  renderFavorite();
});

async function renderReviews(){
  const root=document.getElementById("reviewList");
  if(!root||!spot)return;
  try{
    const reviews=await cloud.listReviews(spot.id);
    const user=cloud.getCurrentUser();
    root.innerHTML=reviews.length?reviews.map(review=>`<article class="review-card"><div class="review-head"><span class="review-avatar">${escapeHtml(review.avatarEmoji||"👤")}</span><div><h3>${escapeHtml(review.userName||"しばコレユーザー")}</h3><div class="review-stars">${"★".repeat(Number(review.rating)||0)}${"☆".repeat(5-(Number(review.rating)||0))}</div></div></div><p>${escapeHtml(review.text)}</p>${review.photoUrl?`<img class="review-photo" src="${escapeHtml(review.photoUrl)}" alt="口コミ写真" loading="lazy">`:""}${user?.uid===review.userId?`<div class="feature-actions"><button class="feature-button danger" type="button" data-delete-review="${review.id}">削除</button></div>`:""}</article>`).join(""):`<div class="feature-empty"><span>📝</span>最初の口コミを投稿してみましょう。</div>`;
  }catch(error){root.innerHTML=`<div class="feature-empty">口コミを取得できませんでした。</div>`}
}

document.getElementById("reviewForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const message=document.getElementById("reviewMessage");
  const button=event.submitter;
  try{
    if(!cloud.getCurrentUser())throw new Error("口コミの投稿にはログインが必要です。");
    button.disabled=true;
    message.textContent="投稿しています...";
    await cloud.addReview({spotId:spot.id,rating:document.getElementById("reviewRating").value,text:document.getElementById("reviewText").value,file:document.getElementById("reviewPhoto").files[0]||null});
    event.target.reset();
    message.textContent="口コミを投稿しました。";
    message.className="feature-message success";
    await renderReviews();
  }catch(error){message.textContent=error.code==="storage/unauthorized"?"写真の保存先が未設定です。写真を外して再度投稿してください。":error.message;message.className="feature-message error"}
  finally{button.disabled=false}
});

document.getElementById("reviewList")?.addEventListener("click",async event=>{
  const button=event.target.closest("[data-delete-review]");
  if(!button||!confirm("この口コミを削除しますか？"))return;
  try{await cloud.deleteReview(button.dataset.deleteReview);await renderReviews()}
  catch(error){document.getElementById("reviewMessage").textContent=error.message}
});

renderFavorite();
renderReviews();
