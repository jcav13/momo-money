/* =========================================
   MOMO MONEY
   Revenue Calculation Engine
   ========================================= */

const Revenue = (() => {

    const defaults = {

        prices: {

            weekday: {
                direct: [100, 135, 200, 264],
                app: [70, 108.50, 154]
            },

            weekend: {
                direct: [110, 145, 210, 274],
                app: [77, 118.50, 164]
            }

        },

        rooms: {

            1: { full: 286, half: 157.30 },
            2: { full: 286, half: 157.30 },
            3: { full: 314.60, half: 173.03 },
            4: { full: 286, half: 157.30 },
            5: { full: 286, half: 157.30 },
            6: { full: 314.60, half: 173.03 }

        },

        rentalDiscounts: [

            {
                start: "2026-07-28",
                end: "2026-08-28",
                rate: 0.50
            },

            {
                start: "2026-08-28",
                end: "2026-10-27",
                rate: 0.25
            }

        ],

        transactionFee: 0.02,
        superProvision: 0.115

    };


    /* ROUND CURRENCY */

    function round(value) {

        return Math.round(
            (value + Number.EPSILON) * 100
        ) / 100;

    }


    /* WEEKDAY OR WEEKEND */

    function isWeekend(date) {

        const day = new Date(
            date + "T12:00:00"
        ).getDay();

        return day === 0 || day === 6;

    }


    /* APPOINTMENT PRICES */

    function getPrices(date, settings = defaults) {

        return isWeekend(date)
            ? settings.prices.weekend
            : settings.prices.weekday;

    }


    /* HISTORICAL ROOM RENTAL DISCOUNT */

    function getRentalDiscount(
        date,
        settings = defaults
    ) {

        const periods = settings.rentalDiscounts
            || defaults.rentalDiscounts;

        const applicablePeriod = periods.find(
            period =>

                date >= period.start &&

                date <= period.end
        );

        return applicablePeriod
            ? applicablePeriod.rate
            : 0;

    }


    /* ROOM RENTAL CALCULATION */

    function calculateRoomRent(
        entry,
        settings = defaults
    ) {

        if (

            entry.room === "none" ||

            entry.rental === "none"

        ) {

            return 0;

        }

        const originalPrice =
            settings.rooms[entry.room][entry.rental];

        const discount = getRentalDiscount(
            entry.date,
            settings
        );

        return round(
            originalPrice * (1 - discount)
        );

    }


    /* DAILY FINANCIAL CALCULATIONS */

    function calculate(entry, settings = defaults) {

        const prices = getPrices(
            entry.date,
            settings
        );

        let appointmentRevenue = 0;

        let totalMinutes = 0;

        let totalAppointments = 0;


      const durations = {
    direct: [45, 60, 90, 120],
    app: [45, 60, 90]
};

["direct", "app"].forEach(channel => {

    durations[channel].forEach((duration, index) => {

        const quantity = Number(
            entry[channel]?.[index]
        ) || 0;

        const price = prices[channel][index]
            ?? defaults.prices[
                isWeekend(entry.date) ? "weekend" : "weekday"
            ][channel][index];

        appointmentRevenue += quantity * price;

        totalMinutes += quantity * duration;

        totalAppointments += quantity;

    });

});


        /* ADDITIONAL INCOME AND EXPENSES */

        const additionalIncome =
            Number(entry.additionalIncome) || 0;

        const additionalExpenses =
            Number(entry.additionalExpenses) || 0;


        /* GROSS REVENUE */

        const grossRevenue = round(

            appointmentRevenue + additionalIncome

        );


        /* TRANSACTION FEES */

        const transactionFees = round(

            grossRevenue * settings.transactionFee

        );


        /* NET REVENUE */

        const netRevenue = round(

            grossRevenue - transactionFees

        );


        /* ROOM RENTAL */

        const rentalDiscount = getRentalDiscount(

            entry.date,

            settings

        );

        const roomRent = calculateRoomRent(

            entry,

            settings

        );


        /* TAXABLE INCOME */

        const taxableIncome = round(

            netRevenue

            - roomRent

            - additionalExpenses

        );


  
  /* TAX LIABILITY
   Calculated cumulatively by app.js */

const taxProvision = 0;


        /* SUPERANNUATION PROVISION */

        const superProvision = round(

            netRevenue * settings.superProvision

        );


        /* TOTAL AMOUNT TO SET ASIDE */

        const totalTransfer = round(

            taxProvision + superProvision

        );


        /* DISPOSABLE INCOME */

        const disposableIncome = round(

            taxableIncome - totalTransfer

        );


        /* RETURN FINANCIAL RESULTS */

        return {

            appointmentRevenue:
                round(appointmentRevenue),

            additionalIncome,

            grossRevenue,

            transactionFees,

            netRevenue,

            roomRent,

            rentalDiscount,

            additionalExpenses,

            taxableIncome,

            taxProvision,

            superProvision,

            totalTransfer,

            disposableIncome,

            totalAppointments,

            totalMinutes,

            totalHours: totalMinutes / 60,

            weekend: isWeekend(entry.date)

        };

    }


    /* PUBLIC FUNCTIONS */

    return {

        defaults,

        round,

        isWeekend,

        getPrices,

        getRentalDiscount,

        calculateRoomRent,

        calculate

    };

})();
