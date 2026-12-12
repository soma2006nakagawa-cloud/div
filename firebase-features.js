import {auth,db} from "./firebase-service.js";
import {onAuthStateChanged} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

const storage=getStorage();

function currentUser(){
  const user=auth.currentUser;
  if(!user){
    const error=new Error("この機能を使うにはログインが必要です。");
    error.code="auth/required";
    throw error;
  }
  return user;
}

async function requireAdmin(){
  const user=currentUser();
  const snapshot=await getDoc(doc(db,"admins",user.uid));
  if(!snapshot.exists()||snapshot.data()?.enabled===false){
    const error=new Error("管理者権限がありません。");
    error.code="permission/admin-required";
    throw error;
  }
  return user;
}

function waitForAuth(){
  if(auth.currentUser)return Promise.resolve(auth.currentUser);
  return new Promise(resolve=>{
    const unsubscribe=onAuthStateChanged(auth,user=>{
      unsubscribe();
      resolve(user);
    });
  });
}

function dataOf(snapshot){return {id:snapshot.id,...snapshot.data()}}
function timeValue(value){return value?.toMillis?.()||Date.parse(value||0)||0}
function profileName(user){return String(localStorage.getItem("profileNickname")||user.displayName||(user.isAnonymous?"ゲストユーザー":"しばコレユーザー")).slice(0,24)}
function avatarEmoji(){return String(localStorage.getItem("profileAvatar")||"👤").slice(0,8)}
function randomCode(length=6){
  const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({length},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
}

async function listLeaderboard(){
  const result=await getDocs(query(collection(db,"publicProfiles"),orderBy("score","desc"),limit(50)));
  return result.docs.map(dataOf);
}

async function getPublicProfile(uid){
  const snapshot=await getDoc(doc(db,"publicProfiles",uid));
  return snapshot.exists()?dataOf(snapshot):null;
}

async function listAnnouncements(){
  const result=await getDocs(query(collection(db,"announcements"),orderBy("createdAt","desc"),limit(30)));
  return result.docs.map(dataOf);
}

async function sendFriendRequest(targetUid){
  const user=currentUser();
  const target=String(targetUid||"").trim();
  if(!target||target===user.uid)throw new Error("自分以外のユーザーIDを入力してください。");
  const profile=await getPublicProfile(target);
  if(!profile)throw new Error("ユーザーが見つかりませんでした。");
  const id=`${user.uid}_${target}`;
  await setDoc(doc(db,"friendRequests",id),{
    fromUid:user.uid,
    toUid:target,
    fromName:profileName(user),
    toName:profile.nickname||"しばコレユーザー",
    status:"pending",
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
  return {id,target:profile};
}

async function listFriendRequests(){
  const user=currentUser();
  const [incoming,outgoing]=await Promise.all([
    getDocs(query(collection(db,"friendRequests"),where("toUid","==",user.uid),limit(50))),
    getDocs(query(collection(db,"friendRequests"),where("fromUid","==",user.uid),limit(50)))
  ]);
  const values=[...incoming.docs.map(dataOf),...outgoing.docs.map(dataOf)];
  const unique=[...new Map(values.map(item=>[item.id,item])).values()];
  const profiles=await Promise.all(unique.map(item=>getPublicProfile(item.fromUid===user.uid?item.toUid:item.fromUid)));
  return unique.map((item,index)=>({...item,profile:profiles[index]})).sort((a,b)=>timeValue(b.updatedAt)-timeValue(a.updatedAt));
}

async function respondFriendRequest(id,accept){
  currentUser();
  await updateDoc(doc(db,"friendRequests",id),{
    status:accept?"accepted":"rejected",
    updatedAt:serverTimestamp()
  });
}

async function removeFriendRequest(id){
  currentUser();
  await deleteDoc(doc(db,"friendRequests",id));
}

async function createGroup(name){
  const user=currentUser();
  const groupName=String(name||"").trim().slice(0,30);
  if(!groupName)throw new Error("グループ名を入力してください。");
  const reference=await addDoc(collection(db,"groups"),{
    name:groupName,
    ownerId:user.uid,
    ownerName:profileName(user),
    joinCode:randomCode(7),
    memberIds:[user.uid],
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
  return reference.id;
}

async function joinGroup(code){
  const user=currentUser();
  const normalized=String(code||"").trim().toUpperCase();
  const result=await getDocs(query(collection(db,"groups"),where("joinCode","==",normalized),limit(1)));
  if(result.empty)throw new Error("グループが見つかりませんでした。");
  if((result.docs[0].data().memberIds||[]).length>=20)throw new Error("このグループは定員（20人）に達しています。");
  const reference=result.docs[0].ref;
  await updateDoc(reference,{memberIds:arrayUnion(user.uid),updatedAt:serverTimestamp()});
  return reference.id;
}

async function listMyGroups(){
  const user=currentUser();
  const result=await getDocs(query(collection(db,"groups"),where("memberIds","array-contains",user.uid),limit(30)));
  const groups=result.docs.map(dataOf);
  const withMembers=await Promise.all(groups.map(async group=>({
    ...group,
    members:(await Promise.all((group.memberIds||[]).slice(0,20).map(getPublicProfile)))
      .filter(Boolean)
      .sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0))
  })));
  return withMembers.sort((a,b)=>timeValue(b.updatedAt)-timeValue(a.updatedAt));
}

async function leaveGroup(id){
  const user=currentUser();
  const reference=doc(db,"groups",id);
  const snapshot=await getDoc(reference);
  if(snapshot.data()?.ownerId===user.uid)throw new Error("作成者はグループから退出できません。");
  await updateDoc(reference,{memberIds:arrayRemove(user.uid),updatedAt:serverTimestamp()});
}

async function groupWithMembers(group){
  if(!group)return null;
  const members=(await Promise.all((group.memberIds||[]).slice(0,20).map(getPublicProfile)))
    .filter(Boolean)
    .sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0));
  return {...group,members};
}

function watchGroup(id,callback,onError=console.error){
  const user=currentUser();
  const groupId=String(id||"").trim();
  if(!groupId)throw new Error("グループを選択してください。");
  let active=true;
  const unsubscribe=onSnapshot(doc(db,"groups",groupId),async snapshot=>{
    try{
      if(!snapshot.exists()){
        if(active)callback(null);
        return;
      }
      const group=dataOf(snapshot);
      if(!(group.memberIds||[]).includes(user.uid)){
        throw new Error("このグループには参加していません。");
      }
      const value=await groupWithMembers(group);
      if(active)callback(value);
    }catch(error){if(active)onError(error)}
  },error=>{if(active)onError(error)});
  return ()=>{active=false;unsubscribe()};
}

function watchGroupWalkCheckins(groupId,walkId,callback,onError=console.error){
  currentUser();
  const safeGroupId=String(groupId||"").trim();
  const safeWalkId=String(walkId||"").trim();
  if(!safeGroupId||!safeWalkId){callback([]);return ()=>{}};
  const reference=collection(db,"groups",safeGroupId,"walks",safeWalkId,"checkins");
  return onSnapshot(reference,snapshot=>{
    callback(snapshot.docs.map(dataOf).sort((a,b)=>timeValue(b.checkedAt)-timeValue(a.checkedAt)));
  },onError);
}

async function startGroupWalk(groupId,spotIds){
  const user=currentUser();
  const reference=doc(db,"groups",String(groupId||"").trim());
  const snapshot=await getDoc(reference);
  if(!snapshot.exists())throw new Error("グループが見つかりませんでした。");
  const group=snapshot.data();
  if(group.ownerId!==user.uid)throw new Error("コースを設定できるのはグループ作成者だけです。");
  const available=new Set((window.ShibakoreData?.collectionSpots?.()||[]).map(spot=>String(spot.id)));
  const selected=[...new Set((spotIds||[]).map(value=>String(value)).filter(value=>available.has(value)))];
  if(!selected.length)throw new Error("スポットを1件以上選択してください。");
  if(selected.length>21)throw new Error("一度に選択できるスポットは21件までです。");
  const walkId=`${Date.now().toString(36)}${randomCode(6)}`;
  await updateDoc(reference,{
    walkId,
    walkStatus:"active",
    walkSpotIds:selected,
    walkStartedByUid:user.uid,
    walkStartedByName:profileName(user),
    walkStartedAt:serverTimestamp(),
    walkFinishedAt:null,
    updatedAt:serverTimestamp()
  });
  return walkId;
}

async function finishGroupWalk(groupId){
  const user=currentUser();
  const reference=doc(db,"groups",String(groupId||"").trim());
  const snapshot=await getDoc(reference);
  if(!snapshot.exists())throw new Error("グループが見つかりませんでした。");
  if(snapshot.data().ownerId!==user.uid)throw new Error("終了できるのはグループ作成者だけです。");
  await updateDoc(reference,{
    walkStatus:"finished",
    walkFinishedAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
}

async function checkInGroupWalk(groupId,spot,distanceMeters){
  const user=currentUser();
  const safeGroupId=String(groupId||"").trim();
  const spotId=String(spot?.id||"").trim();
  if(!safeGroupId||!spotId)throw new Error("チェックイン先を確認できませんでした。");
  const groupReference=doc(db,"groups",safeGroupId);
  const groupSnapshot=await getDoc(groupReference);
  if(!groupSnapshot.exists())throw new Error("グループが見つかりませんでした。");
  const group=groupSnapshot.data();
  if(!(group.memberIds||[]).includes(user.uid))throw new Error("このグループには参加していません。");
  if(group.walkStatus!=="active"||!group.walkId)throw new Error("現在開催中のグループ街歩きはありません。");
  if(!(group.walkSpotIds||[]).includes(spotId))throw new Error("このスポットは今回のコースに含まれていません。");
  const meters=Math.max(0,Math.round(Number(distanceMeters)||0));
  const radius=Math.max(20,Number(spot.radius)||100);
  if(meters>radius)throw new Error(`${spot.name}の約${radius}m以内でチェックインしてください。`);
  const reference=doc(db,"groups",safeGroupId,"walks",group.walkId,"checkins",spotId);
  if((await getDoc(reference)).exists())return {already:true};
  await setDoc(reference,{
    spotId,
    spotName:String(spot.name||spotId).slice(0,80),
    checkedByUid:user.uid,
    checkedByName:profileName(user),
    checkedByAvatar:avatarEmoji(),
    distanceMeters:meters,
    checkedAt:serverTimestamp()
  });
  return {already:false};
}

async function unlockGroupWalkAchievement(groupId,walkId,spotCount){
  const user=currentUser();
  const safeGroupId=String(groupId||"").trim();
  const safeWalkId=String(walkId||"").trim();
  const count=Math.max(1,Math.min(21,Math.round(Number(spotCount)||0)));
  if(!safeGroupId||!safeWalkId)throw new Error("グループ実績を確認できませんでした。");
  const groupSnapshot=await getDoc(doc(db,"groups",safeGroupId));
  if(!groupSnapshot.exists())throw new Error("グループが見つかりませんでした。");
  const group=groupSnapshot.data();
  if(!(group.memberIds||[]).includes(user.uid))throw new Error("このグループには参加していません。");
  if(group.walkId!==safeWalkId||(group.walkSpotIds||[]).length!==count)return false;
  const reference=doc(db,"groups",safeGroupId,"achievements",safeWalkId);
  if((await getDoc(reference)).exists())return false;
  await setDoc(reference,{
    type:"group_walk_complete",
    walkId:safeWalkId,
    spotCount:count,
    unlockedByUid:user.uid,
    unlockedAt:serverTimestamp()
  });
  return true;
}

async function uploadReviewImage(file){
  const user=currentUser();
  if(!file)return null;
  if(!String(file.type).startsWith("image/"))throw new Error("画像ファイルを選んでください。");
  if(file.size>5*1024*1024)throw new Error("画像は5MB以下にしてください。");
  const safeName=String(file.name||"photo").replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=`review-images/${user.uid}/${Date.now()}-${safeName}`;
  const reference=storageRef(storage,path);
  await uploadBytes(reference,file,{contentType:file.type});
  return {url:await getDownloadURL(reference),path};
}

async function addReview({spotId,rating,text,file}){
  const user=currentUser();
  const body=String(text||"").trim().slice(0,500);
  const stars=Math.max(1,Math.min(5,Number(rating)||0));
  if(!spotId||!body)throw new Error("評価と感想を入力してください。");
  let image=null;
  if(file)image=await uploadReviewImage(file);
  const reference=await addDoc(collection(db,"reviews"),{
    userId:user.uid,
    userName:profileName(user),
    avatarEmoji:avatarEmoji(),
    spotId:String(spotId),
    rating:stars,
    text:body,
    photoUrl:image?.url||null,
    storagePath:image?.path||null,
    status:"visible",
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
  return reference.id;
}

async function listReviews(spotId=null){
  const result=await getDocs(query(collection(db,"reviews"),where("status","==","visible"),limit(100)));
  return result.docs.map(dataOf)
    .filter(item=>!spotId||item.spotId===spotId)
    .sort((a,b)=>timeValue(b.createdAt)-timeValue(a.createdAt));
}

async function deleteReview(id){
  const reference=doc(db,"reviews",id);
  const snapshot=await getDoc(reference);
  const path=snapshot.data()?.storagePath;
  await deleteDoc(reference);
  if(path){try{await deleteObject(storageRef(storage,path))}catch(error){console.warn(error)}}
}

async function createQuizRoom(){
  const user=currentUser();
  let code="",reference=null;
  for(let attempt=0;attempt<6;attempt+=1){
    code=randomCode(6);
    reference=doc(db,"quizRooms",code);
    if(!(await getDoc(reference)).exists())break;
  }
  await setDoc(reference,{
    code,
    hostId:user.uid,
    status:"lobby",
    questionIndex:-1,
    revealed:false,
    correctIndex:null,
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  });
  await setDoc(doc(db,"quizRooms",code,"players",user.uid),{
    uid:user.uid,
    name:profileName(user),
    avatarEmoji:avatarEmoji(),
    score:0,
    answer:null,
    answeredQuestion:null,
    joinedAt:serverTimestamp()
  });
  return code;
}

async function joinQuizRoom(roomCode){
  const user=currentUser();
  const code=String(roomCode||"").trim().toUpperCase();
  const reference=doc(db,"quizRooms",code);
  const snapshot=await getDoc(reference);
  if(!snapshot.exists())throw new Error("ルームが見つかりませんでした。");
  if(snapshot.data().status==="finished")throw new Error("このルームは終了しています。");
  await setDoc(doc(db,"quizRooms",code,"players",user.uid),{
    uid:user.uid,
    name:profileName(user),
    avatarEmoji:avatarEmoji(),
    score:0,
    answer:null,
    answeredQuestion:null,
    joinedAt:serverTimestamp()
  },{merge:true});
  return code;
}

function watchQuizRoom(code,onRoom,onPlayers,onError=console.error){
  const roomReference=doc(db,"quizRooms",code);
  const playersReference=collection(db,"quizRooms",code,"players");
  const stopRoom=onSnapshot(roomReference,snapshot=>onRoom(snapshot.exists()?dataOf(snapshot):null),onError);
  const stopPlayers=onSnapshot(playersReference,snapshot=>onPlayers(snapshot.docs.map(dataOf).sort((a,b)=>(b.score||0)-(a.score||0))),onError);
  return ()=>{stopRoom();stopPlayers()};
}

async function startQuizRoom(code){
  const user=currentUser();
  const reference=doc(db,"quizRooms",code);
  const room=(await getDoc(reference)).data();
  if(room?.hostId!==user.uid)throw new Error("開始できるのはホストだけです。");
  if(room.status!=="lobby")throw new Error("このルームはすでに開始されています。");
  await updateDoc(reference,{status:"playing",questionIndex:0,revealed:false,correctIndex:null,updatedAt:serverTimestamp()});
}

async function submitQuizAnswer(code,questionIndex,answer){
  const user=currentUser();
  await setDoc(doc(db,"quizRooms",code,"players",user.uid),{
    answer:Number(answer),
    answeredQuestion:Number(questionIndex),
    answeredAt:serverTimestamp()
  },{merge:true});
}

async function revealQuizAnswer(code,correctIndex){
  const user=currentUser();
  const reference=doc(db,"quizRooms",code);
  const room=(await getDoc(reference)).data();
  if(room?.hostId!==user.uid)throw new Error("操作できるのはホストだけです。");
  if(room.status!=="playing"||room.revealed)throw new Error("この問題の答えはすでに表示されています。");
  await updateDoc(reference,{revealed:true,correctIndex:Number(correctIndex),updatedAt:serverTimestamp()});
}

async function nextQuizQuestion(code,totalQuestions){
  const user=currentUser();
  const roomReference=doc(db,"quizRooms",code);
  const roomSnapshot=await getDoc(roomReference);
  const room=roomSnapshot.data();
  if(room?.hostId!==user.uid)throw new Error("操作できるのはホストだけです。");
  if(room.status!=="playing"||!room.revealed)throw new Error("答えを表示してから次へ進んでください。");
  const players=await getDocs(collection(db,"quizRooms",code,"players"));
  const batch=writeBatch(db);
  players.docs.forEach(player=>{
    const data=player.data();
    const update={answer:null,answeredQuestion:null};
    if(data.answeredQuestion===room.questionIndex&&data.answer===room.correctIndex)update.score=increment(100);
    batch.update(player.ref,update);
  });
  const nextIndex=Number(room.questionIndex)+1;
  batch.update(roomReference,{
    status:nextIndex>=totalQuestions?"finished":"playing",
    questionIndex:nextIndex,
    revealed:false,
    correctIndex:null,
    updatedAt:serverTimestamp()
  });
  await batch.commit();
}

async function leaveQuizRoom(code){
  const user=currentUser();
  const roomReference=doc(db,"quizRooms",code);
  const snapshot=await getDoc(roomReference);
  if(snapshot.data()?.hostId===user.uid&&snapshot.data()?.status!=="finished"){
    await updateDoc(roomReference,{status:"finished",updatedAt:serverTimestamp()});
  }
  await deleteDoc(doc(db,"quizRooms",code,"players",user.uid));
}

async function isAdmin(){
  const user=auth.currentUser;
  if(!user)return false;
  const snapshot=await getDoc(doc(db,"admins",user.uid));
  return snapshot.exists()&&snapshot.data()?.enabled!==false;
}

async function createAnnouncement({title,body,level="info"}){
  await requireAdmin();
  return (await addDoc(collection(db,"announcements"),{
    title:String(title||"").trim().slice(0,80),
    body:String(body||"").trim().slice(0,1000),
    level:["info","event","important"].includes(level)?level:"info",
    createdAt:serverTimestamp(),
    updatedAt:serverTimestamp()
  })).id;
}

async function deleteAnnouncement(id){await requireAdmin();await deleteDoc(doc(db,"announcements",id))}

async function saveManaged(collectionName,id,value){
  await requireAdmin();
  const payload={...value,updatedAt:serverTimestamp()};
  if(id){await setDoc(doc(db,collectionName,id),payload,{merge:true});return id}
  payload.createdAt=serverTimestamp();
  return (await addDoc(collection(db,collectionName),payload)).id;
}

async function listManaged(collectionName,includeDrafts=false){
  if(includeDrafts)await requireAdmin();
  const source=includeDrafts
    ?query(collection(db,collectionName),limit(100))
    :query(collection(db,collectionName),where("published","==",true),limit(100));
  const result=await getDocs(source);
  return result.docs.map(dataOf).sort((a,b)=>timeValue(b.updatedAt)-timeValue(a.updatedAt));
}

async function deleteManaged(collectionName,id){await requireAdmin();await deleteDoc(doc(db,collectionName,id))}

async function listAdminReviews(){
  await requireAdmin();
  const result=await getDocs(query(collection(db,"reviews"),limit(100)));
  return result.docs.map(dataOf).sort((a,b)=>timeValue(b.createdAt)-timeValue(a.createdAt));
}

async function moderateReview(id,status){
  await requireAdmin();
  await updateDoc(doc(db,"reviews",id),{status:status==="hidden"?"hidden":"visible",updatedAt:serverTimestamp()});
}

const SHELTER_STATUS_VALUES=new Set(["unknown","open","preparing","closed"]);

function normalizedShelterSettings(value={}){
  const radius=Math.max(25,Math.min(2000,Math.round(Number(value.arRadius)||300)));
  const height=Math.max(.5,Math.min(20,Number(value.arHeight)||3));
  const model=String(value.arModel||"").trim().slice(0,255);
  if(!/^hinan\/[A-Za-z0-9._-]+\.glb$/.test(model)){
    throw new Error("ARモデルはhinanフォルダ内のGLBを選択してください。");
  }
  return {
    status:SHELTER_STATUS_VALUES.has(value.status)?value.status:"unknown",
    statusNote:String(value.statusNote||"").trim().slice(0,200),
    notes:String(value.notes??"").trim().slice(0,500),
    arEnabled:value.arEnabled!==false,
    arRadius:radius,
    arHeight:Number(height.toFixed(2)),
    arModel:model
  };
}

function shelterHistoryValue(value){
  if(!value)return null;
  return normalizedShelterSettings(value);
}

function shelterChangedFields(previous,next){
  const before=previous?normalizedShelterSettings(previous):null;
  return Object.keys(next).filter(key=>!before||JSON.stringify(before[key])!==JSON.stringify(next[key]));
}

async function listShelterSettings(){
  const result=await getDocs(query(collection(db,"managedShelters"),limit(200)));
  return result.docs.map(dataOf);
}

async function saveShelterSettings(shelter,settings,previous=null){
  const user=await requireAdmin();
  const shelterId=String(shelter?.id||"").trim();
  const shelterName=String(shelter?.name||"").trim().slice(0,255);
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(shelterId)||!shelterName){
    throw new Error("避難所データが正しくありません。");
  }
  const next=normalizedShelterSettings(settings);
  const changedFields=shelterChangedFields(previous,next);
  if(!changedFields.length)return shelterId;

  const settingsReference=doc(db,"managedShelters",shelterId);
  const historyReference=doc(collection(db,"shelterUpdateHistory"));
  const batch=writeBatch(db);
  batch.set(settingsReference,{
    shelterId,
    shelterName,
    ...next,
    updatedAt:serverTimestamp()
  });
  batch.set(historyReference,{
    action:"update",
    shelterId,
    shelterName,
    changedFields,
    previous:shelterHistoryValue(previous),
    next,
    updatedByUid:user.uid,
    updatedByName:profileName(user),
    updatedAt:serverTimestamp()
  });
  await batch.commit();
  return shelterId;
}

async function resetShelterSettings(shelter,previous=null){
  const user=await requireAdmin();
  const shelterId=String(shelter?.id||"").trim();
  const shelterName=String(shelter?.name||"").trim().slice(0,255);
  if(!shelterId||!shelterName)throw new Error("避難所データが正しくありません。");
  const settingsReference=doc(db,"managedShelters",shelterId);
  const historyReference=doc(collection(db,"shelterUpdateHistory"));
  const batch=writeBatch(db);
  batch.delete(settingsReference);
  batch.set(historyReference,{
    action:"reset",
    shelterId,
    shelterName,
    changedFields:["reset"],
    previous:shelterHistoryValue(previous),
    next:null,
    updatedByUid:user.uid,
    updatedByName:profileName(user),
    updatedAt:serverTimestamp()
  });
  await batch.commit();
}

async function listShelterUpdateHistory(){
  await requireAdmin();
  const result=await getDocs(query(collection(db,"shelterUpdateHistory"),orderBy("updatedAt","desc"),limit(50)));
  return result.docs.map(dataOf);
}

const api={
  waitForAuth,
  getCurrentUser:()=>auth.currentUser,
  listLeaderboard,
  getPublicProfile,
  listAnnouncements,
  sendFriendRequest,
  listFriendRequests,
  respondFriendRequest,
  removeFriendRequest,
  createGroup,
  joinGroup,
  listMyGroups,
  leaveGroup,
  watchGroup,
  watchGroupWalkCheckins,
  startGroupWalk,
  finishGroupWalk,
  checkInGroupWalk,
  unlockGroupWalkAchievement,
  addReview,
  listReviews,
  deleteReview,
  createQuizRoom,
  joinQuizRoom,
  watchQuizRoom,
  startQuizRoom,
  submitQuizAnswer,
  revealQuizAnswer,
  nextQuizQuestion,
  leaveQuizRoom,
  isAdmin,
  createAnnouncement,
  deleteAnnouncement,
  saveManagedSpot:(id,value)=>saveManaged("managedSpots",id,value),
  saveManagedQuiz:(id,value)=>saveManaged("managedQuizzes",id,value),
  listManagedSpots:includeDrafts=>listManaged("managedSpots",includeDrafts),
  listManagedQuizzes:includeDrafts=>listManaged("managedQuizzes",includeDrafts),
  deleteManagedSpot:id=>deleteManaged("managedSpots",id),
  deleteManagedQuiz:id=>deleteManaged("managedQuizzes",id),
  listAdminReviews,
  moderateReview,
  listShelterSettings,
  saveShelterSettings,
  resetShelterSettings,
  listShelterUpdateHistory
};

window.ShibakoreCloud=api;
window.dispatchEvent(new CustomEvent("shibakore-cloud-ready",{detail:{api}}));

export default api;
