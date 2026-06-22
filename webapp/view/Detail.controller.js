sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/Dialog",
    "sap/m/List",
    "sap/m/StandardListItem",
    "sap/m/Button",
    "sap/m/Text"
], function (Controller, History, JSONModel, MessageToast, Filter, FilterOperator, Dialog, List, StandardListItem, Button, Text) {
    "use strict";

    return Controller.extend("project4.controller.Detail", {

        onInit: function () {
            const oView = this.getView();
            const oComponent = this.getOwnerComponent();

            // --- Modèle Currency
            const oCurrencyModel = new JSONModel({
                items: [
                    { key: "EUR", text: "EUR" },
                    { key: "USD", text: "USD" },
                    { key: "CHF", text: "CHF" },
                    { key: "GBP", text: "GBP" }
                ]
            });
            oView.setModel(oCurrencyModel, "currencies");

            // --- Modèle view (local)
            oView.setModel(new JSONModel({
                AnmerkungsID: "",
                pdfSource: ""
            }), "view");

            // --- Récupération du modèle OData
            const oMainModel = oComponent.getModel("ZID_DOC_AN_SRV");
            oMainModel.setDefaultBindingMode(sap.ui.model.BindingMode.TwoWay);

            // --- Route pattern
            const oRouter = oComponent.getRouter();
            oRouter.getRoute("RouteDetail").attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: function (oEvent) {
            const oArguments = oEvent.getParameter("arguments");
            const sAnmerkungsID = oArguments.anmerkungsId;
            const oView = this.getView();
            const oMainModel = this.getOwnerComponent().getModel("ZID_DOC_AN_SRV");

            // Mise à jour modèle view
            const oViewModel = oView.getModel("view");
            oViewModel.setProperty("/AnmerkungsID", sAnmerkungsID);
            oViewModel.setProperty("/pdfSource", "");

            oMainModel.metadataLoaded().then(() => {
                const sPath = oMainModel.createKey("/ZED_PUSH_ENTRYSet", { EntryId: sAnmerkungsID });

                oView.bindElement({
                    path: sPath,
                    model: "ZID_DOC_AN_SRV",
                    events: {
                        dataReceived: (oData) => {
                            const oReceivedData = oData.getParameter("data");
                            if (oReceivedData && oReceivedData.Dokumentid) {
                                this._loadPdfDocument(oReceivedData.Dokumentid);
                            } else {
                                this._clearPdfDocument();
                            }
                        },
                        dataRequested: () => oView.setBusy(true),
                        change: () => oView.setBusy(false)
                    }
                });
            }).catch(error => {
                console.error("Erreur metadata:", error);
                oView.setBusy(false);
            });
        },

        onSave: function () {
            const oView = this.getView();
            const oMainModel = oView.getModel("ZID_DOC_AN_SRV");
            const oBindingContext = oView.getBindingContext("ZID_DOC_AN_SRV");

            if (!oBindingContext) {
                MessageToast.show("Cannot save, no data context found. Please reload the data.");
                console.error("Save failed: No binding context.");
                return;
            }

            if (!oMainModel.hasPendingChanges()) {
                MessageToast.show("No changes to save.");
                return;
            }

            oView.setBusy(true);

            // SubmitChanges pour envoyer les modifications au backend
            oMainModel.submitChanges({
                success: () => {
                    oView.setBusy(false);
                    MessageToast.show("Data saved successfully!");
                    // Rafraîchit le modèle pour mettre à jour toutes les vues (ex: la liste principale)
                    oMainModel.refresh();
                },
                error: (oError) => {
                    oView.setBusy(false);
                    sap.m.MessageBox.error("Error while saving data. Check console for details.");
                    console.error("Submit error:", oError);
                }
            });
        },

        onNavBack: function () {
            const oHistory = History.getInstance();
            const sPreviousHash = oHistory.getPreviousHash();

            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                const oRouter = this.getOwnerComponent().getRouter();
                oRouter.navTo("RouteView1", {}, true);
            }
        },

        _loadPdfDocument: function (sDocumentID) {
            const oHtmlViewer = this.byId("htmlPdfViewer");
            const oDocViewerModel = this.getOwnerComponent().getModel("ZDOC_VIEWER_SRV");

            if (oHtmlViewer && oDocViewerModel && sDocumentID) {
                const sPathPdf = oDocViewerModel.sServiceUrl + "/Document_Set(Documentid='" + sDocumentID + "')/$value";
                const sIframeContent = `<iframe src="${sPathPdf}" style="width: 100%; height: 100%; border: none;" title="PDF Document"></iframe>`;
                oHtmlViewer.setContent(sIframeContent);
            }
        },

        _clearPdfDocument: function () {
            const oHtmlViewer = this.byId("htmlPdfViewer");
            if (oHtmlViewer) {
                oHtmlViewer.setContent('<div style="padding: 1rem;">Document non trouvé ou ID manquant.</div>');
            }
        }

    });
});
