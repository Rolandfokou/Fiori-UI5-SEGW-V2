/**
 * eslint-disable @sap/ui5-jsdocs/no-jsdoc
 */

sap.ui.define([
    "sap/ui/core/UIComponent",
    "sap/ui/Device",
    "project4/model/models"
], function (UIComponent, Device, models) {
    "use strict";

    return UIComponent.extend("project4.Component", {
        metadata: {
            manifest: "json"
        },

        /**
         * Called automatically by UI5 during app initialization.
         * @public
         */
        init: function () {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // initialize router
            this.getRouter().initialize();

            // set device model
            this.setModel(models.createDeviceModel(), "device");

            // --- Initialize change tracking model ---
            const sStoredChanges = localStorage.getItem("changeHistory");
            const oInitialData = sStoredChanges ? JSON.parse(sStoredChanges) : { changedItems: [] };
            const oChangesModel = new sap.ui.model.json.JSONModel(oInitialData);
            this.setModel(oChangesModel, "changes");

            // --- Get OData model (use default model) ---
            const oODataModel = this.getModel(); // Default model from manifest (ZED_DOC_AN_SRV)

            if (!oODataModel) {
                console.error("❌ OData model ZED_DOC_AN_SRV not found. Check manifest.json configuration.");
                return;
            }

            // --- Read entity set MACCTX_LIST_Set ---
            oODataModel.read("/MACCTX_LIST_Set", {
                success: (oData) => {
                    console.log("✅ MACCTX_LIST_Set loaded successfully:", oData);

                    const aMacclist = oData.results || [];
                    const aChangedItems = oChangesModel.getProperty("/changedItems");

                    // Merge server data with locally stored changes
                    aMacclist.forEach(oMacItem => {
                        const bExists = aChangedItems.some(oChangeItem =>
                            oChangeItem.AnmerkungsID === oMacItem.AnmerkungsID
                        );
                        if (!bExists) {
                            aChangedItems.push({
                                AnmerkungsID: oMacItem.AnmerkungsID,
                                Status: "fehlende daten",
                                ChangeFeld: ""
                            });
                        }
                    });

                    // Group changed items by status
                    const aVorerfasst = aChangedItems.filter(item => item.Status === "vorerfasst");
                    const aFehlendeDaten = aChangedItems.filter(item => item.Status === "fehlende daten");

                    // Optionally sort or merge them
                    const aGroupedItems = aVorerfasst.concat(aFehlendeDaten);

                    // Update model
                    oChangesModel.setProperty("/changedItems", aGroupedItems);
                    console.log("🟢 Change model updated:", aGroupedItems);
                },
                error: (oError) => {
                    console.error("❌ Error reading MACCTX_LIST_Set:", oError);
                }
            });
        }
    });
});
