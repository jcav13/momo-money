/* =========================================
   MOMO MONEY
   Australian Tax Calculation Engine
   ========================================= */

const Tax = (() => {

    /*
       2026–27 resident income tax rates.

       Medicare threshold is provisional,
       using the previously discussed figure.
    */

    const brackets = [

        { threshold: 0, rate: 0 },

        { threshold: 18200, rate: 0.15 },

        { threshold: 45000, rate: 0.30 },

        { threshold: 135000, rate: 0.37 },

        { threshold: 190000, rate: 0.45 }

    ];


    function incomeTax(income) {

        income = Math.max(0, Number(income) || 0);

        let tax = 0;

        brackets.forEach((bracket, index) => {

            const nextThreshold =

                brackets[index + 1]?.threshold

                ?? Infinity;

            const taxableAmount = Math.max(

                0,

                Math.min(income, nextThreshold)

                - bracket.threshold

            );

            tax += taxableAmount * bracket.rate;

        });

        return tax;

    }


    function medicareLevy(income, threshold = 28011) {

        income = Math.max(0, Number(income) || 0);

        if (income <= threshold) {

            return 0;

        }

        return Math.min(

            income * 0.02,

            (income - threshold) * 0.10

        );

    }


    function lowIncomeTaxOffset(income) {

        income = Math.max(0, Number(income) || 0);

        if (income <= 37500) {

            return 700;

        }

        if (income <= 45000) {

            return 700 - (income - 37500) * 0.05;

        }

        if (income < 66667) {

            return Math.max(

                0,

                325 - (income - 45000) * 0.015

            );

        }

        return 0;

    }


    function calculate(income) {

        income = Math.max(0, Number(income) || 0);

        const grossIncomeTax = incomeTax(income);

const offset = 0;

 const netIncomeTax = grossIncomeTax;

        const medicare = medicareLevy(income);

        const totalTax = netIncomeTax + medicare;


        let currentBracket = brackets[0];

        let nextBracket = null;


        for (const bracket of brackets) {

            if (income >= bracket.threshold) {

                currentBracket = bracket;

            } else {

                nextBracket = bracket;

                break;

            }

        }


        const remaining = nextBracket

            ? nextBracket.threshold - income

            : 0;


        const progress = nextBracket

    ? (

        (income - currentBracket.threshold)

        /

        (nextBracket.threshold

            - currentBracket.threshold)

    )

    : 1;


        return {

            taxableIncome: income,

            grossIncomeTax,

            offset,

            netIncomeTax,

            medicare,

            totalTax,

            marginalRate: currentBracket.rate,

            effectiveRate: income > 0

                ? totalTax / income

                : 0,

            nextRate: nextBracket?.rate ?? null,

            remaining,

            progress

        };

    }


    function financialYear(date) {

        const d = new Date(date + "T12:00:00");

        const year = d.getFullYear();

        const startYear = d.getMonth() >= 6

            ? year

            : year - 1;

        return `${startYear}-${startYear + 1}`;

    }


    return {

        brackets,

        incomeTax,

        medicareLevy,

        lowIncomeTaxOffset,

        calculate,

        financialYear

    };

})();
