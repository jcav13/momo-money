/* =========================================
   MOMO MONEY
   Private Local Database
   ========================================= */

const Database = (() => {

    const DB_NAME = "MomoMoney";
    const DB_VERSION = 2;

    let db;


    /* OPEN DATABASE */

    function open() {

        return new Promise((resolve, reject) => {

            const request = indexedDB.open(
                DB_NAME,
                DB_VERSION
            );

            request.onupgradeneeded = event => {

                const database = event.target.result;

                if (!database.objectStoreNames.contains("workdays")) {

                    database.createObjectStore(
                        "workdays",
                        { keyPath: "date" }
                    );

                }

                if (!database.objectStoreNames.contains("settings")) {

                    database.createObjectStore(
                        "settings",
                        { keyPath: "key" }
                    );

                }

                if (!database.objectStoreNames.contains("taxTransfers")) {

                    database.createObjectStore(
                        "taxTransfers",
                        { keyPath: "id" }
                    );

                }

            };

            request.onsuccess = event => {

                db = event.target.result;

                db.onversionchange = () => {

                    db.close();

                };

                resolve(db);

            };

            request.onerror = () => {

                reject(request.error);

            };

            request.onblocked = () => {

                reject(new Error(
                    "Close other Momo Money tabs and refresh."
                ));

            };

        });

    }


    /* WRITE A RECORD */

    function write(storeName, record) {

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                storeName,
                "readwrite"
            );

            transaction.objectStore(storeName).put(record);

            transaction.oncomplete = () => resolve(record);

            transaction.onerror = () => reject(transaction.error);

            transaction.onabort = () => reject(transaction.error);

        });

    }


    /* READ ALL RECORDS */

    function readAll(storeName) {

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                storeName,
                "readonly"
            );

            const request = transaction
                .objectStore(storeName)
                .getAll();

            request.onsuccess = () => resolve(request.result);

            request.onerror = () => reject(request.error);

        });

    }


    /* READ INDIVIDUAL RECORD */

    function read(storeName, key) {

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                storeName,
                "readonly"
            );

            const request = transaction
                .objectStore(storeName)
                .get(key);

            request.onsuccess = () => resolve(request.result);

            request.onerror = () => reject(request.error);

        });

    }


    /* DELETE A RECORD */

    function remove(storeName, key) {

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                storeName,
                "readwrite"
            );

            transaction.objectStore(storeName).delete(key);

            transaction.oncomplete = () => resolve();

            transaction.onerror = () => reject(transaction.error);

            transaction.onabort = () => reject(transaction.error);

        });

    }


    /* =========================================
       WORKING DAYS
       ========================================= */

    function saveWorkday(entry) {

        return write("workdays", entry);

    }

    function getWorkdays() {

        return readAll("workdays");

    }

    function deleteWorkday(date) {

        return remove("workdays", date);

    }


    /* =========================================
       FINANCIAL SETTINGS
       ========================================= */

    function saveSetting(key, value) {

        return write("settings", {

            key,

            value,

            updatedAt: new Date().toISOString()

        });

    }

    async function getSetting(key) {

        const record = await read("settings", key);

        return record ? record.value : null;

    }

    function getAllSettings() {

        return readAll("settings");

    }

    function deleteSetting(key) {

        return remove("settings", key);

    }


    /* =========================================
       TAX SAVINGS TRANSFERS
       ========================================= */

    function saveTaxTransfer(transfer) {

        const record = {

            ...transfer,

            id: transfer.id || crypto.randomUUID(),

            updatedAt: new Date().toISOString()

        };

        return write("taxTransfers", record);

    }

    function getTaxTransfers() {

        return readAll("taxTransfers");

    }

    function getTaxTransfer(id) {

        return read("taxTransfers", id);

    }

    function deleteTaxTransfer(id) {

        return remove("taxTransfers", id);

    }

async function restoreBackup(data) {

    const db = await open();

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["workdays", "settings", "taxTransfers"],
            "readwrite"
        );

        transaction.oncomplete = () => resolve(true);

        transaction.onerror = () =>
            reject(transaction.error);

        transaction.onabort = () =>
            reject(
                transaction.error ||
                new Error("Restoration cancelled.")
            );

        try {

            const workdays =
                transaction.objectStore("workdays");

            const settings =
                transaction.objectStore("settings");

            const taxTransfers =
                transaction.objectStore("taxTransfers");

            workdays.clear();
            settings.clear();
            taxTransfers.clear();

            data.workdays.forEach(record =>
                workdays.put(record)
            );

            data.settings.forEach(record =>
                settings.put(record)
            );

            data.taxTransfers.forEach(record =>
                taxTransfers.put(record)
            );

        } catch (error) {

            transaction.abort();
            reject(error);

        }

    });

}
    /* =========================================
       PUBLIC DATABASE METHODS
       ========================================= */

    return {

        open,

        saveWorkday,

        getWorkdays,

        deleteWorkday,

        saveSetting,

        getSetting,

        getAllSettings,

        deleteSetting,

        saveTaxTransfer,

        getTaxTransfers,

        getTaxTransfer,

        deleteTaxTransfer,

        restoreBackup

    };

})();
