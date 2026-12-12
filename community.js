import cloud from "./firebase-features.js";

const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const dateText=value=>value?.toDate?.().toLocaleDateString("ja-JP")||"";
function setMessage(id,text,type=""){const element=document.getElementById(id);element.textContent=text;element.className=`feature-message ${type}`}

document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll("[data-tab]").forEach(item=>item.classList.toggle("active",item===button));
  document.querySelectorAll(".tab-panel").forEach(panel=>panel.classList.remove("active"));
  document.getElementById(`${button.dataset.tab}Panel`).classList.add("active");
}));

async function renderRanking(){
  const root=document.getElementById("rankingList");
  try{
    const users=await cloud.listLeaderboard();
    root.innerHTML=users.length?users.map((user,index)=>`<article class="ranking-row"><span class="ranking-position">${index<3?["🥇","🥈","🥉"][index]:index+1}</span>${user.photoURL?`<img class="ranking-avatar" src="${escapeHtml(user.photoURL)}" alt="">`:`<span class="ranking-avatar">${escapeHtml(user.avatarEmoji||"👤")}</span>`}<div><h3>${escapeHtml(user.nickname||"しばコレユーザー")}</h3><p>${escapeHtml(user.title||"")}・図鑑${Number(user.collectionCount)||0}</p>${user.bio?`<small class="profile-bio">${escapeHtml(user.bio)}</small>`:""}</div><strong class="ranking-score">${(Number(user.score)||0).toLocaleString()}pt</strong></article>`).join(""):`<div class="feature-empty"><span>🏆</span>ランキングはまだありません。</div>`;
  }catch(error){root.innerHTML=`<div class="feature-empty"><span>⚠️</span>${escapeHtml(error.message||"ランキングを取得できませんでした。")}</div>`}
}

async function renderFriends(){
  const root=document.getElementById("friendList");
  const user=cloud.getCurrentUser();
  document.getElementById("myFriendCode").textContent=user?.uid||"ログインが必要です";
  document.getElementById("copyFriendCode").disabled=!user;
  if(!user){root.innerHTML=`<div class="feature-empty"><span>🔐</span>マイページからログインしてください。</div>`;return}
  try{
    const requests=await cloud.listFriendRequests();
    root.innerHTML=requests.length?requests.map(request=>{
      const incoming=request.toUid===user.uid;
      const name=escapeHtml(request.profile?.nickname||(incoming?request.fromName:request.toName)||"ユーザー");
      let controls="";
      if(request.status==="pending"&&incoming)controls=`<div class="feature-actions"><button class="feature-button" data-friend-accept="${request.id}">承認</button><button class="feature-button secondary" data-friend-reject="${request.id}">拒否</button></div>`;
      else controls=`<div class="feature-actions"><button class="feature-button secondary" data-friend-remove="${request.id}">削除</button></div>`;
      const status=request.status==="accepted"?"フレンド":request.status==="rejected"?"拒否済み":incoming?"申請が届いています":"承認待ち";
      return `<article class="review-card"><div class="review-head"><span class="review-avatar">${escapeHtml(request.profile?.avatarEmoji||"👤")}</span><div><h3>${name}</h3><span class="badge ${request.status==="accepted"?"":"orange"}">${status}</span></div></div><p>${(Number(request.profile?.score)||0).toLocaleString()}pt・${escapeHtml(request.profile?.title||"新発田ビギナー")}</p>${request.profile?.bio?`<p>${escapeHtml(request.profile.bio)}</p>`:""}${controls}</article>`;
    }).join(""):`<div class="feature-empty"><span>🤝</span>フレンド申請はまだありません。</div>`;
  }catch(error){root.innerHTML=`<div class="feature-empty">${escapeHtml(error.message)}</div>`}
}

document.getElementById("copyFriendCode").addEventListener("click",async()=>{
  const uid=cloud.getCurrentUser()?.uid;
  if(!uid)return;
  try{
    await navigator.clipboard.writeText(uid);
    setMessage("friendMessage","自分のユーザーIDをコピーしました。","success");
  }catch(error){setMessage("friendMessage","コピーできませんでした。IDを長押ししてコピーしてください。","error")}
});

document.getElementById("friendForm").addEventListener("submit",async event=>{
  event.preventDefault();
  try{await cloud.sendFriendRequest(document.getElementById("friendUid").value);setMessage("friendMessage","申請を送りました。","success");event.target.reset();await renderFriends()}
  catch(error){setMessage("friendMessage",error.message,"error")}
});
document.getElementById("friendList").addEventListener("click",async event=>{
  const accept=event.target.closest("[data-friend-accept]");
  const reject=event.target.closest("[data-friend-reject]");
  const remove=event.target.closest("[data-friend-remove]");
  try{
    if(accept)await cloud.respondFriendRequest(accept.dataset.friendAccept,true);
    else if(reject)await cloud.respondFriendRequest(reject.dataset.friendReject,false);
    else if(remove)await cloud.removeFriendRequest(remove.dataset.friendRemove);
    else return;
    await renderFriends();
  }catch(error){setMessage("friendMessage",error.message,"error")}
});

async function renderGroups(){
  const root=document.getElementById("groupList");
  if(!cloud.getCurrentUser()){root.innerHTML=`<div class="feature-empty"><span>🔐</span>ログインするとグループを利用できます。</div>`;return}
  try{
    const groups=await cloud.listMyGroups();
    root.innerHTML=groups.length?groups.map(group=>{
      const walkLabel=group.walkStatus==="active"&&group.walkId?"街歩き開催中":group.walkStatus==="finished"&&group.walkId?"前回の街歩き終了":"コース未設定";
      return `<article class="review-card"><div class="review-head"><span class="review-avatar">👥</span><div><h3>${escapeHtml(group.name)}</h3><span class="badge blue">${group.memberIds?.length||1}人</span> <span class="badge ${group.walkStatus==="active"?"orange":""}">${walkLabel}</span></div></div><p>参加コード：<strong>${escapeHtml(group.joinCode)}</strong></p><div class="group-members">${(group.members||[]).map((member,index)=>`<div><span>${index+1}. ${escapeHtml(member.avatarEmoji||"👤")} ${escapeHtml(member.nickname||"ユーザー")}</span><strong>${(Number(member.score)||0).toLocaleString()}pt</strong></div>`).join("")||"<small>メンバーの公開プロフィールを準備中です。</small>"}</div><div class="feature-actions"><a class="feature-button" href="group-walk.html?group=${encodeURIComponent(group.id)}">グループ街歩き</a>${group.ownerId!==cloud.getCurrentUser().uid?`<button class="feature-button secondary" data-leave-group="${group.id}">退出</button>`:""}</div></article>`;
    }).join(""):`<div class="feature-empty"><span>👥</span>参加中のグループはありません。</div>`;
  }catch(error){root.innerHTML=`<div class="feature-empty">${escapeHtml(error.message)}</div>`}
}
document.getElementById("createGroupForm").addEventListener("submit",async event=>{event.preventDefault();try{await cloud.createGroup(document.getElementById("groupName").value);setMessage("groupMessage","グループを作成しました。","success");event.target.reset();await renderGroups()}catch(error){setMessage("groupMessage",error.message,"error")}});
document.getElementById("joinGroupForm").addEventListener("submit",async event=>{event.preventDefault();try{await cloud.joinGroup(document.getElementById("groupCode").value);setMessage("groupMessage","グループに参加しました。","success");event.target.reset();await renderGroups()}catch(error){setMessage("groupMessage",error.message,"error")}});
document.getElementById("groupList").addEventListener("click",async event=>{const button=event.target.closest("[data-leave-group]");if(!button)return;try{await cloud.leaveGroup(button.dataset.leaveGroup);await renderGroups()}catch(error){setMessage("groupMessage",error.message,"error")}});

async function renderAnnouncements(){
  const root=document.getElementById("announcementList");
  try{
    const announcements=await cloud.listAnnouncements();
    root.innerHTML=announcements.length?announcements.map(item=>`<article class="announcement ${escapeHtml(item.level)}"><time>${dateText(item.createdAt)}</time><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.body)}</p></article>`).join(""):`<article class="announcement"><time>しばコレ</time><h3>コミュニティ機能を追加しました</h3><p>ランキング、フレンド、グループを利用できます。</p></article>`;
  }catch(error){root.innerHTML=`<div class="feature-empty">お知らせを取得できませんでした。</div>`}
}

await cloud.waitForAuth();
await Promise.all([renderRanking(),renderFriends(),renderGroups(),renderAnnouncements()]);
