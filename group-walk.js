import cloud from "./firebase-features.js";

const spots=(window.ShibakoreData?.collectionSpots?.()||[])
  .filter(spot=>spot.id&&Number.isFinite(Number(spot.lat))&&Number.isFinite(Number(spot.lng)));
const spotMap=new Map(spots.map(spot=>[String(spot.id),spot]));
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const element=id=>document.getElementById(id);

let user=null;
let groups=[];
let currentGroup=null;
let checkins=[];
let currentPosition=null;
let locationError="";
let groupUnsubscribe=null;
let checkinUnsubscribe=null;
let subscribedWalkId=null;
let setupOpen=false;
let selectionKey="";
let locationWatchId=null;
const achievementAttempts=new Set();

function setMessage(id,text,type=""){
  const target=element(id);
  target.textContent=text;
  target.className=`feature-message${id==="walkMessage"?" walk-page-message":""}${type?` ${type}`:""}`;
}

function distanceMeters(lat1,lng1,lat2,lng2){
  const radius=6371000;
  const radians=value=>value*Math.PI/180;
  const latitude=radians(lat2-lat1);
  const longitude=radians(lng2-lng1);
  const value=Math.sin(latitude/2)**2
    +Math.cos(radians(lat1))*Math.cos(radians(lat2))*Math.sin(longitude/2)**2;
  return radius*2*Math.atan2(Math.sqrt(value),Math.sqrt(1-value));
}

function timeValue(value){return value?.toDate?.()||new Date(value||0)}
function timeText(value){
  const date=timeValue(value);
  if(!Number.isFinite(date.getTime())||date.getTime()===0)return "たった今";
  return new Intl.DateTimeFormat("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}).format(date);
}

function closeSubscriptions(){
  groupUnsubscribe?.();
  checkinUnsubscribe?.();
  groupUnsubscribe=null;
  checkinUnsubscribe=null;
  subscribedWalkId=null;
}

function groupStatus(group){
  if(group.walkStatus==="active"&&group.walkId)return {label:"開催中",className:"blue"};
  if(group.walkStatus==="finished"&&group.walkId)return {label:"終了",className:""};
  return {label:"準備中",className:"orange"};
}

async function refreshGroups(){
  const root=element("myGroupList");
  root.innerHTML='<div class="feature-empty">読み込み中...</div>';
  try{
    groups=await cloud.listMyGroups();
    root.innerHTML=groups.length?groups.map(group=>{
      const status=groupStatus(group);
      const owner=group.ownerId===user.uid;
      return `<article class="review-card">
        <div class="review-head"><span class="review-avatar">👥</span><div><h3>${escapeHtml(group.name)}</h3><span class="badge ${status.className}">${status.label}</span> ${owner?'<span class="badge orange">作成者</span>':""}</div></div>
        <p>参加コード：<strong>${escapeHtml(group.joinCode)}</strong><br>${(group.memberIds||[]).length}人で参加中</p>
        <div class="group-card-actions"><button class="feature-button" type="button" data-open-group="${escapeHtml(group.id)}">街歩きを開く</button>${owner?"":`<button class="feature-button secondary" type="button" data-leave-group="${escapeHtml(group.id)}">退出</button>`}</div>
      </article>`;
    }).join(""):'<div class="feature-empty"><span>👥</span>参加中のグループはありません。上のフォームから作成または参加できます。</div>';
  }catch(error){root.innerHTML=`<div class="feature-empty"><span>⚠️</span>${escapeHtml(error.message)}</div>`}
}

function showLobby(){
  closeSubscriptions();
  currentGroup=null;
  checkins=[];
  setupOpen=false;
  selectionKey="";
  history.replaceState(null,"","group-walk.html");
  element("walkPanel").hidden=true;
  element("lobbyPanel").hidden=false;
  refreshGroups();
}

function subscribeCheckins(){
  const walkId=String(currentGroup?.walkId||"");
  if(walkId===subscribedWalkId)return;
  checkinUnsubscribe?.();
  checkinUnsubscribe=null;
  subscribedWalkId=walkId;
  checkins=[];
  if(!walkId){renderWalkProgress();return}
  checkinUnsubscribe=cloud.watchGroupWalkCheckins(currentGroup.id,walkId,values=>{
    checkins=values;
    renderWalkProgress();
    maybeUnlockAchievement();
  },error=>setMessage("walkMessage",`共有スタンプを取得できません：${error.message}`,"error"));
}

function openGroup(groupId){
  const id=String(groupId||"").trim();
  if(!id)return;
  closeSubscriptions();
  currentGroup=null;
  checkins=[];
  setupOpen=false;
  selectionKey="";
  history.replaceState(null,"",`group-walk.html?group=${encodeURIComponent(id)}`);
  element("lobbyPanel").hidden=true;
  element("walkPanel").hidden=false;
  element("activeGroupName").textContent="グループを読み込み中...";
  setMessage("walkMessage","");
  startLocationWatch();
  groupUnsubscribe=cloud.watchGroup(id,group=>{
    if(!group){setMessage("walkMessage","グループが見つかりませんでした。","error");return}
    currentGroup=group;
    subscribeCheckins();
    renderGroup();
  },error=>setMessage("walkMessage",error.message,"error"));
}

function renderMembers(){
  const profiles=new Map((currentGroup.members||[]).map(member=>[member.uid,member]));
  element("memberList").innerHTML=(currentGroup.memberIds||[]).map(uid=>{
    const member=profiles.get(uid)||{};
    const owner=uid===currentGroup.ownerId;
    return `<div class="walk-member${owner?" owner":""}"><span>${escapeHtml(member.avatarEmoji||"👤")}</span><b>${escapeHtml(member.nickname||(uid===user.uid?"あなた":"ユーザー"))}</b></div>`;
  }).join("");
}

function renderSpotSelection(force=false){
  if(!currentGroup)return;
  const key=`${currentGroup.id}:${currentGroup.walkId||"new"}`;
  if(!force&&selectionKey===key&&element("spotSelection").children.length)return;
  selectionKey=key;
  const selected=new Set((currentGroup.walkSpotIds||[]).map(String));
  const initial=selected.size?selected:new Set(spots.slice(0,5).map(spot=>String(spot.id)));
  element("spotSelection").innerHTML=spots.map(spot=>`<label class="walk-spot-option">
    <input type="checkbox" name="walkSpot" value="${escapeHtml(spot.id)}"${initial.has(String(spot.id))?" checked":""}>
    <span>📍</span><span><strong>${escapeHtml(spot.name)}</strong><small>${escapeHtml(spot.category||"観光")}・判定範囲 約${Math.max(20,Number(spot.radius)||100)}m</small></span>
  </label>`).join("");
}

function renderGroup(){
  if(!currentGroup)return;
  const hasWalk=Boolean(currentGroup.walkId&&(currentGroup.walkSpotIds||[]).length);
  const isOwner=currentGroup.ownerId===user.uid;
  const status=groupStatus(currentGroup);
  element("activeGroupName").textContent=currentGroup.name||"街歩きグループ";
  element("activeJoinCode").textContent=currentGroup.joinCode||"-------";
  element("walkStateBadge").textContent=status.label;
  element("walkStateBadge").className=`badge ${status.className}`;
  renderMembers();

  element("walkWaitingPanel").hidden=hasWalk||isOwner;
  element("activeWalkPanel").hidden=!hasWalk;
  element("ownerWalkControls").hidden=!isOwner;
  if(!hasWalk&&isOwner)setupOpen=true;
  element("walkSetupPanel").hidden=!(isOwner&&setupOpen);
  element("closeWalkSetup").hidden=!hasWalk;
  if(isOwner&&setupOpen)renderSpotSelection();
  renderWalkProgress();
}

function checkinBySpot(){return new Map(checkins.map(item=>[String(item.spotId||item.id),item]))}

function nearestUnvisited(targets,collected){
  if(!currentPosition)return null;
  return targets
    .filter(spot=>!collected.has(String(spot.id)))
    .map(spot=>({spot,distance:distanceMeters(currentPosition.lat,currentPosition.lng,Number(spot.lat),Number(spot.lng))}))
    .sort((a,b)=>a.distance-b.distance)[0]||null;
}

function renderLocationStatus(targets,collected){
  const card=document.querySelector(".walk-location-card");
  card.classList.toggle("location-error",Boolean(locationError));
  if(locationError){element("locationStatus").textContent=locationError;return}
  if(currentGroup?.walkStatus!=="active"){element("locationStatus").textContent="この街歩きは終了しています。";return}
  if(!currentPosition){element("locationStatus").textContent="現在地を確認しています...";return}
  const nearest=nearestUnvisited(targets,collected);
  element("locationStatus").textContent=nearest
    ?`未獲得で最も近い場所：${nearest.spot.name}（約${Math.round(nearest.distance)}m）`
    :"すべての共有スタンプを獲得しました！";
}

function renderWalkProgress(){
  if(!currentGroup)return;
  const targets=(currentGroup.walkSpotIds||[]).map(id=>spotMap.get(String(id))).filter(Boolean);
  const values=checkinBySpot();
  const collected=new Set(targets.filter(spot=>values.has(String(spot.id))).map(spot=>String(spot.id)));
  const count=collected.size;
  const total=targets.length;
  const percent=total?Math.round(count/total*100):0;
  element("walkProgressCount").textContent=`${count} / ${total}`;
  element("walkProgressPercent").textContent=`${percent}%`;
  element("walkProgressBar").style.width=`${percent}%`;
  element("walkProgressText").textContent=count===total&&total
    ?"全スポット達成！グループ実績を解除しました。"
    :`あと${Math.max(0,total-count)}か所。仲間のチェックインは自動で反映されます。`;
  element("walkCompleteMessage").hidden=!(total&&count===total);
  renderLocationStatus(targets,collected);

  element("walkSpotList").innerHTML=targets.map(spot=>{
    const checkin=values.get(String(spot.id));
    const distance=currentPosition?distanceMeters(currentPosition.lat,currentPosition.lng,Number(spot.lat),Number(spot.lng)):null;
    const radius=Math.max(20,Number(spot.radius)||100);
    const canCheck=currentGroup.walkStatus==="active"&&!checkin&&distance!==null&&distance<=radius;
    let button="";
    if(!checkin){
      const label=currentGroup.walkStatus!=="active"?"終了済み":distance===null?"位置確認中":canCheck?"チェックイン":`約${Math.round(distance)}m`;
      button=`<button class="feature-button${canCheck?"":" secondary"}" type="button" data-checkin="${escapeHtml(spot.id)}"${canCheck?"":" disabled"}>${escapeHtml(label)}</button>`;
    }
    return `<article class="walk-target${checkin?" stamped":""}">
      <div class="walk-target-mark">${checkin?"✓":"?"}</div>
      <div><h3>${escapeHtml(spot.name)}</h3>${checkin?`<p>${escapeHtml(checkin.checkedByAvatar||"👤")} ${escapeHtml(checkin.checkedByName||"メンバー")}が獲得・${escapeHtml(timeText(checkin.checkedAt))}</p>`:`<p>${escapeHtml(spot.category||"観光")}・${distance===null?"現在地を確認中":`現在地から <span class="walk-target-distance">約${Math.round(distance)}m</span>`}</p>`}</div>${button}
    </article>`;
  }).join("")||'<div class="walk-activity-empty">コースのスポット情報を読み込めませんでした。</div>';

  element("walkActivityList").innerHTML=checkins.length?checkins.map(item=>`<article class="walk-activity">
    <span class="walk-activity-avatar">${escapeHtml(item.checkedByAvatar||"👤")}</span>
    <div><h3>${escapeHtml(item.checkedByName||"メンバー")}がチェックイン</h3><p>${escapeHtml(item.spotName||"スポット")}の共有スタンプを獲得しました。</p></div>
    <time>${escapeHtml(timeText(item.checkedAt))}</time>
  </article>`).join(""):'<div class="walk-activity-empty">まだチェックインはありません。最初のスタンプを獲得してみましょう。</div>';
}

async function maybeUnlockAchievement(){
  if(!currentGroup?.walkId)return;
  const targets=(currentGroup.walkSpotIds||[]).map(String);
  const collected=new Set(checkins.map(item=>String(item.spotId||item.id)));
  if(!targets.length||!targets.every(id=>collected.has(id)))return;
  const key=`${currentGroup.id}:${currentGroup.walkId}`;
  if(achievementAttempts.has(key))return;
  achievementAttempts.add(key);
  try{
    const unlocked=await cloud.unlockGroupWalkAchievement(currentGroup.id,currentGroup.walkId,targets.length);
    if(unlocked)setMessage("walkMessage","🎉 グループ実績「みんなで街歩き達成」を解除しました！","success");
  }catch(error){console.warn("グループ実績を保存できませんでした。",error)}
}

function selectedSpotIds(){
  return [...document.querySelectorAll('input[name="walkSpot"]:checked')].map(input=>input.value);
}

function setAllSpotChecks(mode){
  const inputs=[...document.querySelectorAll('input[name="walkSpot"]')];
  inputs.forEach((input,index)=>{input.checked=mode==="recommended"?index<5:mode==="all"});
}

function startLocationWatch(retry=false){
  if(locationWatchId!==null&&!retry)return;
  if(locationWatchId!==null){navigator.geolocation.clearWatch(locationWatchId);locationWatchId=null;}
  currentPosition=null;locationError="";renderWalkProgress();
  if(!navigator.geolocation){locationError="この端末は位置情報に対応していません。";renderWalkProgress();return}
  locationWatchId=navigator.geolocation.watchPosition(position=>{
    currentPosition={lat:position.coords.latitude,lng:position.coords.longitude,accuracy:position.coords.accuracy};
    locationError="";
    renderWalkProgress();
  },error=>{
    currentPosition=null;
    locationError=error.code===1
      ?"位置情報が許可されていません。ブラウザの設定から許可してください。"
      :"現在地を取得できません。屋外で通信状態を確認してください。";
    renderWalkProgress();
  },{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
}

element("skGroupRetry").addEventListener("click",()=>startLocationWatch(true));

element("createGroupForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const button=event.submitter;
  button.disabled=true;
  try{
    const id=await cloud.createGroup(element("groupName").value);
    event.target.reset();
    setMessage("lobbyMessage","グループを作成しました。","success");
    await refreshGroups();
    openGroup(id);
  }catch(error){setMessage("lobbyMessage",error.message,"error")}
  finally{button.disabled=false}
});

element("joinGroupForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const button=event.submitter;
  button.disabled=true;
  try{
    const id=await cloud.joinGroup(element("groupCode").value);
    event.target.reset();
    setMessage("lobbyMessage","グループに参加しました。","success");
    await refreshGroups();
    openGroup(id);
  }catch(error){setMessage("lobbyMessage",error.message,"error")}
  finally{button.disabled=false}
});

element("myGroupList").addEventListener("click",async event=>{
  const open=event.target.closest("[data-open-group]");
  const leave=event.target.closest("[data-leave-group]");
  if(open){openGroup(open.dataset.openGroup);return}
  if(!leave||!confirm("このグループから退出しますか？"))return;
  try{await cloud.leaveGroup(leave.dataset.leaveGroup);await refreshGroups()}
  catch(error){setMessage("lobbyMessage",error.message,"error")}
});

element("backToGroups").addEventListener("click",showLobby);
element("copyJoinCode").addEventListener("click",async()=>{
  try{
    await navigator.clipboard.writeText(currentGroup?.joinCode||"");
    setMessage("walkMessage","参加コードをコピーしました。","success");
  }catch(error){setMessage("walkMessage","コピーできませんでした。コードを長押ししてコピーしてください。","error")}
});

element("selectRecommended").addEventListener("click",()=>setAllSpotChecks("recommended"));
element("selectAllSpots").addEventListener("click",()=>setAllSpotChecks("all"));
element("clearAllSpots").addEventListener("click",()=>setAllSpotChecks("none"));
element("openWalkSetup").addEventListener("click",()=>{
  setupOpen=true;
  renderGroup();
  element("walkSetupPanel").scrollIntoView({behavior:"smooth",block:"start"});
});
element("closeWalkSetup").addEventListener("click",()=>{setupOpen=false;renderGroup()});

element("walkSetupForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const button=element("startWalkButton");
  button.disabled=true;
  try{
    await cloud.startGroupWalk(currentGroup.id,selectedSpotIds());
    setupOpen=false;
    setMessage("walkMessage","新しいグループ街歩きを開始しました。","success");
  }catch(error){setMessage("walkMessage",error.message,"error")}
  finally{button.disabled=false}
});

element("finishWalk").addEventListener("click",async()=>{
  if(!confirm("現在のグループ街歩きを終了しますか？獲得した共有スタンプは履歴として残ります。"))return;
  try{await cloud.finishGroupWalk(currentGroup.id);setMessage("walkMessage","グループ街歩きを終了しました。","success")}
  catch(error){setMessage("walkMessage",error.message,"error")}
});

element("walkSpotList").addEventListener("click",async event=>{
  const button=event.target.closest("[data-checkin]");
  if(!button||button.disabled||!currentPosition||!currentGroup)return;
  const spot=spotMap.get(button.dataset.checkin);
  if(!spot)return;
  const distance=distanceMeters(currentPosition.lat,currentPosition.lng,Number(spot.lat),Number(spot.lng));
  button.disabled=true;
  try{
    const result=await cloud.checkInGroupWalk(currentGroup.id,spot,distance);
    setMessage("walkMessage",result.already?"この共有スタンプはすでに獲得されています。":`🎉 ${spot.name}の共有スタンプを獲得しました！`,result.already?"":"success");
  }catch(error){
    const text=error?.code==="permission-denied"?"他のメンバーが先に獲得した可能性があります。画面の更新をお待ちください。":error.message;
    setMessage("walkMessage",text,"error");
    button.disabled=false;
  }
});

user=await cloud.waitForAuth();
element("loadingPanel").hidden=true;
if(!user){
  element("authPanel").hidden=false;
}else{
  element("lobbyPanel").hidden=false;
  await refreshGroups();
  const requested=new URLSearchParams(location.search).get("group");
  if(requested&&groups.some(group=>group.id===requested))openGroup(requested);
}

window.addEventListener("beforeunload",closeSubscriptions);
