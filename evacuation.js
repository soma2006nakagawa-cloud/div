import {loadSheltersWithSettings,shelterStatus} from "./shelter-settings.js";

let map;
let shelters=await loadSheltersWithSettings();
let currentLat;
let currentLng;
let currentMarker;
let nearestMarker;
let routeLine;
let allMarkers=[];

const nearestInfo=document.getElementById("nearestInfo");
const nearestTitle=document.getElementById("nearestTitle");
const top5=document.getElementById("top5");

function escapeHtml(value){
  return String(value??"").replace(/[&<>"']/g,char=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

function distance(lat1,lng1,lat2,lng2){
  const R=6371;
  const dLat=(lat2-lat1)*Math.PI/180;
  const dLng=(lng2-lng1)*Math.PI/180;
  const a=Math.sin(dLat/2)**2+
    Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

function ensureMap(){
  if(map)return;
  map=L.map("map").setView([37.9478,139.3350],13);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    attribution:"© OpenStreetMap contributors",
    maxZoom:19
  }).addTo(map);
}

function clearMapLayers(){
  allMarkers.forEach(item=>map.removeLayer(item.marker));
  allMarkers=[];
  if(currentMarker){map.removeLayer(currentMarker);currentMarker=null}
  if(nearestMarker){map.removeLayer(nearestMarker);nearestMarker=null}
  if(routeLine){map.removeLayer(routeLine);routeLine=null}
}

function addShelterMarkers(){
  shelters.forEach(shelter=>{
    const state=shelterStatus(shelter.status);
    const statusText=`<br><span class="shelter-status-label ${state.className}">${state.label}</span>${shelter.statusNote?` ${escapeHtml(shelter.statusNote)}`:""}`;
    const note=shelter.notes?`<br><span class="shelter-note">注意：${escapeHtml(shelter.notes)}</span>`:"";
    const marker=L.marker([Number(shelter.lat),Number(shelter.lng)])
      .addTo(map)
      .bindPopup(`<b>${escapeHtml(shelter.name)}</b>${statusText}<br>${escapeHtml(shelter.address)}${shelter.region?`<br>地域：${escapeHtml(shelter.region)}`:""}${Number.isFinite(shelter.distance)?`<br>${shelter.distance.toFixed(2)} km`:""}${note}`);
    allMarkers.push({shelter,marker});
  });
}

function showShelterOverview(){
  ensureMap();
  clearMapLayers();
  addShelterMarkers();
  const bounds=L.latLngBounds(shelters.map(shelter=>[Number(shelter.lat),Number(shelter.lng)]));
  if(bounds.isValid())map.fitBounds(bounds,{padding:[25,25]});
}

function focusShelter(id){
  ensureMap();
  const item=allMarkers.find(entry=>String(entry.shelter.id)===String(id));
  if(!item)return;
  map.setView(item.marker.getLatLng(),17);
  item.marker.openPopup();
  document.getElementById("map").closest(".card").scrollIntoView({behavior:"smooth",block:"center"});
}

function showNearest(shelter){
  const state=shelterStatus(shelter.status);
  const phone=shelter.phone
    ?`<a href="tel:${escapeHtml(String(shelter.phone).replace(/[^0-9+]/g,""))}">${escapeHtml(shelter.phone)}</a>`
    :"不明";
  const notice=shelter.notes
    ?`<p class="shelter-alert"><b>特記事項</b><br>${escapeHtml(shelter.notes)}</p>`
    :"";
  nearestInfo.innerHTML=`
    <h3>${escapeHtml(shelter.name)}</h3>
    <p><span class="shelter-status-label ${state.className}">${state.label}</span>${shelter.statusNote?`<br>${escapeHtml(shelter.statusNote)}`:""}</p>
    <p><b>地域</b><br>${escapeHtml(shelter.region||"不明")}</p>
    <p><b>住所</b><br>${escapeHtml(shelter.address||"住所不明")}</p>
    <p><b>電話番号</b><br>${phone}</p>
    <p><b>収容人数</b><br>${shelter.capacity??"不明"} 人</p>
    <p><b>距離</b><br>${shelter.distance.toFixed(2)} km</p>
    ${notice}
    <button id="focusNearestButton" type="button">この画面の地図で確認</button>`;
  document.getElementById("focusNearestButton").addEventListener("click",()=>focusShelter(shelter.id));
}

function showTop5(values){
  top5.innerHTML=values.slice(0,5).map((shelter,index)=>{
    const state=shelterStatus(shelter.status);
    return `<li><b>${index+1}位：${escapeHtml(shelter.name)}</b> <span class="shelter-status-label ${state.className}">${state.label}</span><br>${escapeHtml(shelter.region||"")} ${escapeHtml(shelter.address)}<br>${shelter.distance.toFixed(2)} km</li>`;
  }
  ).join("");
}

function drawMap(nearest){
  ensureMap();
  clearMapLayers();
  addShelterMarkers();
  currentMarker=L.circleMarker([currentLat,currentLng],{
    radius:8,color:"#1976d2",fillColor:"#1976d2",fillOpacity:1
  }).addTo(map).bindPopup("📍 現在地");
  nearestMarker=L.circleMarker([nearest.lat,nearest.lng],{
    radius:10,color:"#e6424a",fillColor:"#e6424a",fillOpacity:1
  }).addTo(map).bindPopup(`最寄り避難所<br>${escapeHtml(nearest.name)}`);
  routeLine=L.polyline([[currentLat,currentLng],[nearest.lat,nearest.lng]],{
    color:"#e6424a",weight:4,dashArray:"8 7"
  }).addTo(map);
  map.fitBounds(routeLine.getBounds(),{padding:[50,50]});
}

function findNearest(){
  shelters.forEach(shelter=>{
    shelter.distance=distance(currentLat,currentLng,Number(shelter.lat),Number(shelter.lng));
  });
  shelters.sort((a,b)=>a.distance-b.distance);
  const openShelters=shelters.filter(item=>item.status==="open");
  const availableShelters=shelters.filter(item=>item.status!=="closed"&&item.status!=="preparing");
  const candidates=openShelters.length?openShelters:(availableShelters.length?availableShelters:shelters);
  const nearest=candidates[0];
  nearestTitle.textContent=openShelters.length?"最寄りの開設中避難所":"最寄りの登録避難所";
  showNearest(nearest);
  showTop5(candidates);
  drawMap(nearest);
}

function getLocation(){
  if(!shelters.length){nearestInfo.textContent="避難所データがありません。";return;}
  const retry=document.getElementById("skEvacRetry");
  retry.disabled=true;
  nearestInfo.textContent="現在地を取得しています...";
  if(!navigator.geolocation){
    nearestInfo.innerHTML='<p class="error">位置情報に対応していません。地図から避難所を確認してください。</p>';
    retry.disabled=false;
    showShelterOverview();
    return;
  }
  navigator.geolocation.getCurrentPosition(position=>{
    retry.disabled=false;
    currentLat=position.coords.latitude;
    currentLng=position.coords.longitude;
    findNearest();
  },()=>{
    retry.disabled=false;
    nearestInfo.innerHTML='<p class="error">位置情報を取得できません。許可後に再取得してください。地図から避難所を確認できます。</p>';
    showShelterOverview();
  },{enableHighAccuracy:true,maximumAge:0,timeout:10000});
}

document.getElementById("skEvacRetry").addEventListener("click",getLocation);
if(shelters.length){
  getLocation();
}else{
  nearestInfo.innerHTML='<p class="error">避難所データがありません</p>';
}
