// ランドマーク到達時にゲットするポイント
const landmarkPoints = window.ShibakoreData.landmarkPoints();

// ランドマークごとのクイズ（28か所×3問）
const quizData = window.ShibakoreData.quizData();

// URLからランドマーク名を取得
const params = new URLSearchParams(window.location.search);
const spotName = params.get("spot");

// localStorageから回答済み地点を取得
let answeredSpots = [];
try {
    const stored = JSON.parse(localStorage.getItem("answeredSpots"));
    answeredSpots = Array.isArray(stored) ? stored : [];
} catch (error) {
    answeredSpots = [];
}

// この地点をすでに回答しているか確認
if (answeredSpots.includes(spotName)) {
    document.querySelector(".quiz-container").style.display = "none";
    const scoreScreen = document.getElementById("scoreScreen");
    scoreScreen.classList.remove("hidden");
    document.getElementById("scoreText").textContent =
        `${spotName}のクイズはすでに回答済みです。`;
} else {
    const spot=[...window.ShibakoreData.gameSpots("normal"), ...window.ShibakoreData.gameSpots("rare"), window.ShibakoreData.gameTestSpot()].filter(Boolean).find(item=>item.name===spotName);
    if(!spot){startQuiz();}
    else{
        const box=document.getElementById("quizBox");
        const buttons=document.querySelector(".buttons");
        const retry=document.getElementById("skQuizRetry");
        const distance=(lat,lng)=>{
            const rad=n=>n*Math.PI/180;
            const a=Math.sin(rad(lat-spot.lat)/2)**2+Math.cos(rad(lat))*Math.cos(rad(spot.lat))*Math.sin(rad(lng-spot.lng)/2)**2;
            return 6371000*2*Math.asin(Math.sqrt(Math.min(1,a)));
        };
        function requestAccess(){
            buttons.hidden=true;retry.hidden=true;
            box.textContent="現在地を確認しています…";
            const fail=message=>{box.textContent=message;retry.hidden=false;};
            if(window.ShibakoreRelease.safeScore(localStorage.getItem("totalScore"))<(Number(spot.unlockPoint)||0)){fail("このクイズはまだ解放されていません。");return;}
            if(!navigator.geolocation){fail("位置情報を利用できません。");return;}
            navigator.geolocation.getCurrentPosition(position=>{
                if(distance(position.coords.latitude,position.coords.longitude)<=Number(spot.radius)){
                    buttons.hidden=false;retry.hidden=true;startQuiz();
                }else fail("クイズの範囲外です。スポットに近づいて再取得してください。");
            },()=>fail("現在地を取得できません。許可を確認して再取得してください。"),{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
        }
        retry.addEventListener("click",requestAccess);
        document.getElementById("title").textContent=spotName+" クイズ";
        requestAccess();
    }
}

// クイズ
function startQuiz() {

    document.getElementById("title").textContent =
        spotName ? spotName + " クイズ" : "〇×クイズ";

    const quizzes = quizData[spotName];

    // クイズが存在しない場合
    if (!Array.isArray(quizzes) || !quizzes.length) {
        document.getElementById("quizBox").textContent =
            "この地点のクイズはありません。";
        document.querySelector(".buttons").hidden = true;
        document.getElementById("explanation").textContent =
            "クイズマップから挑戦するスポットを選んでください。";
        return;
    }

    let index = 0;

    // このクイズでの正解数
    let score = 0;

    // 1問1200点
    const POINT = 1200;
    const answerButtons =
        document.querySelectorAll(".buttons button");
    let acceptingAnswer = true;

    // 問題表示
    function showQuiz() {
        const progress=document.getElementById("quizProgress");
        progress.hidden=false;
        progress.textContent=`第 ${index+1} 問 / ${quizzes.length} 問`;
        acceptingAnswer = true;
        answerButtons.forEach(button=>button.disabled=false);
        document.getElementById("result").textContent = "";
        document.getElementById("explanation").textContent = "";
        document.getElementById("quizBox").textContent =
            quizzes[index].q;
    }

    // 最初の問題を表示
    showQuiz();

    // 回答
    window.answer = function(userAnswer) {

        if (!acceptingAnswer) {
            return;
        }
        acceptingAnswer = false;
        answerButtons.forEach(button=>button.disabled=true);

        const quiz = quizzes[index];
        const correct = quiz.a;

        // 正解判定
        if (userAnswer === correct) {
            document.getElementById("result").textContent =
                "正解！";
            score++;
        } else {
            document.getElementById("result").textContent =
                "不正解…";
        }

        document.getElementById("explanation").textContent =
            "解説： " + quiz.explanation;

        // 次の問題へ
        index++;

        if (index < quizzes.length) {
            // 解説を読めるように、次の問題までは少し長めに表示する
            setTimeout(showQuiz, 2500);
        } else {
            setTimeout(showScore, 1500);
        }
    };

    // スコア表示
    async function showScore() {
        const finish=()=>{
        let latest=[];
        try{const value=JSON.parse(localStorage.getItem("answeredSpots"));if(Array.isArray(value))latest=value;}catch{}
        if(latest.includes(spotName)){
            document.querySelector(".quiz-container").style.display="none";
            document.getElementById("scoreScreen").classList.remove("hidden");
            document.getElementById("scoreText").textContent="この地点のポイントは受取済みです。";
            return;
        }
        answeredSpots=latest;
      //クイズの得点
        const quizScore = score * POINT;
      //ランドマーク到達時の得点
        const landmarkPoint =
          landmarkPoints[spotName] || 0;
      //今回の総獲得点
        const earnedScore=quizScore + landmarkPoint;

        // 合計得点を取得
        let totalScore = window.ShibakoreRelease.safeScore(localStorage.getItem("totalScore"));

        // 今回の得点を加算
        const creditedScore=Math.min(10000000-totalScore,earnedScore);
        totalScore += creditedScore;

        // localStorageに保存
        localStorage.setItem(
            "totalScore",
            totalScore
        );

        // 回答済み地点として保存
        answeredSpots.push(spotName);

        localStorage.setItem(
            "answeredSpots",
            JSON.stringify(answeredSpots)
        );
        window.ShibakoreUser?.recordQuiz(spotName);
        window.dispatchEvent(new Event("shibakore-progress-changed"));

        // クイズ画面を消す
        document.querySelector(".quiz-container").style.display =
            "none";

        // スコア画面表示
        document.getElementById("scoreScreen")
            .classList.remove("hidden");

    // 結果表示
    document.getElementById("scoreText").innerHTML = `
        ${quizzes.length}問中 ${score}問正解<br>
        クイズ得点：${quizScore}点<br>
        ランドマークボーナス：${landmarkPoint}点<br>
        <strong>今回の獲得得点：${creditedScore}点</strong>
    `;
        };
        if(navigator.locks?.request) await navigator.locks.request("shibakore-points",finish);
        else finish();
    }
}
