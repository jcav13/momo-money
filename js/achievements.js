const Achievements = (() => {

    const collection = [

        {
            id: "first-bloom",
            name: "First Bloom",
            japanese: "はじめの一歩",
            icon: "🌸",
            rarity: "common",
            metric: "workingDays",
            target: 1,
            description: "Complete your first working day"
        },
        {
            id: "popular-girl",
            name: "Popular Girl",
            japanese: "人気者",
            icon: "🎀",
            rarity: "common",
            metric: "appointments",
            target: 100,
            description: "Complete 100 appointments"
        },
        {
            id: "loved",
            name: "Loved by Everyone",
            japanese: "みんなの人気者",
            icon: "💌",
            rarity: "rare",
            metric: "appointments",
            target: 250,
            description: "Complete 250 appointments"
        },
        {
            id: "butterfly",
            name: "Business Butterfly",
            japanese: "輝く蝶",
            icon: "🦋",
            rarity: "rare",
            metric: "appointments",
            target: 500,
            description: "Complete 500 appointments"
        },
        {
            id: "strawberry",
            name: "Strawberry Sweetheart",
            japanese: "いちご姫",
            icon: "🍓",
            rarity: "common",
            metric: "gross",
            target: 5000,
            description: "Earn $5,000 in revenue"
        },
        {
            id: "peach-princess",
            name: "Peach Princess",
            japanese: "もも姫",
            icon: "🍑",
            rarity: "rare",
            metric: "gross",
            target: 10000,
            description: "Earn $10,000 in revenue"
        },
        {
            id: "diamond-girl",
            name: "Diamond Girl",
            japanese: "ダイヤモンド",
            icon: "💎",
            rarity: "super-rare",
            metric: "gross",
            target: 50000,
            description: "Earn $50,000 in revenue"
        },
        {
            id: "golden-day",
            name: "Golden Day",
            japanese: "黄金の日",
            icon: "👑",
            rarity: "super-rare",
            metric: "bestDay",
            target: 500,
            description: "Earn $500 disposable income in one day"
        },
        {
            id: "shopping-princess",
            name: "Shopping Princess",
            japanese: "お買い物姫",
            icon: "🛍️",
            rarity: "rare",
            metric: "disposable",
            target: 10000,
            description: "Earn $10,000 in spending money"
        },
        {
            id: "pink-fortune",
            name: "Pink Fortune",
            japanese: "ピンクの幸せ",
            icon: "💖",
            rarity: "super-rare",
            metric: "disposable",
            target: 25000,
            description: "Earn $25,000 in spending money"
        },
        {
            id: "peach-royalty",
            name: "Peach Royalty",
            japanese: "ももの女王",
            icon: "🏰",
            rarity: "legendary",
            metric: "disposable",
            target: 50000,
            description: "Earn $50,000 in spending money"
        },
        {
            id: "future-pearl",
            name: "Future Pearl",
            japanese: "未来の真珠",
            icon: "🐚",
            rarity: "rare",
            metric: "super",
            target: 5000,
            description: "Allocate $5,000 towards super"
        },
        {
            id: "diamond-future",
            name: "Diamond Future",
            japanese: "輝く未来",
            icon: "💍",
            rarity: "super-rare",
            metric: "super",
            target: 10000,
            description: "Allocate $10,000 towards super"
        },
        {
            id: "little-moon",
            name: "Little Moon",
            japanese: "小さな月",
            icon: "🌙",
            rarity: "common",
            metric: "workingDays",
            target: 50,
            description: "Complete 50 working days"
        },
        {
            id: "sakura-journey",
            name: "Sakura Journey",
            japanese: "桜の旅",
            icon: "🌷",
            rarity: "rare",
            metric: "workingDays",
            target: 100,
            description: "Complete 100 working days"
        },
        {
            id: "platinum-princess",
            name: "Platinum Princess",
            japanese: "プラチナ姫",
            icon: "🦢",
            rarity: "legendary",
            metric: "gross",
            target: 100000,
            description: "Earn $100,000 in revenue"
        }

    ];

    function calculate(records) {

        const metrics = {
            workingDays: 0,
            appointments: 0,
            gross: 0,
            disposable: 0,
            super: 0,
            bestDay: 0
        };

        records.forEach(record => {

            const result = record.calculated;

            if (!result) return;

            if (result.totalAppointments > 0) {
                metrics.workingDays++;
            }

            metrics.appointments +=
                Number(result.totalAppointments) || 0;

            metrics.gross +=
                Number(result.grossRevenue) || 0;

            metrics.disposable +=
                Number(result.disposableIncome) || 0;

            metrics.super +=
                Number(result.superProvision) || 0;

            metrics.bestDay = Math.max(
                metrics.bestDay,
                Number(result.disposableIncome) || 0
            );

        });

        return collection.map(sticker => {

            const current = metrics[sticker.metric];

            return {
                ...sticker,
                current,
                unlocked: current >= sticker.target,
                progress: Math.max(
                    0,
                    Math.min(100,
                        current / sticker.target * 100
                    )
                )
            };

        });

    }
function render(records) {

    const stickers = calculate(records);

    const unlocked = stickers.filter(
        sticker => sticker.unlocked
    ).length;

    document.getElementById("album-count").textContent =
        `${unlocked} / ${stickers.length}`;

    document.getElementById("sticker-book-count").textContent =
        `${unlocked} / ${stickers.length} collected`;

    document.getElementById("album-progress-fill").style.width =
        `${unlocked / stickers.length * 100}%`;

    const grid = document.getElementById("achievement-grid");

    grid.innerHTML = stickers.map(sticker => `

        <div class="achievement-sticker
            ${sticker.rarity}
            ${sticker.unlocked ? "unlocked" : "locked"}">

            <div class="sticker-rarity">
                ${sticker.rarity.replace("-", " ")}
            </div>

            <div class="sticker-sparkles">
                ✧ &nbsp; ♡ &nbsp; ✧
            </div>

            <div class="achievement-icon">
                ${sticker.icon}
            </div>

            <div class="achievement-name">
                ${sticker.name}
            </div>

            <div class="achievement-japanese">
                ${sticker.japanese}
            </div>

            <div class="achievement-description">
                ${sticker.description}
            </div>

            ${sticker.unlocked ? `

                <div class="collected-label">
                    ♡ COLLECTED ♡
                </div>

            ` : `

                <div class="achievement-progress">
                    <div style="width: ${sticker.progress}%"></div>
                </div>

                <div class="locked-label">
                    🔒 ${sticker.progress.toFixed(0)}%
                </div>

            `}

        </div>

    `).join("");

}
    return {
        collection,
        calculate,
        render
    };

})();
