const Backup = (() => {

    const VERSION = 1;
    const ITERATIONS = 600000;

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();


    /* =====================================
       ENCODING
       ===================================== */

    function toBase64(bytes) {

        return btoa(
            Array.from(
                new Uint8Array(bytes),
                byte => String.fromCharCode(byte)
            ).join("")
        );

    }

    function fromBase64(value) {

        return Uint8Array.from(
            atob(value),
            character => character.charCodeAt(0)
        );

    }


    /* =====================================
       ENCRYPTION KEY
       ===================================== */

    async function deriveKey(password, salt) {

        const material = await crypto.subtle.importKey(
            "raw",
            encoder.encode(password),
            "PBKDF2",
            false,
            ["deriveKey"]
        );

        return crypto.subtle.deriveKey(
            {
                name: "PBKDF2",
                salt,
                iterations: ITERATIONS,
                hash: "SHA-256"
            },
            material,
            {
                name: "AES-GCM",
                length: 256
            },
            false,
            ["encrypt", "decrypt"]
        );

    }


    /* =====================================
       COLLECT FINANCIAL RECORDS
       ===================================== */

    async function collectData() {

        return {
            application: "MomoMoney",
            version: VERSION,
            createdAt: new Date().toISOString(),
            workdays: await Database.getWorkdays(),
            settings: await Database.getAllSettings(),
            taxTransfers: await Database.getTaxTransfers()
        };

    }


    /* =====================================
       CREATE ENCRYPTED BACKUP
       ===================================== */

    async function create(password) {

        if (
            typeof password !== "string" ||
            password.length < 12
        ) {

            throw new Error(
                "Please use a passphrase of at least 12 characters."
            );

        }

        const data = await collectData();

        const salt = crypto.getRandomValues(
            new Uint8Array(16)
        );

        const iv = crypto.getRandomValues(
            new Uint8Array(12)
        );

        const key = await deriveKey(password, salt);

        const encrypted = await crypto.subtle.encrypt(
            {
                name: "AES-GCM",
                iv
            },
            key,
            encoder.encode(JSON.stringify(data))
        );

        return {
            application: "MomoMoney",
            version: VERSION,
            encryption: "AES-256-GCM",
            salt: toBase64(salt),
            iv: toBase64(iv),
            data: toBase64(encrypted)
        };

    }


    /* =====================================
       DECRYPT BACKUP
       ===================================== */

    async function decrypt(backup, password) {

        if (
            !backup ||
            backup.application !== "MomoMoney" ||
            backup.version !== VERSION ||
            backup.encryption !== "AES-256-GCM"
        ) {

            throw new Error(
                "Unsupported backup file."
            );

        }

        const salt = fromBase64(backup.salt);
        const iv = fromBase64(backup.iv);

        const key = await deriveKey(password, salt);

        let decrypted;

        try {

            decrypted = await crypto.subtle.decrypt(
                {
                    name: "AES-GCM",
                    iv
                },
                key,
                fromBase64(backup.data)
            );

        } catch {

            throw new Error(
                "Incorrect passphrase or damaged backup file."
            );

        }

        const data = JSON.parse(
            decoder.decode(decrypted)
        );

        if (
            !data ||
            data.application !== "MomoMoney" ||
            data.version !== VERSION ||
            !Array.isArray(data.workdays) ||
            !Array.isArray(data.settings) ||
            !Array.isArray(data.taxTransfers)
        ) {

            throw new Error(
                "Invalid backup contents."
            );

        }

        return data;

    }


    /* =====================================
       DOWNLOAD BACKUP
       ===================================== */

    async function download(password) {

        const backup = await create(password);

        const blob = new Blob(
            [JSON.stringify(backup)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download =
            `MomoMoney-${new Date()
                .toISOString()
                .slice(0, 10)}.momo`;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 60000);

    }


    /* =====================================
       RESTORE BACKUP
       ===================================== */

    async function restore(file, password) {

        const contents = await file.text();

        const encrypted = JSON.parse(contents);

        const data = await decrypt(
            encrypted,
            password
        );

        const confirmed = confirm(

            "This backup contains:\n\n" +

            `${data.workdays.length} working days\n` +

            `${data.settings.length} settings records\n` +

            `${data.taxTransfers.length} tax transfers\n\n` +

            "Restoring will replace all existing financial data.\n\n" +

            "Do you want to continue?"

        );

        if (!confirmed) return false;

        await Database.restoreBackup(data);

        return true;

    }


    /* =====================================
       TREASURE BOX INTERFACE
       ===================================== */

    function bindInterface(container) {

        const createButton =
            container.querySelector("#create-backup");

        const restoreButton =
            container.querySelector("#restore-backup");

        const fileInput =
            container.querySelector("#backup-file");

        const status =
            container.querySelector("#backup-status");

        const lastBackup =
            container.querySelector("#last-backup");


        /* CHECK INTERFACE EXISTS */

        if (
            !createButton ||
            !restoreButton ||
            !fileInput ||
            !status ||
            !lastBackup
        ) {

            console.warn(
                "Treasure Box interface is incomplete."
            );

            return;

        }


        /* PREVENT DUPLICATE LISTENERS */

        if (createButton.dataset.bound === "true") {

            return;

        }

        createButton.dataset.bound = "true";


        /* DISPLAY LAST BACKUP DATE */

        try {

            const previousBackup =
                localStorage.getItem("momoLastBackup");

            if (previousBackup) {

                lastBackup.textContent =
                    "Last backup export: " +

                    new Date(previousBackup)
                        .toLocaleDateString("en-AU");

            }

        } catch (error) {

            console.warn(
                "Could not read last backup date.",
                error
            );

        }


        /* BUTTON STATE */

        function setBusy(busy) {

            createButton.disabled = busy;

            restoreButton.disabled = busy;

        }


        /* CREATE BACKUP */

        createButton.addEventListener(
            "click",
            async () => {

                const password = prompt(

                    "Choose a backup passphrase " +
                    "(at least 12 characters)."

                );

                if (password === null) return;

                if (password.length < 12) {

                    status.textContent =
                        "Please use at least 12 characters.";

                    return;

                }

                const repeated = prompt(
                    "Enter your passphrase again."
                );

                if (repeated === null) return;

                if (password !== repeated) {

                    status.textContent =
                        "Passphrases do not match.";

                    return;

                }

                setBusy(true);

                try {

                    status.textContent =
                        "Protecting your memories... ♡";

                    await download(password);

                    const now = new Date();

                    try {

                        localStorage.setItem(
                            "momoLastBackup",
                            now.toISOString()
                        );

                    } catch (error) {

                        console.warn(
                            "Could not save backup date.",
                            error
                        );

                    }

                    lastBackup.textContent =
                        "Last backup export: " +

                        now.toLocaleDateString("en-AU");

                    status.textContent =
                        "♡ Backup prepared! Keep the file somewhere safe.";

                } catch (error) {

                    status.textContent = error.message;

                    console.error(error);

                } finally {

                    setBusy(false);

                }

            }
        );


        /* SELECT BACKUP FILE */

        restoreButton.addEventListener(
            "click",
            () => {

                fileInput.click();

            }
        );


        /* RESTORE SELECTED BACKUP */

        fileInput.addEventListener(
            "change",
            async () => {

                const file = fileInput.files[0];

                if (!file) return;

                const password = prompt(
                    "Enter your backup passphrase."
                );

                if (password === null) {

                    fileInput.value = "";

                    return;

                }

                setBusy(true);

                try {

                    status.textContent =
                        "Opening your treasure box... ♡";

                    const restored = await restore(
                        file,
                        password
                    );

                    if (restored) {

                        alert(
                            "Your memories have been restored! ♡"
                        );

                        window.location.reload();

                    } else {

                        status.textContent =
                            "Restoration cancelled.";

                    }

                } catch (error) {

                    status.textContent = error.message;

                    console.error(error);

                } finally {

                    fileInput.value = "";

                    setBusy(false);

                }

            }
        );

    }


    /* =====================================
       PUBLIC FUNCTIONS
       ===================================== */

    return {
        collectData,
        create,
        decrypt,
        download,
        restore,
        bindInterface
    };

})();
