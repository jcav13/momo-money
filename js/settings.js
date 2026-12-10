/* =========================================
   MOMO MONEY
   Financial Settings & Interface
   ========================================= */

const Settings = (() => {

    const STORAGE_KEY = "financialSettings";
    const START_DATE = "2026-07-28";

    let versions = [];
    let rentalDiscounts = [];

    const clone = value =>
        JSON.parse(JSON.stringify(value));

    const money = value =>
        new Intl.NumberFormat("en-AU", {
            style: "currency",
            currency: "AUD"
        }).format(value);

    function today() {

        const date = new Date();

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

    }

    function validDate(value) {

        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        const date = new Date(value + "T00:00:00Z");

        return Number.isFinite(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;

    }

    function validAmount(value) {

        return typeof value === "number" &&
            Number.isFinite(value) &&
            value >= 0;

    }


    /* =====================================
       DEFAULT FINANCIAL SETTINGS
       ===================================== */

    function defaultVersion() {

        return {

            effectiveFrom: START_DATE,

            prices: clone(Revenue.defaults.prices),

            rooms: clone(Revenue.defaults.rooms),

            transactionFee: Revenue.defaults.transactionFee,

            superProvision: Revenue.defaults.superProvision

        };

    }


    /* =====================================
       DATABASE
       ===================================== */

    async function initialise() {

        const saved = await Database.getSetting(STORAGE_KEY);

        if (saved) {

            versions = clone(saved.versions);

            rentalDiscounts = clone(saved.rentalDiscounts);
let migrated = false;

versions.forEach(version => {

    if (version.prices.weekday.direct.length === 3) {

        version.prices.weekday.direct.push(264);

        migrated = true;

    }

    if (version.prices.weekend.direct.length === 3) {

        version.prices.weekend.direct.push(274);

        migrated = true;

    }

});

if (migrated) {

    await persist();

}
        } else {

            versions = [defaultVersion()];

            rentalDiscounts = clone(
                Revenue.defaults.rentalDiscounts
            );

            await persist();

        }

        sortVersions();

    }

    function sortVersions() {

        versions.sort((a, b) =>
            a.effectiveFrom.localeCompare(b.effectiveFrom)
        );

    }

    async function persist() {

        await Database.saveSetting(STORAGE_KEY, {

            versions: clone(versions),

            rentalDiscounts: clone(rentalDiscounts)

        });

    }


    /* =====================================
       DATE-DEPENDENT SETTINGS
       ===================================== */

    function getForDate(date) {

        if (!validDate(date)) {
            throw new Error("Invalid working date.");
        }

        const applicable = versions.filter(version =>
            version.effectiveFrom <= date
        );

        const selected = applicable.length
            ? applicable[applicable.length - 1]
            : versions[0] || defaultVersion();

        return {

            ...clone(selected),

            rentalDiscounts: clone(
                versions.length
                    ? rentalDiscounts
                    : Revenue.defaults.rentalDiscounts
            )

        };

    }

    function getVersions() {
        return clone(versions);
    }

    function getDiscounts() {
        return clone(rentalDiscounts);
    }


    /* =====================================
       VALIDATION
       ===================================== */

    function validateVersion(version) {

        if (
            !validDate(version.effectiveFrom) ||
            version.effectiveFrom < START_DATE
        ) {

            throw new Error(
                "Select an effective date from 28 July 2026 onwards."
            );

        }

        for (const day of ["weekday", "weekend"]) {

            for (const channel of ["direct", "app"]) {

                const prices = version.prices[day][channel];

                if (
                    !Array.isArray(prices) ||
                    prices.length !== (channel === "direct" ? 4 : 3) ||
                    !prices.every(validAmount)
                ) {

                    throw new Error(
                        "All appointment prices must be valid amounts."
                    );

                }

            }

        }

        for (let room = 1; room <= 6; room++) {

            if (
                !validAmount(version.rooms[room].half) ||
                !validAmount(version.rooms[room].full)
            ) {

                throw new Error("Invalid room rental price.");

            }

        }

        for (const key of [
            "transactionFee",
            "superProvision"
        ]) {

            if (
                !validAmount(version[key]) ||
                version[key] > 1
            ) {

                throw new Error(
                    "Percentages must be between 0 and 100."
                );

            }

        }


    }

    async function saveVersion(version) {

        validateVersion(version);

        const previous = clone(versions);

        versions = versions.filter(item =>
            item.effectiveFrom !== version.effectiveFrom
        );

        versions.push(clone(version));

        sortVersions();

        try {

            await persist();

        } catch (error) {

            versions = previous;

            throw error;

        }

    }


    /* =====================================
       RENTAL DISCOUNTS
       ===================================== */

    function validateDiscounts(periods) {

        const sorted = clone(periods).sort((a, b) =>
            a.start.localeCompare(b.start)
        );

        for (let i = 0; i < sorted.length; i++) {

            const period = sorted[i];

            if (
                !validDate(period.start) ||
                !validDate(period.end)
            ) {

                throw new Error("Invalid discount dates.");

            }

            if (period.start > period.end) {

                throw new Error(
                    "A discount cannot end before it starts."
                );

            }

            if (
                !validAmount(period.rate) ||
                period.rate > 1
            ) {

                throw new Error(
                    "Discount must be between 0 and 100%."
                );

            }

            if (
                i > 0 &&
                period.start <= sorted[i - 1].end
            ) {

                throw new Error(
                    "Discount periods cannot overlap."
                );

            }

        }

        return sorted;

    }

    async function saveDiscounts(periods) {

        const previous = clone(rentalDiscounts);

        rentalDiscounts = validateDiscounts(periods);

        try {

            await persist();

        } catch (error) {

            rentalDiscounts = previous;

            throw error;

        }

    }


    /* =====================================
       SETTINGS INTERFACE
       ===================================== */

    function render(container, onChange = () => {}) {

        const current = getForDate(today());

        container.innerHTML = `

            <div class="settings-introduction">

                <span class="settings-ribbon">
                    ♡ PERSONAL PREFERENCES ♡
                </span>

                <h2>Make it yours.</h2>

                <p>
                    Your little business, your own rules.
                </p>

            </div>

            <form id="financial-settings-form">

                <div class="form-card settings-pearl">

                    <div class="settings-section-title">
                        ୨୧ Effective date
                    </div>

                    <p class="settings-description">
                        New prices and financial preferences
                        apply from this date onwards.
                    </p>

                    <input
                        type="date"
                        id="settings-effective-date"
                        min="${START_DATE}"
                        value="${today()}"
                        required
                    >

                </div>

                <div class="form-card settings-rose">

                    <div class="settings-section-title">
                        ♡ Appointment prices
                    </div>

                    <div id="settings-appointment-prices"></div>

                </div>

                <div class="form-card settings-champagne">

                    <div class="settings-section-title">
                        ୨୧ Room rental
                    </div>

                    <p class="settings-description">
                        Enter the standard, undiscounted
                        rental price.
                    </p>

                    <div id="settings-room-prices"></div>

                </div>

                <div class="form-card settings-blue">

                    <div class="settings-section-title">
                        ☆ Financial preferences
                    </div>

                    <label for="settings-fee">
                        Transaction fee (%)
                    </label>

                    <input
                        id="settings-fee"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        required
                    >


                    <label for="settings-super">
                        Superannuation provision (%)
                    </label>

                    <input
                        id="settings-super"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        required
                    >

                </div>

                <button
                    type="submit"
                    class="big-button"
                >
                    ♡ Save financial preferences
                </button>

                <p
                    id="settings-save-status"
                    class="status-message"
                    aria-live="polite"
                ></p>

            </form>

            <div class="form-card settings-lavender">

                <div class="settings-section-title">
                    ✧ Rental discount calendar
                </div>

                <p class="settings-description">
                    Discounts are automatically applied
                    according to the working date.
                </p>

                <div id="settings-discount-list"></div>

                <form id="settings-discount-form">

                    <label for="discount-start">
                        Start date
                    </label>

                    <input
                        id="discount-start"
                        type="date"
                        required
                    >

                    <label for="discount-end">
                        End date
                    </label>

                    <input
                        id="discount-end"
                        type="date"
                        required
                    >

                    <label for="discount-rate">
                        Discount (%)
                    </label>

                    <input
                        id="discount-rate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        required
                    >

                    <button
                        type="submit"
                        class="secondary-button"
                    >
                        + Add discount period
                    </button>

                </form>

                <p
                    id="discount-status"
                    class="status-message"
                    aria-live="polite"
                ></p>

            </div>

            <div class="form-card settings-peach">

                <div class="settings-section-title">
                    🍑 Pricing history
                </div>

                <div id="settings-version-list"></div>

            </div>


            <div class="footer-message">
                大切なものを、大切に。 ♡
            </div>
            <div class="treasure-box">

    <div class="treasure-decoration">✧ ♡ ✧</div>

    <div class="treasure-icon">💎</div>

    <h2>My Treasure Box</h2>

    <p class="treasure-japanese">ももの宝箱</p>

    <p class="treasure-description">
        Keep your precious memories and
        financial records safe.
    </p>

    <button id="create-backup" class="treasure-button">
        🎀 Save My Memories
        <small>Create encrypted backup</small>
    </button>

    <button id="restore-backup" class="treasure-button">
        💌 Open Treasure Box
        <small>Restore encrypted backup</small>
    </button>

    <input
        type="file"
        id="backup-file"
        accept=".momo,.json"
        hidden
    >

    <p id="last-backup">No backup recorded yet</p>

    <p id="backup-status" role="status"></p>

    <div class="treasure-footer">
        大切な思い出を、いつまでも ♡
    </div>

</div>
        `;

        const $ = id => container.querySelector(`#${id}`);

        const durations = [45, 60, 90, 120];


        /* APPOINTMENT PRICE INPUTS */

        function renderPrices(settings) {

            let html = "";

            for (const day of ["weekday", "weekend"]) {

                html += `
                    <div class="settings-subheading">
                        ${day === "weekday"
                            ? "Weekdays · 平日"
                            : "Weekends · 週末"}
                    </div>

                    <div class="settings-price-grid">

                        <span></span>
                        <span>Direct</span>
                        <span>App</span>
                `;

                durations.forEach((duration, index) => {

    html += `

        <span>${duration} min</span>

        <input
            id="price-${day}-direct-${index}"
            aria-label="${day} direct ${duration} minutes"
            type="number"
            min="0"
            step="0.01"
            value="${settings.prices[day].direct[index]}"
            required
        >

        ${duration === 120
            ? `<span style="opacity: 0.5; text-align: center;">—</span>`
            : `
                <input
                    id="price-${day}-app-${index}"
                    aria-label="${day} app ${duration} minutes"
                    type="number"
                    min="0"
                    step="0.01"
                    value="${settings.prices[day].app[index]}"
                    required
                >
            `
        }

    `;

});

                html += "</div>";

            }

            $("settings-appointment-prices").innerHTML = html;

        }


        /* ROOM PRICE INPUTS */

        function renderRooms(settings) {

            let html = `

                <div class="settings-price-grid">

                    <span></span>
                    <span>Half day</span>
                    <span>Full day</span>

            `;

            for (let room = 1; room <= 6; room++) {

                html += `

                    <span>Room ${room}</span>

                    <input
                        id="room-${room}-half"
                        aria-label="Room ${room} half-day price"
                        type="number"
                        min="0"
                        step="0.01"
                        value="${settings.rooms[room].half}"
                        required
                    >

                    <input
                        id="room-${room}-full"
                        aria-label="Room ${room} full-day price"
                        type="number"
                        min="0"
                        step="0.01"
                        value="${settings.rooms[room].full}"
                        required
                    >

                `;

            }

            html += "</div>";

            $("settings-room-prices").innerHTML = html;

        }


        /* LOAD SETTINGS INTO FORM */

        function loadForm(settings) {

            renderPrices(settings);

            renderRooms(settings);

            $("settings-fee").value =
                settings.transactionFee * 100;

            $("settings-super").value =
                settings.superProvision * 100;

        }


        /* DISCOUNT HISTORY */

        function renderDiscounts() {

            const list = $("settings-discount-list");

            list.innerHTML = "";

            if (!rentalDiscounts.length) {

                list.textContent =
                    "No rental discounts recorded.";

                return;

            }

            rentalDiscounts.forEach((period, index) => {

                const card = document.createElement("div");

                card.className = "settings-discount-entry";

                const rate = document.createElement("strong");

                rate.textContent =
                    `${Number((period.rate * 100).toFixed(2))}% OFF`;

                const dates = document.createElement("p");

                dates.textContent =
                    `${period.start} — ${period.end}`;

                const remove = document.createElement("button");

                remove.type = "button";

                remove.className = "settings-delete-button";

                remove.textContent = "Remove";

                remove.addEventListener("click", async () => {

                    if (!confirm(
                        "Remove this discount period? Saved workdays will not be changed."
                    )) {
                        return;
                    }

                    try {

                        await saveDiscounts(
                            rentalDiscounts.filter(
                                (_, i) => i !== index
                            )
                        );

                        renderDiscounts();

                        onChange();

                        $("discount-status").textContent =
                            "Discount removed.";

                    } catch (error) {

                        $("discount-status").textContent =
                            error.message;

                    }

                });

                card.append(rate, dates, remove);

                list.appendChild(card);

            });

        }


        /* PRICING HISTORY */

        function renderVersions() {

            const list = $("settings-version-list");

            list.innerHTML = "";

            [...versions].reverse().forEach(version => {

                const card = document.createElement("div");

                card.className = "settings-version-entry";

                const heading = document.createElement("strong");

                heading.textContent =
                    `From ${version.effectiveFrom}`;

                const description = document.createElement("p");

                description.textContent =
                    `60 min direct: ${money(
                        version.prices.weekday.direct[1]
                    )} weekday · ${money(
                        version.prices.weekend.direct[1]
                    )} weekend`;

                const button = document.createElement("button");

                button.type = "button";

                button.className = "secondary-button";

                button.textContent = "View rates";

                button.addEventListener("click", () => {

                    $("settings-effective-date").value =
                        version.effectiveFrom;

                    loadForm(version);

                    $("financial-settings-form").scrollIntoView({
                        behavior: "smooth"
                    });

                });

                card.append(heading, description, button);

                list.appendChild(card);

            });
        }


        /* SAVE FINANCIAL SETTINGS */

        $("financial-settings-form").addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                const status = $("settings-save-status");

                const effectiveFrom =
                    $("settings-effective-date").value;

                const version = {

                    effectiveFrom,

                    prices: {
                        weekday: { direct: [], app: [] },
                        weekend: { direct: [], app: [] }
                    },

                    rooms: {},

                    transactionFee:
                        Number($("settings-fee").value) / 100,


                    superProvision:
                        Number($("settings-super").value) / 100

                };

                for (const day of ["weekday", "weekend"]) {

                    for (const channel of ["direct", "app"]) {

                        durations.slice(0, channel === "direct" ? 4 : 3).forEach((_, index) => {

                            version.prices[day][channel].push(

                                Number(
                                    $(`price-${day}-${channel}-${index}`).value
                                )

                            );

                        });

                    }

                }

                for (let room = 1; room <= 6; room++) {

                    version.rooms[room] = {

                        half: Number(
                            $(`room-${room}-half`).value
                        ),

                        full: Number(
                            $(`room-${room}-full`).value
                        )

                    };

                }

                if (
                    versions.some(
                        item => item.effectiveFrom === effectiveFrom
                    ) &&
                    !confirm(
                        "Replace the financial settings for this effective date?"
                    )
                ) {
                    return;
                }

                const button = event.target.querySelector(
                    'button[type="submit"]'
                );

                button.disabled = true;

                try {

                    await saveVersion(version);

                    renderVersions();

                    onChange();

                    status.textContent =
                        "Saved successfully! おつかれさま〜！ ♡";

                } catch (error) {

                    status.textContent = error.message;

                } finally {

                    button.disabled = false;

                }

            }
        );


        /* EFFECTIVE DATE CHANGE */

        $("settings-effective-date").addEventListener(
            "change",
            event => {

                if (validDate(event.target.value)) {

                    loadForm(
                        getForDate(event.target.value)
                    );

                }

            }
        );


        /* ADD DISCOUNT PERIOD */

        $("settings-discount-form").addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                const status = $("discount-status");

                const period = {

                    start: $("discount-start").value,

                    end: $("discount-end").value,

                    rate: Number(
                        $("discount-rate").value
                    ) / 100

                };

                const button = event.target.querySelector(
                    'button[type="submit"]'
                );

                button.disabled = true;

                try {

                    await saveDiscounts([
                        ...rentalDiscounts,
                        period
                    ]);

                    event.target.reset();

                    renderDiscounts();

                    onChange();

                    status.textContent =
                        "Discount added successfully. ♡";

                } catch (error) {

                    status.textContent = error.message;

                } finally {

                    button.disabled = false;

                }

            }
        );

        loadForm(current);

        renderDiscounts();

        renderVersions();
        Backup.bindInterface(container);
    }


    /* EXPORT SETTINGS */

    function exportSettings() {

        return {

            versions: clone(versions),

            rentalDiscounts: clone(rentalDiscounts)

        };

    }


    return {

        initialise,

        getForDate,

        getVersions,

        getDiscounts,

        saveVersion,

        saveDiscounts,

        exportSettings,

        render

    };

})();
