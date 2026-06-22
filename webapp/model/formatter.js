sap.ui.define([
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/format/NumberFormat"
], function (DateFormat, NumberFormat) {
    "use strict";

    return {
        /**
         * Formate une date du format "YYYY-MM-DD" au format "DD.MM.YYYY".
         * @param {string} sDate La date en chaîne de caractères.
         * @returns {string} La date formatée.
         */
        formatDate: function (sDate) {
            if (!sDate) {
                return "";
            }
            // L'instance pour parser la date venant du service OData (format yyyy-MM-dd)
            var oDateInstance = DateFormat.getDateTimeInstance({
                pattern: "yyyy-MM-dd"
            });

            // L'instance pour formater la date pour l'affichage (format dd.MM.yyyy)
            var oDisplayFormat = DateFormat.getDateTimeInstance({
                pattern: "dd.MM.yyyy"
            });

            var oDate = oDateInstance.parse(sDate.substr(0, 10)); // On prend juste la partie date
            return oDisplayFormat.format(oDate);
        },

        /**
         * Formate un montant numérique.
         * Exemple : "23800.00" -> "23.800,00"
         * @param {string} sAmount Le montant en chaîne de caractères.
         * @returns {string} Le montant formaté.
         */
        formatAmount: function (sAmount) {
            if (sAmount === null || sAmount === undefined) {
                return "";
            }
            // On utilise le NumberFormat de SAPUI5 avec un style qui correspond à votre besoin
            // (point pour les milliers, virgule pour les décimales)
            var oCurrencyFormat = NumberFormat.getFloatInstance({
                maxFractionDigits: 2,
                minFractionDigits: 2,
                groupingEnabled: true,
                groupingSeparator: ".",
                decimalSeparator: ","
            });

            var fAmount = parseFloat(sAmount);
            if (isNaN(fAmount)) {
                return "";
            }

            return oCurrencyFormat.format(fAmount);
        }
    };
});