import firebase, {auth} from "./firebase-service.js";

const screen=document.getElementById("welcomeLogin");
const phone=document.querySelector(".phone");
const loading=document.getElementById("welcomeLoginLoading");
const actions=document.getElementById("welcomeLoginActions");
const googleButton=document.getElementById("welcomeGoogleButton");
const guestButton=document.getElementById("welcomeGuestButton");
const message=document.getElementById("welcomeLoginMessage");

function setBusy(busy,text=""){
  googleButton.disabled=busy;
  guestButton.disabled=busy;
  message.textContent=text;
}

function showLogin(){
  screen.hidden=false;
  loading.hidden=true;
  actions.hidden=false;
  phone.inert=true;
  phone.setAttribute("aria-hidden","true");
  document.body.classList.add("welcome-open");
}

function openApp(){
  localStorage.setItem("shibakoreWelcomeComplete","1");
  screen.hidden=true;
  phone.inert=false;
  phone.removeAttribute("aria-hidden");
  document.body.classList.remove("welcome-open");
}

function errorMessage(error){
  if(error?.code==="auth/popup-closed-by-user")return "ログイン画面が閉じられました。もう一度お試しください。";
  if(error?.code==="auth/popup-blocked")return "ログイン画面を開けませんでした。ブラウザのポップアップを許可してください。";
  if(error?.code==="auth/network-request-failed")return "通信に失敗しました。ネット接続を確認してください。";
  return error?.message||"ログインに失敗しました。もう一度お試しください。";
}

async function signIn(method,label){
  setBusy(true,`${label}を開始しています…`);
  try{
    await method();
    openApp();
  }catch(error){
    console.error("Welcome login failed",error);
    setBusy(false,errorMessage(error));
  }
}

googleButton.addEventListener("click",()=>signIn(firebase.signInGoogle,"Googleログイン"));
guestButton.addEventListener("click",()=>signIn(firebase.signInGuest,"ゲスト利用"));

try{
  await auth.authStateReady();
  if(firebase.getUser())openApp();
  else showLogin();
}catch(error){
  console.error("Authentication initialization failed",error);
  showLogin();
  setBusy(false,"アカウント確認に失敗しました。ゲスト利用をお試しください。");
}
