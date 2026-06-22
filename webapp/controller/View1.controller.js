sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/Link",
    "sap/m/MessageToast",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, Link, MessageToast, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("project4.controller.View1", {

        onInit: function () {
            const oSmartTable = this.byId("smartTable");

            // Wenn die SmartTable initialisiert wird, kann auf die interne Tabelle zugegriffen werden
            oSmartTable.attachInitialise(() => {
                const oTable = oSmartTable.getTable();

                // Prüfen, ob die Tabelle existiert
                if (!oTable) {
                    console.warn("⚠️ Interne Tabelle in der SmartTable nicht gefunden.");
                    return;
                }

                // 'dataReceived'-Event anhängen, um die Spalten nach dem Laden der Daten zu modifizieren
                oSmartTable.attachDataReceived(() => {
                    this._makeAnmerkungsIdClickable(oTable);
                });
            });
        },

        onFilterSelect: function (oEvent) {
            // Den Schlüssel des ausgewählten Tabs speichern
            this._sSelectedTabKey = oEvent.getParameter("key");

            // Das Neuladen der SmartTable auslösen, um den Filter in 'onBeforeRebindTable' anzuwenden
            const oSmartTable = this.byId("smartTable");
            if (oSmartTable) {
                oSmartTable.rebindTable();
            }
        },

        onBeforeRebindTable: function (oEvent) {
            const mBindingParams = oEvent.getParameter("bindingParams");
            const sKey = this._sSelectedTabKey;
            let oFilter;

            // Aktuelle Sprache ermitteln (z. B. "en", "de")
            const sLanguage = sap.ui.getCore().getConfiguration().getLanguage().slice(0, 2).toLowerCase();

            if (sKey === "Completed") {
                // Wenn Englisch -> "Parked". Wenn Deutsch -> "Vorerfasst" (Statusspalte prüfen)
                const sValue = (sLanguage === "en") ? "Parked" : "Vorerfasst";
                oFilter = new Filter("DocumentStatus", FilterOperator.EQ, sValue);
            } else if (sKey === "Open") {
                oFilter = new Filter("DocumentStatus", FilterOperator.EQ, "");
            } else if (sKey === "Error") {

                let sValue;

                if (sLanguage === "en") {
                    sValue = "Deleted";
                } else if (sLanguage === "de") {
                    sValue = "Gelöscht";
                }

                oFilter = new Filter("DocumentStatus", FilterOperator.EQ, sValue);
            }

            if (oFilter) {
                mBindingParams.filters.push(oFilter);
            }
        },

        /**
         * Macht die Spalte 'AnmerkungsID' klickbar.
         * @param {sap.ui.table.Table} oTable - Die interne Tabelle der SmartTable.
         */
        _makeAnmerkungsIdClickable: function (oTable) {
            const aColumns = oTable.getColumns();
            let oAnmerkungsCol = aColumns.find(col => col.getLabel().getText() === "AnmerkungsID");

            if (!oAnmerkungsCol) {
                console.warn("⚠️ Spalte 'AnmerkungsID' nicht gefunden. Überprüfen Sie die Bezeichnung im OData-Service.");
                return;
            }

            // Vorlage (Template) der Spalte durch einen Link ersetzen
            oAnmerkungsCol.setTemplate(new Link({
                text: "{AnmerkungsID}",
                press: this.onAnmerkungsPress.bind(this)
            }));

            console.log("✅ Spalte 'AnmerkungsID' ist nun klickbar!");
        },

        /**
         * Behandelt den Klick auf eine AnmerkungsID.
         */
        onAnmerkungsPress: function (oEvent) {
            const sAnmerkungsID = oEvent.getSource().getText();

            if (!sAnmerkungsID) {
                MessageToast.show("AnmerkungsID fehlt!");
                return;
            }

            console.log("🆔 Navigation zur Detailseite für:", sAnmerkungsID);

            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.navTo("RouteDetail", {
                anmerkungsId: sAnmerkungsID
            });
        }

    });
});