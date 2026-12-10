/* =========================================
   MOMO MONEY
   Main Application Controller
   ========================================= */

const durations = {
    direct: [45, 60, 90, 120],
    app: [45, 60, 90]
};

let counts = {
    direct: [0, 0, 0, 0],
    app: [0, 0, 0]
};

let records = [];
let taxTransfers = [];
let savingTaxTransfer = false;
let editingDate = null;
let editingSettings = null;
let saving = false;
let databaseReady = false;


/* =========================================
   GENERAL UTILITIES
   ========================================= */

function el(id) {
    return document.getElementById(id);
}

function money(value) {

    return new Intl.NumberFormat("en-AU", {
        style: "currency",
        currency: "AUD"
    }).format(Number(value) || 0);

}

function setText(id, value) {

    const element = el(id);

    if (element) {
        element.textContent = value;
    }

}

function today() {

    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");

}

function formatDate(value) {

    return new Date(value + "T12:00:00")
        .toLocaleDateString("en-AU", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

}

function percentage(value) {

    return `${Number((value * 100).toFixed(2))}%`;

}

function safeAmount(value) {

    const amount = Number(value);

    return Number.isFinite(amount) && amount >= 0
        ? amount
        : 0;

}

function clone(value) {

    return JSON.parse(JSON.stringify(value));

}


/* =========================================
   NAVIGATION
   ========================================= */

function showPage(pageName) {

    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle(
            "active",
            page.id === pageName
        );
    });

    document.querySelectorAll(".bottom-nav [data-page]")
        .forEach(button => {

            const isActive = button.dataset.page === pageName;

            button.classList.toggle("active", isActive);

            if (isActive) {
                button.setAttribute("aria-current", "page");
            } else {
                button.removeAttribute("aria-current");
            }

        });

    window.scrollTo(0, 0);

}

document.querySelectorAll("[data-page]").forEach(button => {

    button.addEventListener("click", () => {

        showPage(button.dataset.page);

    });

});


/* =========================================
   FINANCIAL SETTINGS
   ========================================= */

function getActiveSettings() {

    const date = el("work-date").value || today();

    if (
        editingDate &&
        editingSettings &&
        date === editingDate
    ) {

        return clone(editingSettings);

    }

    return Settings.getForDate(date);

}

function initialiseSettingsInterface() {

    const container = el("settings");

    if (!container) {

        throw new Error(
            "Settings page could not be found."
        );

    }

    Settings.render(container, () => {

        renderCounters();

        updatePreview();

        updateDashboard();

    });

}


/* =========================================
   APPOINTMENT COUNTERS
   ========================================= */

function renderCounters() {

    const date = el("work-date").value || today();

    const settings = getActiveSettings();

    const prices = Revenue.getPrices(date, settings);

    for (const channel of ["direct", "app"]) {

        const container = el(`${channel}-counters`);

        container.innerHTML = "";

        durations[channel].forEach((duration, index) => {

            const row = document.createElement("div");

            row.className = "counter-row";

            row.innerHTML = `

                <div class="counter-description">

                    <strong>${duration} min</strong>

                    <span>
                        ${money(
    prices[channel][index] ??
    Revenue.getPrices(date, Revenue.defaults)[channel][index]
)}
                    </span>

                </div>

                <div class="counter-controls">

                    <button
                        type="button"
                        class="counter-button"
                        data-channel="${channel}"
                        data-index="${index}"
                        data-change="-1"
                        aria-label="Remove ${channel} ${duration} minute appointment"
                    >
                        −
                    </button>

                    <span
                        class="counter-value"
                        id="count-${channel}-${index}"
                    >
                        ${counts[channel][index]}
                    </span>

                    <button
                        type="button"
                        class="counter-button"
                        data-channel="${channel}"
                        data-index="${index}"
                        data-change="1"
                        aria-label="Add ${channel} ${duration} minute appointment"
                    >
                        +
                    </button>

                </div>

            `;

            container.appendChild(row);

        });

    }

    updateCounterValues();

}

function updateCounterValues() {

    for (const channel of ["direct", "app"]) {

        durations[channel].forEach((_, index) => {

            setText(
                `count-${channel}-${index}`,
                counts[channel][index]
            );

        });

    }

    document.querySelectorAll(".counter-button")
        .forEach(button => {

            const channel = button.dataset.channel;

            const index = Number(button.dataset.index);

            const change = Number(button.dataset.change);

            button.disabled =
                change < 0
                    ? counts[channel][index] === 0
                    : counts[channel][index] >= 100;

        });

}

document.addEventListener("click", event => {

    const button = event.target.closest(
        ".counter-button"
    );

    if (!button) {
        return;
    }

    const channel = button.dataset.channel;

    const index = Number(button.dataset.index);

    const change = Number(button.dataset.change);

    counts[channel][index] = Math.max(
        0,
        Math.min(
            100,
            counts[channel][index] + change
        )
    );

    updateCounterValues();

    updatePreview();

});


/* =========================================
   WORKING DAY
   ========================================= */

function getEntry() {

    return {

        date: el("work-date").value,

        room: el("room").value,

        rental: el("rental").value,

        direct: [...counts.direct],

        app: [...counts.app],

        additionalIncome: safeAmount(
            el("additional-income").value
        ),

        additionalExpenses: safeAmount(
            el("additional-expenses").value
        ),

        notes: el("work-notes").value.trim()

    };

}

function updateDayType() {

    const date = el("work-date").value || today();

    const weekend = Revenue.isWeekend(date);

    setText(
        "day-type",
        weekend
            ? "♡ Weekend rates · 週末"
            : "♡ Weekday rates · 平日"
    );

}


/* =========================================
   LIVE FINANCIAL PREVIEW
   ========================================= */

function updatePreview() {

    if (!el("work-date").value) {
        return;
    }

    const entry = getEntry();

    const settings = getActiveSettings();

const dailyResult = Revenue.calculate(
    entry,
    settings
);

const previewRecords = records.filter(
    record => record.date !== entry.date
);

previewRecords.push({
    ...entry,
    calculated: dailyResult
});

const recalculated = recalculateTaxation(
    previewRecords
);

const result = recalculated.find(
    record => record.date === entry.date
).calculated;

    updateDayType();

    let roomDescription = money(result.roomRent);

    if (
        entry.room !== "none" &&
        entry.rental !== "none"
    ) {

        if (result.rentalDiscount > 0) {

            roomDescription +=
                ` · ♡ ${percentage(
                    result.rentalDiscount
                )} OFF`;

        } else {

            roomDescription += " · Standard rate";

        }

    }

    setText("room-cost", roomDescription);

    setText(
        "preview-appointments",
        result.totalAppointments
    );

    setText(
        "preview-hours",
        `${result.totalHours.toFixed(2)} hrs`
    );

    setText(
        "preview-gross",
        money(result.grossRevenue)
    );

    setText(
        "preview-fees",
        money(result.transactionFees)
    );

    setText(
        "preview-rent",
        money(result.roomRent)
    );

    setText(
        "preview-expenses",
        money(result.additionalExpenses)
    );

    setText(
        "preview-taxable",
        money(result.taxableIncome)
    );

    setText(
        "preview-tax",
        money(result.taxProvision)
    );

    setText(
        "preview-super",
        money(result.superProvision)
    );

setText(

    "preview-tax-transfer",

    money(result.taxProvision)

);

setText(

    "preview-super-transfer",

    money(result.superProvision)

);

    setText(
        "preview-disposable",
        money(result.disposableIncome)
    );

}


/* =========================================
   RESET WORK FORM
   ========================================= */

function resetForm() {

    editingDate = null;

    editingSettings = null;

    counts = {
        direct: [0, 0, 0, 0],
        app: [0, 0, 0]
    };

    el("work-date").disabled = false;

    el("work-date").value = today();

    el("room").value = "none";

    el("rental").value = "none";

    el("additional-income").value = "";

    el("additional-expenses").value = "";

    el("work-notes").value = "";

    setText(
        "save-workday",
        "♡ Save working day"
    );

    setText("work-status", "");

    renderCounters();

    updatePreview();

}


/* =========================================
   WORK FORM EVENTS
   ========================================= */

el("work-date").addEventListener("change", () => {

    renderCounters();

    updatePreview();

});

el("room").addEventListener("change", () => {

    if (el("room").value === "none") {

        el("rental").value = "none";

    } else if (el("rental").value === "none") {

        el("rental").value = "half";

    }

    updatePreview();

});

el("rental").addEventListener(
    "change",
    updatePreview
);

el("additional-income").addEventListener(
    "input",
    updatePreview
);

el("additional-expenses").addEventListener(
    "input",
    updatePreview
);

el("reset-workday").addEventListener("click", () => {

    if (confirm("Clear this working day?")) {

        resetForm();

    }

});


/* =========================================
   SAVE WORKING DAY
   ========================================= */

async function saveWorkday() {

    if (!databaseReady || saving) {
        return;
    }

    const entry = getEntry();

    if (!entry.date) {

        setText(
            "work-status",
            "Please select a working date."
        );

        return;

    }

    if (entry.date < "2026-07-28") {

        setText(
            "work-status",
            "Momo's business began on 28 July 2026."
        );

        return;

    }

    for (const id of [
        "additional-income",
        "additional-expenses"
    ]) {

        const input = el(id);

        if (
            input.validity.badInput ||
            !input.checkValidity() ||
            Number(input.value) < 0
        ) {

            setText(
                "work-status",
                "Please enter valid income and expense amounts."
            );

            return;

        }

    }

    if (
        (entry.room === "none") !==
        (entry.rental === "none")
    ) {

        setText(
            "work-status",
            "Please select both a room and rental duration."
        );

        return;

    }

    if (
        editingDate &&
        entry.date !== editingDate
    ) {

        setText(
            "work-status",
            "The date of an existing record cannot be changed."
        );

        return;

    }

    const settings = getActiveSettings();

 const dailyResult = Revenue.calculate(
    entry,
    settings
);

const previewRecords = records.filter(
    record => record.date !== entry.date
);

previewRecords.push({
    ...entry,
    calculated: dailyResult
});

const recalculated = recalculateTaxation(
    previewRecords
);

const result = recalculated.find(
    record => record.date === entry.date
).calculated;

    if (
        result.totalAppointments === 0 &&
        result.grossRevenue === 0 &&
        result.roomRent === 0 &&
        result.additionalExpenses === 0 &&
        !entry.notes
    ) {

        setText(
            "work-status",
            "Please enter some working-day information."
        );

        return;

    }

    const existing = records.find(
        record => record.date === entry.date
    );

    if (existing && !editingDate) {

        if (!confirm(
            "A working day already exists for this date. Replace it?"
        )) {

            return;

        }

    }

    saving = true;

    el("save-workday").disabled = true;

    try {

        await Database.saveWorkday({

            ...entry,

            calculated: result,

            settingsSnapshot: clone(settings),

            updatedAt: new Date().toISOString()

        });

await refreshRecords();

const savedRecord = records.find(
    record => record.date === entry.date
);

resetForm();

showPage("home");

showCelebration(
    savedRecord.calculated.disposableIncome
);

    } catch (error) {

        console.error(error);

        setText(
            "work-status",
            "Unable to save this working day. Please try again."
        );

    } finally {

        saving = false;

        el("save-workday").disabled = false;

    }

}

el("save-workday").addEventListener(
    "click",
    saveWorkday
);


/* =========================================
   PEACH CELEBRATION
   ========================================= */

function showCelebration(amount) {

    setText(
        "celebration-amount",
        money(amount)
    );

    el("celebration").hidden = false;

    el("close-celebration").focus();

}

el("close-celebration").addEventListener(
    "click",
    () => {

        el("celebration").hidden = true;

    }
);


/* =========================================
   WORKING DAY HISTORY
   ========================================= */

function renderHistory() {

    const container = el("history-list");

    container.innerHTML = "";

    if (!records.length) {

        container.innerHTML = `

            <div class="form-card">

                <div class="large-decoration">
                    ♡
                </div>

                <h2>No working days yet</h2>

                <p>
                    Your little business story
                    starts here.
                </p>

            </div>

        `;

        return;

    }

    const sorted = [...records].sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    sorted.forEach(record => {

        const result = record.calculated;

        const card = document.createElement("div");

        card.className = "history-entry";

        card.innerHTML = `

            <div class="history-heading">

                <div class="history-date">
                    ${formatDate(record.date)}
                </div>

                <div class="history-profit">
                    ${money(result.disposableIncome)}
                </div>

            </div>

            <div class="history-meta">

                ${result.totalAppointments} appointments

                ·

                ${result.totalHours.toFixed(2)} hrs

            </div>

            <div class="summary-row">

                <span>Gross earnings</span>

                <strong>
                    ${money(result.grossRevenue)}
                </strong>

            </div>

            <div class="summary-row">

                <span>Room rental</span>

                <strong>
                    ${money(result.roomRent)}
                </strong>

            </div>

            <div class="summary-row">

                <span>Taxable income</span>

                <strong>
                    ${money(result.taxableIncome)}
                </strong>

            </div>

            <div class="summary-row">

                <span>Set aside</span>

                <strong>
                    ${money(result.totalTransfer)}
                </strong>

            </div>

            <div class="summary-row emphasis">

                <span>Available income</span>

                <strong>
                    ${money(result.disposableIncome)}
                </strong>

            </div>

        `;

        if (record.notes) {

            const note = document.createElement("p");

            note.className = "history-note";

            note.textContent = record.notes;

            card.appendChild(note);

        }

        const actions = document.createElement("div");

        actions.className = "history-actions";

        const editButton = document.createElement("button");

        editButton.type = "button";

        editButton.className = "secondary-button";

        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {

            editWorkday(record);

        });

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";

        deleteButton.className = "secondary-button";

        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", async () => {

            if (!confirm(
                `Delete the working day for ${formatDate(record.date)}?`
            )) {

                return;

            }

            try {

                await Database.deleteWorkday(
                    record.date
                );

                if (editingDate === record.date) {

                    resetForm();

                }

                await refreshRecords();

            } catch (error) {

                console.error(error);

                alert("Unable to delete this record.");

            }

        });

        actions.append(
            editButton,
            deleteButton
        );

        card.appendChild(actions);

        container.appendChild(card);

    });

}


/* =========================================
   EDIT HISTORICAL WORKING DAY
   ========================================= */

function editWorkday(record) {

    if (!record.settingsSnapshot) {

        const proceed = confirm(

            "This older record has no saved pricing snapshot. " +

            "Editing it will recalculate its finances using " +

            "the settings applicable to its original working date. " +

            "Continue?"

        );

        if (!proceed) {
            return;
        }

    }

    editingDate = record.date;

    editingSettings = record.settingsSnapshot
        ? clone(record.settingsSnapshot)
        : Settings.getForDate(record.date);

    counts = {
    direct: [0, 1, 2, 3].map(
        i => Number(record.direct[i]) || 0
    ),

    app: [0, 1, 2].map(
        i => Number(record.app[i]) || 0
    )
};

    el("work-date").value = record.date;

    el("work-date").disabled = true;

    el("room").value = record.room;

    el("rental").value = record.rental;

    el("additional-income").value =
        record.additionalIncome || "";

    el("additional-expenses").value =
        record.additionalExpenses || "";

    el("work-notes").value =
        record.notes || "";

    renderCounters();

    updatePreview();

    setText(
        "save-workday",
        "♡ Update working day"
    );

    setText(
        "work-status",
        "Editing historical record · Original rates retained where available."
    );

    showPage("work");

}


/* =========================================
   FINANCIAL YEAR TOTALS
   ========================================= */
/* CUMULATIVE PROGRESSIVE TAXATION */

function recalculateTaxation(workdays) {
    const cumulativeProfit = {};

    const sorted = [...workdays].sort(
        (a, b) => a.date.localeCompare(b.date)
    );

    return sorted.map(record => {
        const year = Tax.financialYear(record.date);
        const result = { ...record.calculated };

        const previousProfit = cumulativeProfit[year] || 0;

        const newProfit = Revenue.round(
            previousProfit + result.taxableIncome
        );

        const previousTax = Revenue.round(
            Tax.calculate(previousProfit).totalTax
        );

        const newTax = Revenue.round(
            Tax.calculate(newProfit).totalTax
        );

        result.taxProvision = Revenue.round(
            newTax - previousTax
        );

        result.totalTransfer = Revenue.round(
            result.taxProvision + result.superProvision
        );

        result.disposableIncome = Revenue.round(
            result.taxableIncome - result.totalTransfer
        );

        cumulativeProfit[year] = newProfit;

        return {
            ...record,
            calculated: result
        };
    });
}
function getTotals() {

    const currentYear = Tax.financialYear(today());

    const relevant = records.filter(record =>

        Tax.financialYear(record.date) === currentYear

    );

    const totals = {

        grossRevenue: 0,

        taxableIncome: 0,

        taxProvision: 0,

        superProvision: 0,

        disposableIncome: 0,

        totalAppointments: 0,

        totalMinutes: 0,

        workingDays: relevant.length

    };

    relevant.forEach(record => {

        const result = record.calculated;

        for (const key of [
            "grossRevenue",
            "taxableIncome",
            "taxProvision",
            "superProvision",
            "disposableIncome",
            "totalAppointments",
            "totalMinutes"
        ]) {

            totals[key] += Number(result[key]) || 0;

        }

    });

    return totals;

}

function updateSpendingMoney(amount) {

    const milestone = 5000;

    const available = Math.max(0, amount);

    const start =
        Math.floor(available / milestone) * milestone;

    const goal = start + milestone;

    const progress =
        ((available - start) / milestone) * 100;

    setText("spending-amount", money(amount));

    setText("spending-start", money(start));

    setText("spending-goal", money(goal) + " ☆");

    el("spending-fill").style.width =
        `${progress}%`;

    el("spending-peach").style.left =
        `${progress}%`;

    setText(
        "spending-message",
        `♡ Only ${money(goal - available)} until your next milestone! ♡`
    );

}

/* =========================================
   HOME DASHBOARD
   ========================================= */

function updateDashboard() {

    const totals = getTotals();

    Achievements.render(records);

    updateSpendingMoney(totals.disposableIncome);

    const tax = Tax.calculate(
        totals.taxableIncome
    );

    setText(
        "financial-year-label",
        `Financial year ${Tax.financialYear(today())}`
    );

    setText(
        "total-earnings",
        money(totals.grossRevenue)
    );

    setText(
        "taxable-income",
        money(totals.taxableIncome)
    );

    setText(
        "tax-owing",
        money(tax.totalTax)
    );

    setText(
        "super-savings",
        money(totals.superProvision)
    );

    setText(
        "take-home",
        money(totals.disposableIncome)
    );

    setText(
        "working-days",
        totals.workingDays
    );

    setText(
        "total-appointments",
        totals.totalAppointments
    );

    setText(
        "total-hours",
        (totals.totalMinutes / 60).toFixed(1)
    );

    const progress = Math.max(
        0,
        Math.min(100, tax.progress * 100)
    );

    if (el("tax-progress")) {

        el("tax-progress").style.width =
            `${progress}%`;

    }

    if (el("peach-marker")) {

        el("peach-marker").style.left =
            `${progress}%`;

    }

    if (tax.nextRate !== null &&
        tax.nextRate !== undefined) {

        setText(

            "tax-progress-label",

            `${percentage(tax.marginalRate)} bracket · ` +

            `${money(tax.remaining)} until the next bracket`

        );

    } else {

        setText(
            "tax-progress-label",
            "Highest marginal tax bracket"
        );

    }
/* ACTUAL TAX SAVINGS */

function getTaxSavings() {

    const currentYear = Tax.financialYear(today());

    const relevant = taxTransfers.filter(transfer =>

        Tax.financialYear(transfer.date) === currentYear

    );

    return Revenue.round(

        relevant.reduce(

            (total, transfer) =>
                total + Number(transfer.amount),

            0

        )

    );

}
    updateSavings(totals, tax);

}


/* =========================================
   TAX & SUPER SAVINGS
   ========================================= */
/* ACTUAL TAX SAVINGS */

function getTaxSavings() {

    const currentYear = Tax.financialYear(today());

    const relevant = taxTransfers.filter(transfer =>

        Tax.financialYear(transfer.date) === currentYear

    );

    return Revenue.round(

        relevant.reduce(

            (total, transfer) =>
                total + Number(transfer.amount),

            0

        )

    );

}
function updateSavings(totals, tax) {

    setText(
        "savings-taxable",
        money(totals.taxableIncome)
    );

    setText(
        "savings-income-tax",
        money(tax.grossIncomeTax)
    );

    setText(
        "savings-medicare",
        money(tax.medicare)
    );

    setText(
        "savings-total-tax",
        money(tax.totalTax)
    );

    setText(
        "savings-marginal",
        percentage(tax.marginalRate)
    );

    setText(
        "savings-effective",
        percentage(tax.effectiveRate)
    );

const actualSavings = getTaxSavings();

const remaining = Revenue.round(
    Math.max(0, tax.totalTax - actualSavings)
);
const savingsProgress = tax.totalTax > 0

    ? Math.min(
        100,
        actualSavings / tax.totalTax * 100
    )

    : 100;

if (el("savings-progress")) {

    el("savings-progress").style.width =
        `${savingsProgress}%`;

}

if (el("savings-marker")) {

    el("savings-marker").style.left =
        `${savingsProgress}%`;

}
setText(

    "savings-progress-label",

    tax.totalTax === 0

        ? "♡ No tax due yet ♡"

        : savingsProgress >= 100

            ? "✧ Fully covered! おめでとう！ ✧"

            : `${savingsProgress.toFixed(1)}% covered`

);
setText(
    "savings-provision",
    money(actualSavings)
);

setText(
    "savings-surplus",
    money(remaining)
);

setText(
    "tax-savings-message",

    tax.totalTax === 0
        ? "♡ No tax to set aside yet ♡"

        : remaining === 0
            ? "✧ Fully covered! おめでとう！ ✧"

            : "♡ A little closer every day ♡"
);

    setText(
        "savings-super",
        money(totals.superProvision)
    );

}
/* =========================================
   TAX SAVINGS DIARY
   ========================================= */

function renderTaxTransferHistory() {

    const container = el("tax-transfer-history");

    container.innerHTML = "";

    if (taxTransfers.length === 0) {

        container.textContent =
            "♡ Your savings journey starts here ♡";

        return;

    }

    const sorted = [...taxTransfers].sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    sorted.forEach(transfer => {

        const card = document.createElement("div");

        card.className = "history-entry";

        card.innerHTML = `

            <div class="history-heading">

                <span class="history-date">
                    ${formatDate(transfer.date)}
                </span>

                <strong class="history-profit">
                    +${money(transfer.amount)}
                </strong>

            </div>

            <p class="history-note"></p>

            <div class="history-actions">

                <button class="secondary-button">
                    Delete
                </button>

            </div>

        `;

        card.querySelector(".history-note").textContent =
            transfer.notes || "♡ Tax savings";

        card.querySelector("button").addEventListener(
            "click",
            async () => {

                if (!confirm(
                    "Delete this tax savings record?"
                )) {
                    return;
                }

                try {

                    await Database.deleteTaxTransfer(
                        transfer.id
                    );

                    await refreshRecords();

                } catch (error) {

                    console.error(error);

                    alert("Unable to delete this transfer.");

                }

            }
        );

        container.appendChild(card);

    });

}
/* =========================================
   RECORD TAX SAVINGS TRANSFER
   ========================================= */

async function saveTaxTransfer() {

    if (!databaseReady || savingTaxTransfer) {
        return;
    }

    const date = el("tax-transfer-date").value;

    const amountInput = el("tax-transfer-amount");

    const amount = Number(amountInput.value);

    const notes = el("tax-transfer-notes").value.trim();

    if (!date || date < "2026-07-28" || date > today()) {

        setText(
            "tax-transfer-status",
            "Please select a valid transfer date."
        );

        return;

    }

    if (
        !amountInput.checkValidity() ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {

        setText(
            "tax-transfer-status",
            "Please enter a valid transfer amount."
        );

        return;

    }

    savingTaxTransfer = true;

    el("save-tax-transfer").disabled = true;

    try {

        await Database.saveTaxTransfer({

            date,

            amount: Revenue.round(amount),

            notes

        });

        await refreshRecords();

        el("tax-transfer-amount").value = "";

        el("tax-transfer-notes").value = "";

        el("tax-transfer-date").value = today();

        setText(
            "tax-transfer-status",
            "♡ Savings recorded! おつかれさま〜！ ♡"
        );

    } catch (error) {

        console.error(error);

        setText(
            "tax-transfer-status",
            "Unable to record savings. Please try again."
        );

    } finally {

        savingTaxTransfer = false;

        el("save-tax-transfer").disabled = false;

    }

}

el("save-tax-transfer").addEventListener(
    "click",
    saveTaxTransfer
);
/* =========================================
   REFRESH DATABASE RECORDS
   ========================================= */

async function refreshRecords() {

    const savedRecords = await Database.getWorkdays();

    records = recalculateTaxation(savedRecords);

    taxTransfers = await Database.getTaxTransfers();

    renderHistory();

    renderTaxTransferHistory();

    updateDashboard();

}


/* =========================================
   APPLICATION INITIALISATION
   ========================================= */

async function initialise() {

    el("save-workday").disabled = true;

    try {

        await Database.open();
        el("tax-transfer-date").value = today();

el("tax-transfer-date").min = "2026-07-28";

el("tax-transfer-date").max = today();

        await Settings.initialise();

        initialiseSettingsInterface();

        resetForm();

        await refreshRecords();

        databaseReady = true;

        el("save-workday").disabled = false;

        showPage("home");

        console.log(
            "♡ Momo Money initialised successfully."
        );

    } catch (error) {

        console.error(
            "Momo Money initialisation error:",
            error
        );

        alert(

            "Momo Money could not initialise correctly. " +

            "Please check the browser console."

        );

    }

}

initialise();

if ("serviceWorker" in navigator) {

    window.addEventListener("load", async () => {

        try {

            const registration =
                await navigator.serviceWorker.register(
                    "./service-worker.js"
                );

            console.log(
                "Momo Money offline service registered:",
                registration.scope
            );

        } catch (error) {

            console.error(
                "Service worker registration failed:",
                error
            );

        }

    });

}
