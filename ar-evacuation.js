import {loadSheltersWithSettings,shelterStatus} from "./shelter-settings.js";

"use strict";

(async function(){
  const DEFAULT_RADIUS=300;
  const DEFAULT_HEIGHT=3;
  const shelters=(await loadSheltersWithSettings())
    .filter(item=>Number.isFinite(Number(item.lat))&&Number.isFinite(Number(item.lng)));
  const scene=document.getElementById("arScene");
  const status=document.getElementById("arStatus");
  const gpsBadge=document.getElementById("gpsBadge");
  const nearestCard=document.getElementById("nearestCard");
  const nearestName=document.getElementById("nearestName");
  const nearestDistance=document.getElementById("nearestDistance");
  const shelterNotice=document.getElementById("shelterNotice");
  let activeEntity=null;
  let activeShelterId=null;
  let watchId=null;

  if(window.AFRAME&&!AFRAME.components["face-camera-y"]){
    AFRAME.registerComponent("face-camera-y",{
      init(){
        this.cameraPosition=new THREE.Vector3();
        this.entityPosition=new THREE.Vector3();
      },
      tick(){
        const camera=this.el.sceneEl&&this.el.sceneEl.camera;
        if(!camera)return;
        camera.getWorldPosition(this.cameraPosition);
        this.el.object3D.getWorldPosition(this.entityPosition);
        const dx=this.cameraPosition.x-this.entityPosition.x;
        const dz=this.cameraPosition.z-this.entityPosition.z;
        if(Math.abs(dx)+Math.abs(dz)<0.001)return;
        this.el.object3D.rotation.y=Math.atan2(dx,dz);
      }
    });
  }

  function distanceMeters(lat1,lng1,lat2,lng2){
    const earthRadius=6371000;
    const radians=value=>value*Math.PI/180;
    const deltaLat=radians(lat2-lat1);
    const deltaLng=radians(lng2-lng1);
    const a=Math.sin(deltaLat/2)**2+
      Math.cos(radians(lat1))*Math.cos(radians(lat2))*Math.sin(deltaLng/2)**2;
    return earthRadius*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  }

  function formatDistance(meters){
    return meters<1000?`${Math.round(meters)} m`:`${(meters/1000).toFixed(1)} km`;
  }

  function setBadge(label,state="ready"){
    gpsBadge.textContent=label;
    gpsBadge.classList.toggle("is-waiting",state==="waiting");
    gpsBadge.classList.toggle("is-error",state==="error");
  }

  function removeActiveEntity(){
    if(activeEntity){
      activeEntity.remove();
      activeEntity=null;
    }
    activeShelterId=null;
  }

  function showNearest(shelter,meters){
    const state=shelterStatus(shelter.status);
    nearestName.textContent=shelter.name;
    nearestDistance.textContent=formatDistance(meters);
    nearestCard.hidden=false;
    const details=[`開設状況：${state.label}`];
    if(shelter.statusNote)details.push(shelter.statusNote);
    if(shelter.notes)details.push(`注意：${shelter.notes}`);
    shelterNotice.textContent=details.join(" / ");
    shelterNotice.hidden=false;
  }

  function modelCandidates(value){
    const original=String(value||"").trim().replace(/^\.\//,"");
    if(!original)return [];
    const fileName=original.split("/").pop();
    if(!fileName)return [original];

    // 現行ZIPでは避難所GLBがルート直下、旧データでは hinan/ 配下を
    // 指している。どちらの配置でも動くよう、実在する可能性が高い順に試す。
    return [...new Set([fileName,`hinan/${fileName}`,original])];
  }

  function setModelSource(model,path){
    model.removeAttribute("gltf-model");
    window.setTimeout(()=>{
      if(model.isConnected)model.setAttribute("gltf-model",`url(${path})`);
    },60);
  }

  function createShelterEntity(shelter){
    const ar=shelter.ar||{};
    if(!ar.model)return null;

    const candidates=modelCandidates(ar.model);
    if(!candidates.length)return null;

    const place=document.createElement("a-entity");
    place.dataset.shelterId=String(shelter.id);
    place.setAttribute("gps-entity-place",`latitude:${Number(shelter.lat)};longitude:${Number(shelter.lng)};`);
    place.setAttribute("face-camera-y","");

    const floating=document.createElement("a-entity");
    const height=Number.isFinite(Number(ar.height))?Number(ar.height):DEFAULT_HEIGHT;
    const low=height-0.28;
    const high=height+0.28;
    floating.setAttribute("position",`0 ${height} 0`);
    floating.setAttribute("animation",`property:position;from:0 ${low} 0;to:0 ${high} 0;dir:alternate;loop:true;dur:1800;easing:easeInOutSine`);

    // GLBの読込中や失敗時も避難所の位置が分かるARリング。
    const beacon=document.createElement("a-entity");
    beacon.setAttribute("geometry","primitive:torus;radius:1.45;radiusTubular:0.055;segmentsTubular:24");
    beacon.setAttribute("material","color:#ff4f5e;emissive:#8f101d;opacity:0.9;transparent:true;side:double");
    beacon.setAttribute("rotation","90 0 0");
    beacon.setAttribute("position","0 -0.2 0");
    beacon.setAttribute("animation","property:scale;from:0.86 0.86 0.86;to:1.12 1.12 1.12;dir:alternate;loop:true;dur:1050;easing:easeInOutSine");
    floating.appendChild(beacon);

    const model=document.createElement("a-entity");
    model.setAttribute("scale",ar.scale||"1 1 1");
    model.setAttribute("rotation","0 90 0");
    model.setAttribute("animation__turn","property:rotation;from:0 90 0;to:0 450 0;loop:true;dur:30000;easing:linear");
    let candidateIndex=0;
    model.addEventListener("model-loaded",()=>{
      if(activeShelterId===shelter.id){
        status.textContent="避難所マーカーを表示しています。周囲をゆっくり見回してください。";
      }
    });
    model.addEventListener("model-error",()=>{
      if(activeShelterId!==shelter.id)return;
      candidateIndex+=1;
      if(candidateIndex<candidates.length){
        status.textContent="3Dモデルの保存場所を確認中です…";
        setModelSource(model,candidates[candidateIndex]);
        return;
      }
      status.textContent=`3Dモデル（${candidates[0]}）を読み込めませんでした。赤いリングが避難所の位置です。`;
    });

    floating.appendChild(model);
    place.appendChild(floating);
    scene.appendChild(place);
    setModelSource(model,candidates[0]);
    return place;
  }

  function activateShelter(shelter){
    if(activeShelterId===shelter.id&&activeEntity)return;
    removeActiveEntity();
    activeShelterId=shelter.id;
    activeEntity=createShelterEntity(shelter);
    if(activeEntity)status.textContent="3Dモデルを読み込んでいます…";
    else status.textContent="この避難所の3Dモデルが設定されていません。";
  }

  function handlePosition(position){
    if(!shelters.length){
      setBadge("データなし","error");
      status.textContent="避難所データを読み込めませんでした。";
      return;
    }

    const latitude=position.coords.latitude;
    const longitude=position.coords.longitude;
    const arCandidates=shelters.filter(shelter=>shelter.ar?.enabled!==false&&shelter.status!=="closed"&&shelter.status!=="preparing");
    const openCandidates=arCandidates.filter(shelter=>shelter.status==="open");
    const candidates=openCandidates.length?openCandidates:arCandidates;
    if(!candidates.length){
      removeActiveEntity();
      setBadge("表示対象なし","error");
      nearestCard.hidden=true;
      shelterNotice.hidden=true;
      status.textContent="現在、AR表示できる避難所がありません。避難所一覧で開設状況を確認してください。";
      return;
    }
    const ranked=candidates.map(shelter=>({
      shelter,
      meters:distanceMeters(latitude,longitude,Number(shelter.lat),Number(shelter.lng))
    })).sort((a,b)=>a.meters-b.meters);
    const nearest=ranked[0];
    const accuracy=Math.round(position.coords.accuracy||0);
    const radius=Number(nearest.shelter.ar&&nearest.shelter.ar.radius)||DEFAULT_RADIUS;

    setBadge(accuracy?`精度 ±${accuracy}m`:"GPS取得済み");
    showNearest(nearest.shelter,nearest.meters);

    if(nearest.meters<=radius){
      activateShelter(nearest.shelter);
    }else{
      removeActiveEntity();
      status.textContent=`最寄り避難所まで${formatDistance(nearest.meters)}です。${radius}m以内に近づくと3Dマーカーが浮かびます。`;
    }
  }

  function handleLocationError(error){
    removeActiveEntity();
    setBadge("位置情報エラー","error");
    const messages={
      1:"位置情報が許可されていません。ブラウザのサイト設定で位置情報を許可してください。",
      2:"現在地を取得できません。屋外へ移動して再読み込みしてください。",
      3:"現在地の取得に時間がかかっています。GPSを有効にして再読み込みしてください。"
    };
    status.textContent=messages[error.code]||"現在地を取得できませんでした。";
  }

  if(!navigator.geolocation){
    handleLocationError({code:2});
  }else{
    setBadge("GPS待機中","waiting");
    watchId=navigator.geolocation.watchPosition(handlePosition,handleLocationError,{
      enableHighAccuracy:true,
      maximumAge:3000,
      timeout:15000
    });
  }

  window.addEventListener("pagehide",()=>{
    if(watchId!==null)navigator.geolocation.clearWatch(watchId);
  },{once:true});
})();
