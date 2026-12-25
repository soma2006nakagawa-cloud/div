// ランドマーク一覧
const spots = window.ShibakoreData.gameSpots("normal");

//激レアランドマーク
const spots2 = [window.ShibakoreData.gameTestSpot(), ...window.ShibakoreData.gameSpots("rare")].filter(Boolean)
// 現在地用アイコン
const userIcon = L.icon({
    iconUrl: "current-pin.png",
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
});

//地図初期化(新発田駅中心)
const map = L.map('map').setView(
    [37.94410134702021, 139.3350867139979],17);

// 最初の現在地取得時だけ地図を現在地へ移動する
let firstLocation = true;

// 現在地を保存
let currentLat = null;
let currentLng = null;


// タイル
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

function escapeGameText(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]
    );
}

//配列で指定したランドマークにマーカー表示
spots.forEach(spot => {
    //マーカークリック時にランドマーク名称とイメージ画像表示
    const safeName = escapeGameText(spot.name);
    const image = spot.image
        ? `<img src="${escapeGameText(spot.image)}" class="spot-image" alt="${safeName}の写真"><br>`
        : "";
    const popupContent = `
        <div style="text-align:center;">
            <h3>${safeName}</h3>
            ${image}
        </div>
    `;
    L.marker([spot.lat, spot.lng]).addTo(map)
        .bindPopup(popupContent);

    //クイズ出題可能範囲の円
    L.circle([spot.lat, spot.lng], {
        radius: spot.radius,
        color: 'blue',
        fillOpacity: 0.2
    }).addTo(map);
});


function readStoredArray(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : [];
    } catch (error) {
        return [];
    }
}

// 激レアランドマークの解放・表示
function updateRareSpots() {

    const totalScore =
        Number(localStorage.getItem("totalScore")) || 0;

    const answeredSpots = readStoredArray("answeredSpots");

    spots2.forEach(spot => {

        // 必要得点未達
        if (totalScore < spot.unlockPoint) {
            return;
        }
        // すでにピンを作成済み
        if (spot.marker) {
            return;
        }
        // 回答済みかどうか
        const answered =
            answeredSpots.includes(spot.name);
        //激レアのピンは☆になってる
        const marker = L.marker([
            spot.lat,
            spot.lng
        ],{
            icon:L.icon({
                iconUrl:'rare-pin.png',
                iconSize:[40,40],
                iconAnchor:[20,40],
                popupAnchor:[0,-40]
            })
        }).addTo(map);

        //激レアの回答可能範囲
        L.circle([spot.lat, spot.lng], {
            radius: spot.radius,
            color: 'gold',
            fillColor: 'gold',
            fillOpacity: 0.2
        }).addTo(map);

        let popupContent;

        if (answered) {
            popupContent = `
                <div style="text-align:center;">
                    <h3>★ ${spot.name}</h3>
                    <p>回答済み</p>
                </div>
            `;
        } else {
            const image = spot.image
                ? `<img src="${spot.image}" class="spot-image" alt="${spot.name}の写真"><br>`
                : "";
            popupContent = `
                <div style="text-align:center;">
                    <h3>★ ${spot.name}</h3>
                    ${image}
                    <p>激レアスポット解放！</p>
                </div>
            `;
        }

        marker.bindPopup(popupContent);

        // マーカーを保存
        spot.marker = marker;
    });
}

// ページ読み込み時に確認
updateRareSpots();

// ====== 距離計算 ======
function getDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = x => x * Math.PI / 180;

    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);

    const a = Math.sin(dLat/2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng/2) ** 2;

    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ====== 現在地取得 ======
let answeredSpots = readStoredArray("answeredSpots");

// ランドマーク到達ポイント用
let arrivalSpots = readStoredArray("arrivalSpots");


// ====== 現在地取得 ======
let quizWatchId=null;
function requestQuizLocation(){
if (navigator.geolocation) {
if(quizWatchId!==null) navigator.geolocation.clearWatch(quizWatchId);
document.getElementById("coords").textContent="現在地を取得中...";
quizWatchId=navigator.geolocation.watchPosition(
    position => {

        answeredSpots=readStoredArray("answeredSpots");
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;

        // 現在地を保存
        currentLat = userLat;
        currentLng = userLng;

        if (firstLocation) {
            map.setView(
                [userLat, userLng],
                17
            );
            firstLocation = false;
        }

        const coordsElement =
            document.getElementById("coords");

        if (coordsElement) {
            coordsElement.innerHTML = `
                緯度: ${userLat.toFixed(6)}<br>
                経度: ${userLng.toFixed(6)}
            `;

        }
        if (window.userMarker) {
            window.userMarker.setLatLng([userLat,userLng]);
        } else {
            window.userMarker = L.marker(
                [userLat, userLng],
                {
                    icon: userIcon
                }
            )
            .addTo(map)
            .bindPopup("現在地");
        }

        let found = false;

        spots.forEach(spot => {
            const distance =
                getDistance(
                    userLat,
                    userLng,
                    spot.lat,
                    spot.lng
                );

            if (
                !answeredSpots.includes(spot.name) &&
                distance <= spot.radius
            ) {
                found = true;
                document.getElementById(
                    "result"
                ).innerHTML = `
                    <div class="quiz-notice">
                        <div class="arrival">
                            🎉 スポット到着！
                        </div>
                        <div class="spot-name">
                            📍 ${spot.name}
                        </div>
                        <div class="message">
                            この場所についての
                            クイズに<br>
                            挑戦してみよう！
                            <br>
                            <strong>
                                正解するとポイントGET！
                            </strong>
                        </div>

                        <a
                            class="quiz-button"
                            href="quiz.html?spot=${encodeURIComponent(spot.name)}"
                        >
                            🧩 クイズに挑戦する！
                        </a>
                    </div>
                `;
            }
        });

        spots2.forEach(spot => {
            const totalScore =
                Number(
                    localStorage.getItem(
                        "totalScore"
                    )
                ) || 0;

            // 必要得点に達していない
            if (
                totalScore <
                spot.unlockPoint
            ) {
                return;
            }
            const distance =
                getDistance(
                    userLat,
                    userLng,
                    spot.lat,
                    spot.lng
                );
            if (
                !answeredSpots.includes(
                    spot.name
                ) &&
                distance <= spot.radius
            ) {
                found = true;
                document.getElementById(
                    "result"
                ).innerHTML = `
                    <div class="quiz-notice rare-notice">
                        <div class="arrival">
                            ✨ 激レアスポット発見！ ✨
                        </div>
                        <div class="spot-name">
                            ⭐ ${spot.name}
                        </div>
                        <div class="message">
                            激レアスポットの
                            クイズが解放されました！
                            <br>
                            <strong>
                                ボーナスポイントGETのチャンス！
                            </strong>
                        </div>
                        <a
                            class="quiz-button rare-button"
                            href="quiz.html?spot=${encodeURIComponent(spot.name)}"
                        >
                            ⭐ 特別クイズに挑戦！
                        </a>
                    </div>
                `;
            }
        });

        if (!found) {
            document.getElementById(
                "result"
            ).innerHTML =
                "新発田市内を移動してください";
        }
    },

    error => {
        console.error(
            "位置情報エラー:",
            error
        );
        const message = error.code === 1
            ? "位置情報の利用が許可されていません。端末の設定を確認してください。"
            : "現在地を取得できませんでした。電波の良い場所で再取得してください。";
        document.getElementById("coords").textContent = message;
        document.getElementById("result").textContent = message;
    },
    {
        enableHighAccuracy:true,
        maximumAge:5000,
        timeout:15000
    }
);
} else {
    document.getElementById("coords").textContent =
        "このブラウザでは位置情報を利用できません。";
    document.getElementById("result").textContent =
        "位置情報に対応した端末で開いてください。";
}

}
document.getElementById("skGameRetry").addEventListener("click",requestQuizLocation);
requestQuizLocation();

// 合計得点を表示

function updateTotalScore() {

    const totalScore =
        Number(localStorage.getItem("totalScore")) || 0;

    const scoreElement =
        document.getElementById("totalScore");

    if (scoreElement) {
        scoreElement.textContent =
            `現在の得点：${totalScore}点`;
    }

    // 激レアスポットの解放状況を更新
    updateRareSpots();
}

// ページ読み込み時に得点を表示
updateTotalScore();

// 開発用：得点・回答履歴をリセット
function resetGame() {

    const result =
        confirm(
            "得点と回答履歴をすべてリセットしますか？"
        );

    if (!result) {
        return;
    }

    // 得点を0にする
    localStorage.setItem(
        "totalScore",
        "0"
    );

    // 回答済み地点を空にする
    localStorage.setItem(
        "answeredSpots",
        JSON.stringify([])
    );

    localStorage.setItem(
        "arrivalSpots",
        JSON.stringify([])
    );
    localStorage.setItem("shibakoreForceCloudReplace","1");
    window.dispatchEvent(new Event("shibakore-progress-changed"));

    alert("得点と回答履歴をリセットしました。");

    // 得点表示を更新
    updateTotalScore();

    // ページを再読み込み
    location.reload();
}
