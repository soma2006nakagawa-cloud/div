/* Shared release UI; no network logging or tracking. */
(()=>{
  "use strict";
  const KEY="shibakoreTheme", GUIDE="shibakoreGuideSeen";
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  const prefers=window.matchMedia("(prefers-color-scheme: dark)");
  const safeScore=value=>{const n=Number(value);return Number.isSafeInteger(n)&&n>=0&&n<=10000000?n:0;};
  window.ShibakoreRelease={safeScore};
  const theme=()=>["system","light","dark"].includes(read(KEY))?read(KEY):"system";
  function applyTheme(){
    const mode=theme(), dark=mode==="dark"||(mode==="system"&&prefers.matches);
    document.documentElement.dataset.theme=dark?"dark":"light";
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=dark?"#203126":"#4f9f38";
  }
  applyTheme();
  prefers.addEventListener?.("change",applyTheme);
  window.addEventListener("storage",e=>{if(e.key===KEY)applyTheme()});
  let installPrompt=null, syncError=false, resourceError=false;
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;updateInstallText()});
  window.addEventListener("appinstalled",()=>{installPrompt=null;updateInstallText()});
  const installed=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  function updateInstallText(){
    const help=document.getElementById("skInstallHelp");
    const button=document.getElementById("skInstall");
    if(!help||!button)return;
    button.disabled=installed();
    help.textContent=installed()?"ホーム画面から起動しています。":installPrompt?"ボタンを押してインストールできます。":"AndroidはChromeのメニューから「ホーム画面に追加」、iPhoneはSafariの共有メニューから「ホーム画面に追加」を選んでください。";
  }
  function updateNotice(){
    const el=document.getElementById("skConnectionNotice");
    if(!el)return;
    const message= !navigator.onLine?"オフラインです。オンライン機能・地図や避難所の最新情報は利用できない場合があります。":
      window.ShibakoreDataError?"スポットデータの読み込みに失敗しました。":
      resourceError?"一部の機能の読み込みに失敗しました。":
      syncError?"クラウド同期に失敗しました。端末の進捗は保持されています。":"";
    el.hidden=!message;
    el.querySelector("span").textContent=message;
    const retry=el.querySelector("button");retry.hidden=!navigator.onLine;
    retry.textContent=syncError&&!resourceError&&!window.ShibakoreDataError?"同期を再試行":"再読み込み";
  }
  window.addEventListener("online",updateNotice);
  window.addEventListener("offline",updateNotice);
  window.addEventListener("shibakore-sync-status",e=>{
    if(e.detail?.state==="error")syncError=true;
    else if(e.detail?.state==="synced")syncError=false;
    updateNotice();
  });
  window.addEventListener("error",e=>{
    if(e.target instanceof HTMLScriptElement||e.target instanceof HTMLLinkElement){resourceError=true;updateNotice();}
  },true);
  function setup(){
    applyTheme();
    const picker=document.getElementById("skTheme");
    if(picker){picker.value=theme();picker.addEventListener("change",()=>{write(KEY,picker.value);applyTheme()});}
    document.getElementById("skInstall")?.addEventListener("click",async()=>{
      if(installPrompt){
        const prompt=installPrompt;installPrompt=null;
        try{await prompt.prompt();await prompt.userChoice}catch{}
      }
      updateInstallText();
    });
    updateInstallText();
    const notice=document.createElement("aside");
    notice.id="skConnectionNotice";notice.className="sk-connection";notice.hidden=true;
    notice.setAttribute("role","status");
    notice.innerHTML='<span></span><button type="button">再読み込み</button>';
    notice.querySelector("button").addEventListener("click",async()=>{
      if(syncError&&!resourceError&&!window.ShibakoreDataError&&window.ShibakoreFirebase?.retrySync){
        const button=notice.querySelector("button");button.disabled=true;
        try{await window.ShibakoreFirebase.retrySync()}finally{button.disabled=false;updateNotice();}
      }else if(confirm("画面を再読み込みしますか？未完了のクイズなどは最初からになります。")) location.reload();
    });
    document.body.append(notice);updateNotice();
    const guide=document.createElement("dialog");
    guide.className="sk-guide";guide.setAttribute("aria-labelledby","skGuideTitle");
    guide.innerHTML=`<h2 id="skGuideTitle">しばコレの楽しみ方</h2>
      <div id="skGuideBody"></div><p id="skGuideCount" class="sk-guide-count" aria-live="polite"></p>
      <div class="sk-guide-actions"><button type="button" id="skGuideSkip">閉じる</button><button type="button" id="skGuideBack">戻る</button><button type="button" id="skGuideNext">次へ</button></div>`;
    document.body.append(guide);
    const slides=[
      ["🗺️","新発田を探す","マップや近くのスポットで目的地を探そう。位置情報の利用を許可すると、現在地や近くの場所を確認できます。"],
      ["📷","現地で体験する","スポットを訪れるとAR、クイズ、スタンプ、図鑑を楽しめます。ARにはカメラへの許可が必要です。歩きながら画面を操作しないでください。"],
      ["🏆","集めてつながる","ポイントや称号を集め、仲間と街歩き・オンラインクイズを楽しもう。進捗はマイページで確認できます。"],
      ["🛡️","安全に街歩き","避難所は「ひなん」から確認できます。災害時は自治体の最新情報・避難指示を優先してください。設定から表示テーマやホーム画面への追加もできます。"]
    ];
    let step=0;
    const show=()=>{
      const [icon,title,body]=slides[step];
      guide.querySelector("#skGuideBody").innerHTML=`<div class="sk-guide-icon">${icon}</div><h3>${title}</h3><p>${body}</p>`;
      guide.querySelector("#skGuideCount").textContent=`${step+1} / ${slides.length}`;
      guide.querySelector("#skGuideBack").disabled=step===0;
      guide.querySelector("#skGuideNext").textContent=step===slides.length-1?"はじめる":"次へ";
    };
    const open=()=>{if(guide.open)return;step=0;show();guide.showModal()};
    const close=()=>{write(GUIDE,"1");guide.close()};
    guide.querySelector("#skGuideSkip").addEventListener("click",close);
    guide.querySelector("#skGuideBack").addEventListener("click",()=>{if(step>0){step--;show()}});
    guide.querySelector("#skGuideNext").addEventListener("click",()=>{if(step<slides.length-1){step++;show()}else close()});
    guide.addEventListener("close",()=>write(GUIDE,"1"));
    document.querySelectorAll(".sk-guide-open").forEach(button=>button.addEventListener("click",open));
    const home=document.querySelector(".phone");
    if(home&&document.getElementById("welcomeLogin")){
      const maybeOpen=()=>{if(!home.inert&&!read(GUIDE)){open();observer.disconnect()}};
      const observer=new MutationObserver(maybeOpen);observer.observe(home,{attributes:true,attributeFilter:["inert","aria-hidden"]});
      maybeOpen();
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup,{once:true});else setup();
  if("serviceWorker" in navigator&&window.isSecureContext){
    window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}),{once:true});
  }
})();
