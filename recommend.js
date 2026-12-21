"use strict";

const spots = Array.isArray(window.ShibakoreData?.recommendations())
    ? window.ShibakoreData.recommendations()
    : [];

let selectedPurposes = [];
let selectedPeople = "";
let selectedTime = "";

function escapeRecommendText(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]
    );
}

function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
}

const purposeButtons = document.querySelectorAll("[data-purpose]");
purposeButtons.forEach(button => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
        const purpose = button.dataset.purpose;
        if (selectedPurposes.includes(purpose)) {
            selectedPurposes = selectedPurposes.filter(item => item !== purpose);
            button.classList.remove("selected");
            button.setAttribute("aria-pressed", "false");
        } else {
            selectedPurposes.push(purpose);
            button.classList.add("selected");
            button.setAttribute("aria-pressed", "true");
        }
    });
});

const peopleButtons = document.querySelectorAll("[data-people]");
peopleButtons.forEach(button => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
        selectedPeople = button.dataset.people;
        peopleButtons.forEach(item => {
            item.classList.remove("selected");
            item.setAttribute("aria-pressed", "false");
        });
        button.classList.add("selected");
        button.setAttribute("aria-pressed", "true");
    });
});

const timeButtons = document.querySelectorAll("[data-time]");
timeButtons.forEach(button => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
        selectedTime = button.dataset.time;
        timeButtons.forEach(item => {
            item.classList.remove("selected");
            item.setAttribute("aria-pressed", "false");
        });
        button.classList.add("selected");
        button.setAttribute("aria-pressed", "true");
    });
});

const searchButton = document.getElementById("searchButton");
searchButton.addEventListener("click", searchSpots);

function searchSpots() {
    if (spots.length === 0) {
        alert("おすすめスポットのデータを読み込めませんでした。");
        return;
    }
    if (selectedPurposes.length === 0) {
        alert("観光の目的を1つ以上選択してください。");
        return;
    }

    const results = spots.map(spot => {
        const scores = spot.score && typeof spot.score === "object"
            ? spot.score
            : {};
        const people = Array.isArray(spot.people) ? spot.people : [];
        const times = Array.isArray(spot.time) ? spot.time : [];
        let totalScore = selectedPurposes.reduce(
            (total, purpose) => total + (Number(scores[purpose]) || 0),
            0
        );
        if (selectedPeople && people.includes(selectedPeople)) totalScore += 1;
        if (selectedTime && times.includes(selectedTime)) totalScore += 1;
        return {...spot, totalScore};
    });

    const ranked = shuffle(results).sort(
        (first, second) => second.totalScore - first.totalScore
    );
    const fifth = ranked[Math.min(4, ranked.length - 1)];
    const threshold = fifth ? fifth.totalScore : Number.NEGATIVE_INFINITY;
    const selected = ranked
        .filter(spot => spot.totalScore >= threshold)
        .slice(0, 10);

    displayResults(selected);
}

function displayResults(results) {
    const resultArea = document.getElementById("result");
    const resultList = document.getElementById("resultList");
    resultList.replaceChildren();

    let rank = 1;
    results.forEach((spot, index) => {
        if (index > 0 && spot.totalScore < results[index - 1].totalScore) {
            rank = index + 1;
        }

        const card = document.createElement("div");
        card.className = "spot-card";
        const safeName = escapeRecommendText(spot.name);
        const safeDescription = escapeRecommendText(spot.description);
        const safeAccess = escapeRecommendText(spot.access);
        const safePurposes = escapeRecommendText(selectedPurposes.join("・"));
        const score = Number.isInteger(spot.totalScore)
            ? spot.totalScore
            : spot.totalScore.toFixed(1);
        const mapTarget = encodeURIComponent(spot.id || spot.name);

        card.innerHTML = `
            <div class="rank">${rank}位</div>
            <h3>${safeName}</h3>
            <div class="score">おすすめ度 ${score}点</div>
            <p>${safeDescription}</p>
            <div class="reason">
                💡 <strong>おすすめ理由</strong><br>
                「${safePurposes}」を楽しみたいあなたにおすすめです。
            </div>
            <div class="access">
                🚶 <strong>アクセス</strong><br>
                ${safeAccess}
            </div>
            <a class="map-link" href="map.html?spot=${mapTarget}">🗺️ マップで確認</a>
        `;
        resultList.appendChild(card);
    });

    resultArea.style.display = "block";
    resultArea.scrollIntoView({behavior: "smooth"});
}
