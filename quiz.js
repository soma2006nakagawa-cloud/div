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
    startQuiz();
}

// クイズ
function startQuiz() {

    document.getElementById("title").textContent =
        spotName ? spotName + " クイズ" : "〇×クイズ";

    const quizzes = quizData[spotName];

    // クイズが存在しない場合
    if (!quizzes) {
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
    function showScore() {
      //クイズの得点
        const quizScore = score * POINT;
      //ランドマーク到達時の得点
        const landmarkPoint =
          landmarkPoints[spotName] || 0;
      //今回の総獲得点
        const earnedScore=quizScore + landmarkPoint;

        // 合計得点を取得
        let totalScore =
            Number(localStorage.getItem("totalScore")) || 0;

        // 今回の得点を加算
        totalScore += earnedScore;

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
        <strong>今回の獲得得点：${earnedScore}点</strong>
    `;
    }
}

