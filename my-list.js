const favoriteList=document.getElementById("favoritesList");
const historyList=document.getElementById("historyList");

function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char])}
function spotCard(spot,meta=""){
  const photo=spot.photo?`<img src="${escapeHtml(spot.photo)}" alt="">`:`<div class="feature-icon-box">📍</div>`;
  return `<a class="feature-item" href="spot-detail.html?id=${encodeURIComponent(spot.id)}">${photo}<div><h3>${escapeHtml(spot.name)}</h3><p>${escapeHtml(meta||spot.category)}</p></div><strong>›</strong></a>`;
}

function render(){
  const spots=window.COLLECTION_SPOTS||[];
  const favorites=window.ShibakoreUser.getFavorites();
  const favoriteSpots=favorites.map(id=>spots.find(spot=>spot.id===id)).filter(Boolean);
  favoriteList.innerHTML=favoriteSpots.length
    ?favoriteSpots.map(spot=>spotCard(spot,"お気に入り登録済み")).join("")
    :`<div class="feature-empty"><span>❤️</span>お気に入りはまだありません。</div>`;

  const visits=window.ShibakoreUser.getVisits();
  const values=Object.entries(visits).sort(([,a],[,b])=>Date.parse(b.lastVisited||0)-Date.parse(a.lastVisited||0));
  historyList.innerHTML=values.length?values.map(([id,visit])=>{
    const spot=spots.find(item=>item.id===id)||{id,name:visit.name||id,photo:"",category:"スポット"};
    const date=visit.lastVisited?new Date(visit.lastVisited).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}):"日時不明";
    return spotCard(spot,`最終訪問 ${date}・${Number(visit.count)||1}回`);
  }).join(""):`<div class="feature-empty"><span>📍</span>訪問履歴はまだありません。</div>`;
}

document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll("[data-tab]").forEach(item=>item.classList.toggle("active",item===button));
  document.querySelectorAll(".tab-panel").forEach(panel=>panel.classList.remove("active"));
  document.getElementById(`${button.dataset.tab}Panel`).classList.add("active");
}));
window.addEventListener("shibakore-user-updated",render);
window.addEventListener("shibakore-data-synced",render);
render();
