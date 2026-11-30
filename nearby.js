const nearbyList=document.getElementById("nearbyList");
const locationStatus=document.getElementById("locationStatus");
const retryButton=document.getElementById("retryButton");
const fallbackButton=document.getElementById("fallbackButton");
const nearbyCount=document.getElementById("nearbyCount");

const categoryIcons={
  "歴史":"🏯",
  "自然":"🌳",
  "ごはん":"🍴",
  "芸術・文化":"🎨",
  "その他":"📍"
};

let lastLocation=null;

function escapeHtml(value){
  return String(value).replace(/[&<>"']/g,char=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

function formatDistance(distance){
  if(distance<1000)return `${Math.round(distance)}m`;
  return `${(distance/1000).toFixed(1)}km`;
}

function getUnlocked(){
  if(window.CollectionTracker)return new Set(window.CollectionTracker.getUnlocked());
  try{
    const value=JSON.parse(localStorage.getItem("unlockedCollection"));
    return new Set(Array.isArray(value)?value:[]);
  }catch(error){
    return new Set();
  }
}

function renderNearby(latitude,longitude,accuracy,isFallback=false){
  lastLocation={latitude,longitude,accuracy,isFallback};

  if(window.CollectionTracker&&!isFallback){
    window.CollectionTracker.unlockAt(latitude,longitude);
  }

  const spots=window.COLLECTION_SPOTS||[];
  const distanceMeters=window.CollectionTracker
    ?window.CollectionTracker.distanceMeters
    :(lat1,lng1,lat2,lng2)=>{
      const R=6371000;
      const rad=value=>value*Math.PI/180;
      const dLat=rad(lat2-lat1);
      const dLng=rad(lng2-lng1);
      const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLng/2)**2;
      return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    };

  const nearest=spots
    .map(spot=>({...spot,distance:distanceMeters(latitude,longitude,spot.lat,spot.lng)}))
    .sort((a,b)=>a.distance-b.distance)
    .slice(0,5);
  const unlocked=getUnlocked();

  nearbyCount.textContent=`${nearest.length}件`;
  locationStatus.textContent=isFallback
    ?"新発田駅を基準に表示しています"
    :`現在地を取得しました${Number.isFinite(accuracy)?`（精度 約${Math.round(accuracy)}m）`:""}`;

  if(!nearest.length){
    nearbyList.innerHTML='<div class="nearby-error">表示できるスポットがありません。</div>';
    return;
  }

  nearbyList.innerHTML=nearest.map((spot,index)=>{
    const name=escapeHtml(spot.name);
    const category=escapeHtml(spot.category);
    const icon=categoryIcons[spot.category]||"📍";
    const photo=spot.photo
      ?`<img src="${escapeHtml(spot.photo)}" alt="${name}の写真">`
      :`<div class="photo-placeholder" aria-label="写真準備中">${icon}</div>`;
    const isUnlocked=unlocked.has(spot.id);
    const remaining=Math.max(0,Math.ceil(spot.distance-spot.radius));
    const state=isUnlocked
      ?'<p class="unlock-state unlocked">✓ 図鑑解放済み</p>'
      :`<p class="unlock-state">あと約${remaining}mで図鑑解放</p>`;
    const destination=`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=walking`;

    return `
      <article class="nearby-card">
        <div class="nearby-photo">
          ${photo}
          <span class="nearby-rank">${index+1}</span>
        </div>
        <div class="nearby-card-body">
          <div class="nearby-meta">
            <span class="nearby-category">${icon} ${category}</span>
            <span class="nearby-distance">約${formatDistance(spot.distance)}</span>
          </div>
          <h3>${name}</h3>
          ${state}
        </div>
        <div class="nearby-actions">
          <a class="walk-link" href="${destination}" target="_blank" rel="noopener">ここまで歩く</a>
          <a class="detail-link" href="spot-detail.html?id=${encodeURIComponent(spot.id)}">図鑑を見る</a>
        </div>
      </article>`;
  }).join("");
}

function showLocationError(message){
  locationStatus.textContent=message;
  nearbyList.innerHTML=`<div class="nearby-error">${escapeHtml(message)}<br>位置情報を許可して「再取得」を押してください。</div>`;
  nearbyCount.textContent="—";
  fallbackButton.hidden=false;
}

function requestLocation(){
  retryButton.disabled=true;
  fallbackButton.hidden=true;
  locationStatus.textContent="位置情報を取得しています...";
  nearbyList.innerHTML='<div class="nearby-loading">スポットを探しています...</div>';

  if(!navigator.geolocation){
    retryButton.disabled=false;
    showLocationError("この端末では位置情報を利用できません。");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    position=>{
      retryButton.disabled=false;
      renderNearby(
        position.coords.latitude,
        position.coords.longitude,
        position.coords.accuracy
      );
    },
    error=>{
      retryButton.disabled=false;
      const message=error.code===1
        ?"位置情報の利用が許可されていません。"
        :"現在地を取得できませんでした。";
      showLocationError(message);
    },
    {enableHighAccuracy:true,maximumAge:5000,timeout:15000}
  );
}

retryButton.addEventListener("click",requestLocation);
fallbackButton.addEventListener("click",()=>{
  fallbackButton.hidden=true;
  renderNearby(37.94413,139.33510,null,true);
});

window.addEventListener("collection-unlocked",()=>{
  if(lastLocation){
    renderNearby(
      lastLocation.latitude,
      lastLocation.longitude,
      lastLocation.accuracy,
      lastLocation.isFallback
    );
  }
});

requestLocation();
