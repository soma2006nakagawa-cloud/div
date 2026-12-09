const detailRoot=document.getElementById("spotDetail");
const params=new URLSearchParams(location.search);
const spotId=params.get("id");
const spot=(window.COLLECTION_SPOTS||[]).find(item=>item.id===spotId);
window.ShibakoreCurrentSpot=spot||null;

function escapeHtml(value){
  return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
}

function render(){
  if(!spot){
    detailRoot.innerHTML=`<section class="detail-error"><h2>スポットが見つかりません</h2><p>図鑑からもう一度スポットを選んでください。</p><div class="detail-actions"><a class="book-action" href="collection.html">図鑑へ戻る <span>›</span></a></div></section>`;
    return;
  }

  document.title=`${spot.name} | しばコレ`;
  window.ShibakoreUser?.recordView(spot.id);
  const unlocked=new Set(window.CollectionTracker.getUnlocked()).has(spot.id);
  const category=escapeHtml(spot.category);
  const name=escapeHtml(spot.name);

  if(!unlocked){
    detailRoot.innerHTML=`
      <section class="locked-detail">
        <div class="lock">🔒</div>
        <h2>${name}</h2>
        <p>${spot.radius}m以内まで近づくと、写真・3Dモデル・説明が解放されます。</p>
        <div class="locked-preview"><span>未解放のコレクション</span></div>
      </section>
      <nav class="detail-actions" aria-label="スポットの操作">
        <button id="favoriteButton" class="favorite-action" type="button">♡ お気に入りに追加</button>
        <a class="map-action" href="map.html?spot=${encodeURIComponent(spot.id)}">🗺️ マップで探す <span>›</span></a>
        <a class="book-action" href="collection.html">📖 図鑑へ戻る <span>›</span></a>
      </nav>`;
    return;
  }

  const photo=spot.photo
    ?`<img src="${escapeHtml(spot.photo)}" alt="${name}の写真">`
    :`<div class="photo-placeholder">写真準備中</div>`;
  const gallery=Array.isArray(spot.gallery)&&spot.gallery.length
    ?`<section class="spot-detail-card">
        <h3>現地写真</h3>
        <div class="spot-gallery">
          ${spot.gallery.map((src,index)=>`<img src="${escapeHtml(src)}" alt="${name}の現地写真 ${index+1}">`).join("")}
        </div>
      </section>`
    :"";
  const destination=`map.html?spot=${encodeURIComponent(spot.id)}`;

  detailRoot.innerHTML=`
    <section class="spot-hero">
      ${photo}
      <span class="unlock-badge">✓ 解放済み</span>
      <div class="spot-title"><span class="category">${category}</span><h2>${name}</h2></div>
    </section>
    <section class="spot-detail-card">
      <h3>スポットについて</h3>
      <p>${escapeHtml(spot.description)}</p>
      <div class="spot-meta">
        <div><small>解放範囲</small><strong>${spot.radius}m以内</strong></div>
        <div><small>カテゴリー</small><strong>${category}</strong></div>
      </div>
    </section>
    ${gallery}
    <section class="spot-detail-card">
      <h3>3Dモデル</h3>
      <model-viewer src="${escapeHtml(spot.model)}" alt="${name}の3Dモデル" camera-controls auto-rotate shadow-intensity="1"></model-viewer>
    </section>
    <section class="spot-detail-card" id="reviewSection">
      <h3>みんなの口コミ</h3>
      <div id="reviewList" class="feature-list"><div class="feature-empty">読み込み中...</div></div>
      <form id="reviewForm" class="feature-form">
        <label>評価<select id="reviewRating"><option value="5">★★★★★</option><option value="4">★★★★☆</option><option value="3">★★★☆☆</option><option value="2">★★☆☆☆</option><option value="1">★☆☆☆☆</option></select></label>
        <label>感想<textarea id="reviewText" maxlength="500" placeholder="このスポットの感想"></textarea></label>
        <label>写真（任意・5MBまで）<input id="reviewPhoto" type="file" accept="image/*"></label>
        <button class="feature-button" type="submit">口コミを投稿</button>
      </form>
      <p id="reviewMessage" class="feature-message" role="status"></p>
    </section>
    <nav class="detail-actions" aria-label="スポットの操作">
      <button id="favoriteButton" class="favorite-action" type="button">♡ お気に入りに追加</button>
      <a class="map-action" href="${destination}">🗺️ ここまで歩く <span>›</span></a>
      <a class="ar-action" href="ar-tourism.html">📷 観光ARを開く <span>›</span></a>
      <a class="book-action" href="collection.html">📖 図鑑へ戻る <span>›</span></a>
    </nav>`;
}

window.addEventListener("collection-unlocked",event=>{
  if(event.detail.spots.some(item=>item.id===spotId))render();
});

render();
