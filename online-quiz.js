import cloud from "./firebase-features.js";

const questions=[
  {text:"三階櫓に3匹の鯱が載っている新発田の名所は？",choices:["清水園","蔵春閣","新発田城","諏訪神社"],answer:2},
  {text:"東公園に保存されている乗り物は？",choices:["路面電車","蒸気機関車","飛行機","船"],answer:1},
  {text:"蔵春閣を建てた新発田出身の実業家は？",choices:["渋沢栄一","岩崎弥太郎","前島密","大倉喜八郎"],answer:3},
  {text:"新発田駅の現在の駅舎がイメージしている建物は？",choices:["蔵春閣","新発田城","市役所","歴史図書館"],answer:1},
  {text:"王紋酒造で受け継がれている文化は？",choices:["染物","和菓子作り","日本酒造り","陶芸"],answer:2},
  {text:"新発田市の市街地を巡るときに便利なアプリ内機能は？",choices:["電卓","動画編集","音楽再生","ナビ付きマップ"],answer:3},
  {text:"スポットに近づくと解放される機能は？",choices:["天気予報","しばコレ図鑑","通販","家計簿"],answer:1},
  {text:"新発田の観光モデルを現地で見られる機能は？",choices:["避難所検索","設定","観光AR","バックアップ"],answer:2},
  {text:"イクネスしばたにある代表的な施設は？",choices:["水族館","空港","野球場","図書館"],answer:3},
  {text:"しばコレの街歩きで集められるものは？",choices:["株券","スタンプ","切符だけ","暗号資産"],answer:1}
];

const entry=document.getElementById("roomEntry");
const roomPanel=document.getElementById("roomPanel");
const questionPanel=document.getElementById("questionPanel");
const entryMessage=document.getElementById("entryMessage");
let roomCode="";
let room=null;
let players=[];
let stopWatching=null;
let answeredIndex=null;

const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
function message(text,type=""){entryMessage.textContent=text;entryMessage.className=`feature-message ${type}`}
function isHost(){return room?.hostId===cloud.getCurrentUser()?.uid}
function renderPlayers(){
  document.getElementById("playerList").innerHTML=players.map(player=>`<article class="player-card"><span>${escapeHtml(player.avatarEmoji||"👤")}</span><h3>${escapeHtml(player.name||"ユーザー")}${player.uid===room?.hostId?" 👑":""}</h3><strong>${Number(player.score)||0} pt</strong></article>`).join("");
}

function renderRoom(){
  if(!room)return;
  roomPanel.hidden=false;
  document.getElementById("roomCode").textContent=roomCode;
  renderPlayers();
  const lobby=room.status==="lobby";
  const playing=room.status==="playing";
  const finished=room.status==="finished";
  document.getElementById("hostLobbyActions").hidden=!(lobby&&isHost());
  document.getElementById("roomStatus").textContent=lobby?`${players.length}人参加中。ホストの開始を待っています。`:finished?"クイズ終了！最終順位を確認してください。":"クイズ対戦中です。";
  questionPanel.hidden=!playing;
  if(playing)renderQuestion();
  if(finished){questionPanel.hidden=true;document.getElementById("roomStatus").textContent=`優勝：${players[0]?.name||"参加者"}（${players[0]?.score||0}pt）`}
}

function renderQuestion(){
  const question=questions[room.questionIndex];
  if(!question)return;
  if(answeredIndex!==room.questionIndex){answeredIndex=room.questionIndex;document.getElementById("answerMessage").textContent=""}
  document.getElementById("questionNumber").textContent=`第${room.questionIndex+1}問 / ${questions.length}`;
  document.getElementById("questionText").textContent=question.text;
  const me=players.find(player=>player.uid===cloud.getCurrentUser()?.uid);
  document.getElementById("answerGrid").innerHTML=question.choices.map((choice,index)=>{
    const selected=me?.answeredQuestion===room.questionIndex&&me.answer===index;
    const state=room.revealed?(index===question.answer?"correct":selected?"wrong":""):selected?"selected":"";
    return `<button type="button" data-answer="${index}" class="${state}" ${room.revealed||me?.answeredQuestion===room.questionIndex?"disabled":""}>${index+1}. ${choice}</button>`;
  }).join("");
  const actions=document.getElementById("hostQuizActions");
  actions.hidden=!isHost();
  const reveal=document.getElementById("revealButton");
  reveal.disabled=false;
  reveal.hidden=room.revealed;
  const next=document.getElementById("nextButton");
  next.disabled=false;
  next.hidden=!room.revealed;
  next.textContent=room.questionIndex===questions.length-1?"結果発表":"次の問題";
  if(room.revealed)document.getElementById("answerMessage").textContent=`正解：${question.choices[question.answer]}`;
}

function watch(code){
  if(stopWatching)stopWatching();
  roomCode=code;
  entry.hidden=true;
  roomPanel.hidden=false;
  stopWatching=cloud.watchQuizRoom(code,value=>{room=value;renderRoom()},value=>{players=value;renderRoom()},error=>message(error.message,"error"));
}

document.getElementById("createRoomButton").addEventListener("click",async()=>{try{if(!cloud.getCurrentUser())throw new Error("マイページからログインしてください。");const code=await cloud.createQuizRoom();watch(code)}catch(error){message(error.message,"error")}});
document.getElementById("joinRoomForm").addEventListener("submit",async event=>{event.preventDefault();try{if(!cloud.getCurrentUser())throw new Error("マイページからログインしてください。");const code=await cloud.joinQuizRoom(document.getElementById("roomCodeInput").value);watch(code)}catch(error){message(error.message,"error")}});
document.getElementById("startQuizButton").addEventListener("click",async event=>{try{event.currentTarget.disabled=true;await cloud.startQuizRoom(roomCode)}catch(error){message(error.message,"error")}finally{event.currentTarget.disabled=false}});
document.getElementById("answerGrid").addEventListener("click",async event=>{const button=event.target.closest("[data-answer]");if(!button||room.revealed||button.disabled)return;try{document.querySelectorAll("#answerGrid button").forEach(item=>item.disabled=true);await cloud.submitQuizAnswer(roomCode,room.questionIndex,Number(button.dataset.answer));document.getElementById("answerMessage").textContent="回答を送信しました。"}catch(error){document.getElementById("answerMessage").textContent=error.message;renderQuestion()}});
document.getElementById("revealButton").addEventListener("click",async event=>{try{event.currentTarget.disabled=true;await cloud.revealQuizAnswer(roomCode,questions[room.questionIndex].answer)}catch(error){document.getElementById("answerMessage").textContent=error.message;event.currentTarget.disabled=false}});
document.getElementById("nextButton").addEventListener("click",async event=>{try{event.currentTarget.disabled=true;await cloud.nextQuizQuestion(roomCode,questions.length)}catch(error){document.getElementById("answerMessage").textContent=error.message;event.currentTarget.disabled=false}});
document.getElementById("copyRoomCodeButton").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(roomCode);document.getElementById("roomStatus").textContent="ルームコードをコピーしました。"}
  catch(error){document.getElementById("roomStatus").textContent="コピーできませんでした。コードを長押ししてコピーしてください。"}
});
document.getElementById("leaveRoomButton").addEventListener("click",async()=>{
  if(!roomCode)return;
  try{
    await cloud.leaveQuizRoom(roomCode);
    stopWatching?.();
    stopWatching=null;
    roomCode="";
    room=null;
    players=[];
    roomPanel.hidden=true;
    questionPanel.hidden=true;
    entry.hidden=false;
    message("ルームから退出しました。","success");
  }catch(error){document.getElementById("roomStatus").textContent=error.message}
});

await cloud.waitForAuth();
if(!cloud.getCurrentUser())message("マイページからGoogleまたはゲストでログインしてください。","error");
