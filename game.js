// ランドマーク一覧
const spots = [
    {
        name: "新発田城跡",        //ランドマーク名称
        lat: 37.954824724542696,   //緯度
        lng: 139.326001834219947,  //経度
        radius: 50,                //leaflet-circle-radius[m] 有効範囲
        image:"castle.png"         //イメージ画像
    },
    {
        name: "清水園",
        lat: 37.943791,
        lng: 139.328785,
        radius: 50,
        image:"shimizuen.jpg"
    },
    {
        name: "蔵春閣",
        lat: 37.94389807273562,
        lng: 139.3317142467578,
        radius: 20,
        image:"zousyunkaku.png"
    },
    {
        name: "東公園のSL",
        lat: 37.94371455113034,
        lng: 139.33219327519282,
        radius: 20,
        image:"sl.jpg"
    },
    {
        name: "諏訪神社",
        lat: 37.944214,
        lng: 139.332004,
        radius: 20,
        image:"suwa.jpg"
    },
    {
        name: "新発田市役所",
        lat: 37.947839,
        lng: 139.327160,
        radius: 30,
        image:"city-hall.jpg"
    },
    {
        name: "王紋酒造",
        lat: 37.94436989072327,
        lng: 139.33066511399528,
        radius: 30,
        image:"oumon.jpg"
    },
    {
        name: "五十公野公園",
        lat: 37.939869,
        lng: 139.356680,
        radius: 50,
        image:"ijimino.png",
    },
    {
        name: "五十公野森林館",
        lat: 37.940226582923955,
        lng: 139.35739739163068,
        radius: 25,
        image:"ijimino.png",
    },
    {
        name: "カルチャーセンター",
        lat: 37.950246,
        lng: 139.338618,
        radius: 45,
        image:"culture.jpg"
    },
    {
        name: "新発田駅",
        lat: 37.94413,
        lng: 139.33510,
        radius: 35,
        image:"station.png",
    },
    {
        name: "あやめの湯",
        lat: 37.953545,
        lng: 139.3549475,
        radius: 50,
        image:"ayamenoyu.jpg"
    },
    {
        name: "イクネスしばた",
        lat: 37.944357,
        lng: 139.333388,
        radius: 30,
        image:"ikunesu.jpg"
    },
    {
        name: "市民文化会館",
        lat: 37.951722,
        lng:139.326564,
        radius: 30,
        image:"civic-hall.jpg"
    },
    {
        name: "新発田歴史図書館",
        lat: 37.951279909157336,
        lng: 139.32774756292181,
        radius: 30,
        image:"history-library.jpg"
    },
    {
        name: "旧新発田市役所",
        lat: 37.950883,
        lng: 139.327898,
        radius: 30,
        image:"old-city-hall.png"
    },
    {
        name: "新潟職能短大",
        lat: 37.956067,
        lng: 139.337938,
        radius:150,
        image:"college.png",
    },
    {
        name: "菊水",
        lat: 37.960376479226,
        lng: 139.35429135822383,
        radius: 30,
        image:"kikusui.jpg"
    },
    {
      name: "ボン・タケダ",
      lat: 37.94039,
      lng: 139.33600,
      radius: 50,
      image:"bontakeda.jpg"
    },
];

//激レアランドマーク
const spots2 =[
    {
        name: "テスト",
        //学校用 激レアスポット
        //lat: 37.958972,
        //lng:139.339891,
        lat:37.95693480157634,
        lng:139.3360638811011,
        radius: 80,
        unlockPoint:0,
        image:null
    },
    {
      name: "藤倉メンチカツや",
      lat: 37.93682,
      lng: 139.34488,
      radius:50,
      unlockPoint:480,
      image:"menchi.jpg"
    },
    {
      name: "いっぷく",
      lat: 37.94437654050752,
      lng: 139.3407439626735,
      radius: 50,
      unlockPoint:960,
      image:"ippuku.jpg"
    },
    {
      name: "文化洋食ino",
      lat: 37.96236411397717,
      lng: 139.33428189358867 ,
      radius: 50,
      unlockPoint:1440,
      image:"ino.jpg"
    },
    {
      name: "やすけカレー",
      lat: 37.93774827263629,
      lng: 139.33615892651278 ,
      radius: 50,
      unlockPoint:1920,
      image:"yasuke.jpg"
    },
    {
      name: "お食事処 蒲城",
      lat: 37.95049684,
      lng: 139.3394747,
      radius: 50,
      unlockPoint:2400,
      image:"kamajo.jpg"
    },
    {
      name: "コーヒーマリーナ 煉瓦屋",
      lat: 37.94901564395905,
      lng: 139.3243217255289,
      radius: 50,
      unlockPoint:3360,
      image:"rengaya.png"
    },
    {
      name: "パーラーやお屋",
      lat: 37.9584998,
      lng: 139.3425282,
      radius: 50,
      unlockPoint:3360,
      image:null
    },
]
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

//配列で指定したランドマークにマーカー表示
spots.forEach(spot => {
    //マーカークリック時にランドマーク名称とイメージ画像表示
    const popupContent = `
        <div style="text-align:center;">
            <h3>${spot.name}</h3>
            <img
                src="${spot.image}"
                class="spot-image"
                alt="${spot.name}の写真"><br>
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
if (navigator.geolocation) {
navigator.geolocation.watchPosition(
    position => {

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
            : "現在地を取得できませんでした。電波の良い場所で再読み込みしてください。";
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
