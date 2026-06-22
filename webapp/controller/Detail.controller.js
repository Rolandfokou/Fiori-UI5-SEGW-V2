sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/core/BusyIndicator",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "../model/formatter",
    "sap/m/MessagePopover",
    "sap/m/MessageItem",
    "sap/ui/core/message/Message",
    "sap/ui/core/MessageType"
], function (Controller, History, JSONModel, MessageToast, BusyIndicator, Filter, FilterOperator, formatter, MessagePopover, MessageItem, Message, MessageType) {
    "use strict";

    return Controller.extend("project4.controller.Detail", {

        formatter: formatter,

        /**
         * Initialisierung des Controllers
         */
        onInit: function () {
            this._sAnmerkungsID = "";
            this._oOriginalData = {};

            // Modell für Währungen initialisieren
            const oCurrencyModel = new JSONModel({
                items: [
                    { key: "EUR", text: "EUR" },
                    { key: "USD", text: "USD" },
                    { key: "CHF", text: "CHF" },
                    { key: "GBP", text: "GBP" }
                ]
            });
            this.getView().setModel(oCurrencyModel, "currencies");

            // View-Modell für Zustandsvariablen (PDF-Quelle, Editierbarkeit)
            this.getView().setModel(new JSONModel({
                AnmerkungsID: "",
                pdfSource: "",
                isEditable: true
            }), "view");

            // MessageManager für Validierungsfehlermeldungen einrichten
            var oMessageManager = sap.ui.getCore().getMessageManager(),
                oMessageModel = oMessageManager.getMessageModel();
            this.oMessageModelBinding = oMessageModel.bindList("/");
            this.getView().setModel(oMessageModel, "message");

            // MessagePopover zur Anzeige von Fehlern und Warnungen konfigurieren
            this.oMessagePopover = new MessagePopover({
                items: {
                    path: "message>/",
                    template: new MessageItem({
                        type: "{message>type}",
                        title: "{message>message}"
                    })
                }
            });
            this.getView().byId("messagePopoverBtn").addDependent(this.oMessagePopover);

            // Router-Event registrieren, wenn die Detail-Route aufgerufen wird
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteDetail").attachPatternMatched(this._onObjectMatched, this);
        },

        /**
         * Öffnet oder schließt das Message-Popover
         */
        handleMessagePopoverPress: function (oEvent) {
            this.oMessagePopover.toggle(oEvent.getSource());
        },

        /**
         * Wird aufgerufen, wenn die Route übereinstimmt (Daten laden)
         */
        _onObjectMatched: function (oEvent) {
            const oArguments = oEvent.getParameter("arguments");
            const sAnmerkungsID = oArguments.anmerkungsId;
            const oView = this.getView();
            const oViewModel = oView.getModel("view");
            oViewModel.setProperty("/AnmerkungsID", sAnmerkungsID);

            // PDF-URL für den Dokumenten-Viewer zusammenbauen
            if (sAnmerkungsID) {
                let sServiceUrl = this.getOwnerComponent().getModel("ZDOC_VIEWER_SRV").sServiceUrl;
                if (sServiceUrl && sServiceUrl.slice(-1) !== '/') {
                    sServiceUrl += '/';
                }
                const sPdfUrl = `${sServiceUrl}Document_Set('${encodeURIComponent(sAnmerkungsID)}')/$value`;
                oViewModel.setProperty("/pdfSource", sPdfUrl);
            } else {
                oViewModel.setProperty("/pdfSource", "");
            }

            // OData-Bindung für die Detaildaten
            const oDataModel = this.getOwnerComponent().getModel("ZID_DOC_AN_SRV");
            oDataModel.metadataLoaded().then(() => {
                const sPath = oDataModel.createKey("/ZED_PUSH_ENTRYSet", {
                    Mandt: "100",
                    EntryId: sAnmerkungsID
                });
                oView.bindElement({
                    path: sPath,
                    model: "ZID_DOC_AN_SRV",
                    events: {
                        dataReceived: (oData) => {
                            oView.setBusy(false);
                            const oReceivedData = oData.getParameter("data");
                            if (oReceivedData) {
                                // Kopie der Originaldaten speichern
                                this._oOriginalData = JSON.parse(JSON.stringify(oReceivedData));

                                // Prüfen, ob das Dokument nur im Lesemodus sein darf (Status-Check)
                                const sStatus = oReceivedData.DocumentStatus || oReceivedData.Status;
                                const sStatusClean = sStatus ? sStatus.trim().toLowerCase() : "";

                                // Wenn Status "parked" oder "vorerfasst", Bearbeitung deaktivieren
                                const bIsReadOnly = (sStatusClean === "parked" || sStatusClean === "vorerfasst");
                                oViewModel.setProperty("/isEditable", !bIsReadOnly);

                                // Lieferanteninformationen basierend auf der MwSt-ID nachladen
                                this._fetchSupplierInfo(oReceivedData);
                            } else {
                                MessageToast.show("Keine passenden Daten für ID " + sAnmerkungsID + " gefunden.");
                            }
                        },
                        dataRequested: () => {
                            oView.setBusy(true);
                        }
                    }
                });
            }).catch(error => {
                console.error("Fehler beim Laden der Metadaten:", error);
            });
        },

        /**
         * Ruft Lieferanteninformationen über die Umsatzsteuer-Identnummer ab
         */
        _fetchSupplierInfo: function (oInvoiceData) {
            const sSenderVat = oInvoiceData.SenderVat;
            if (!sSenderVat) {
                return;
            }

            const oDataModel = this.getOwnerComponent().getModel("ZID_DOC_AN_SRV");
            const oView = this.getView();
            const oContext = oView.getBindingContext("ZID_DOC_AN_SRV");

            oDataModel.read("/MACCTX_LIST_Set", {
                filters: [new Filter("taxnumber", FilterOperator.EQ, sSenderVat)],
                success: (oData) => {
                    if (oData.results && oData.results.length > 0) {
                        const oSupplier = oData.results[0];
                        // Lieferantennummer im Hauptmodell aktualisieren
                        if (oContext) {
                            oContext.getModel().setProperty(oContext.getPath() + "/Suppliernummer", oSupplier.Suppliernumber);
                        }
                    }
                },
                error: (oError) => {
                    console.error("Fehler beim Abrufen der Lieferanteninfos:", oError);
                }
            });
        },

        /**
         * Navigation zurück zur vorherigen Seite
         */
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

        /**
         * Speichert die geänderten Daten
         */
        onSave: function () {
            const oView = this.getView();
            const oBindingContext = oView.getBindingContext("ZID_DOC_AN_SRV");
            const oDataModel = this.getOwnerComponent().getModel("ZID_DOC_AN_SRV");
            const oDetailData = oBindingContext.getObject();

            // Pflichtfeldprüfung (Rechnungs-ID)
            if (!oDetailData.InvoiceId) {
                const oMessage = new Message({
                    message: "Rechnungs-ID ist erforderlich.",
                    type: MessageType.Error,
                    target: "/ZED_PUSH_ENTRYSet(Mandt='100',EntryId='" + oDetailData.EntryId + "')/InvoiceId",
                    processor: oDataModel
                });
                sap.ui.getCore().getMessageManager().addMessages(oMessage);
                MessageToast.show("Bitte alle Pflichtfelder ausfüllen.");
                return;
            }

            if (!oBindingContext) {
                MessageToast.show("Speichern nicht möglich: Kein Datenkontext gefunden.");
                return;
            }

            const sPath = oBindingContext.getPath();

            // Bestehende Nachrichten vor dem Speichern löschen
            sap.ui.getCore().getMessageManager().removeAllMessages();

            // Payload für das Update vorbereiten
            const oUpdatePayload = {
                InvoiceId: oDetailData.InvoiceId,
                DateIssue: oDetailData.DateIssue,
                OrderId: oDetailData.OrderId,
                iban: oDetailData.iban,
                AmountDue: oDetailData.AmountDue,
                Currency: oDetailData.Currency,
                TaxRate: oDetailData.TaxRate,
                TotalTax: oDetailData.TotalTax,
                SenderVat: oDetailData.SenderVat,
                Suppliernummer: oDetailData.Suppliernummer,
                AccountNum: oDetailData.AccountNum,
                Status: "vorerfasst"
            };

            oDataModel.update(sPath, oUpdatePayload, {
                bMerge: true,
                success: () => {
                    MessageToast.show("Daten erfolgreich gespeichert!");
                    oDataModel.refresh();
                },
                error: (oError) => {
                    sap.ui.getCore().getMessageManager().removeAllMessages();

                    let sErrorMsg = "Fehler beim Speichern der Daten.";
                    try {
                        const oBody = JSON.parse(oError.responseText);
                        if (oBody && oBody.error && oBody.error.message && oBody.error.message.value) {
                            sErrorMsg = oBody.error.message.value;
                        }

                        // Spezifische Fehlerdetails aus Backend-Exception extrahieren
                        if (sErrorMsg === "An exception was raised" && oBody.error.innererror && oBody.error.innererror.errordetails) {
                            const aDetails = oBody.error.innererror.errordetails;
                            const oDetail = aDetails.find(d => d.message && d.message !== "An exception was raised" && d.severity === "error");
                            if (oDetail) {
                                sErrorMsg = oDetail.message;
                            }
                        }
                    } catch (e) {
                        console.warn("Fehler beim Parsen der Fehlermeldung", e);
                    }

                    // Fehlermeldungen aufteilen und im Popover klassifizieren
                    const aMessages = [];
                    const aParts = sErrorMsg.split('/');

                    aParts.forEach(sPart => {
                        const sText = sPart.trim();
                        if (sText) {
                            let sType = MessageType.Warning; // Standard: Warnung (Gelb)

                            // Kritische Fehler als Error markieren (Rot)
                            // Ajout de la détection pour l'Allemand ("Lieferantennummer") et l'Anglais, car le message dépend de la langue de connexion
                            if (sText.includes("Failed to get vendor number") || sText.includes("Lieferantennummer") || sText.includes("Vendor number")) {
                                sType = MessageType.Error;
                            }

                            aMessages.push(new Message({
                                message: sText,
                                type: sType,
                                processor: oDataModel
                            }));
                        }
                    });

                    // Erfolgsmeldung trotzdem am Ende hinzufügen
                    aMessages.push(new Message({
                        message: "Daten erfolgreich gesendet!",
                        type: MessageType.Success,
                        processor: oDataModel
                    }));

                    sap.ui.getCore().getMessageManager().addMessages(aMessages);

                    // Popover automatisch öffnen bei Fehlern
                    const oPopoverBtn = this.getView().byId("messagePopoverBtn");
                    if (oPopoverBtn && this.oMessagePopover) {
                        this.oMessagePopover.openBy(oPopoverBtn);
                    }
                }
            });
        },

        onValueHelpRequest: function (oEvent) {
            MessageToast.show("Wertehilfe ist in dieser Version nicht implementiert.");
        },

        /**
         * Formatiert das Datum von DD.MM.YYYY nach YYYYMMDD für das SAP-Backend
         */
        onDateChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const sValue = oInput.getValue();
            const oContext = oInput.getBindingContext("ZID_DOC_AN_SRV");

            if (!oContext) { return; }

            const sPath = oContext.getPath();
            const oModel = oContext.getModel();

            if (sValue && sValue.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
                const parts = sValue.split('.');
                const sNewDate = parts[2] + parts[1] + parts[0];
                oModel.setProperty(sPath + "/DateIssue", sNewDate);
            }
        },

        /**
         * Bereinigt Betragsfelder (Tausendertrennzeichen entfernen, Komma zu Punkt)
         */
        onAmountChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const sValue = oInput.getValue();
            const oContext = oInput.getBindingContext("ZID_DOC_AN_SRV");

            if (!oContext) { return; }

            const sPath = oContext.getPath();
            const oModel = oContext.getModel();

            // Entferne '.' und ersetze ',' durch '.' für das OData-Format (Edm.Decimal)
            const sUnformattedValue = sValue.replace(/\./g, '').replace(',', '.');
            oModel.setProperty(sPath + "/AmountDue", sUnformattedValue);
        },

        onTaxRateChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const sValue = oInput.getValue();
            const oContext = oInput.getBindingContext("ZID_DOC_AN_SRV");

            if (!oContext) { return; }

            const sPath = oContext.getPath();
            const oModel = oContext.getModel();

            const sUnformattedValue = sValue.replace(/\./g, '').replace(',', '.');
            oModel.setProperty(sPath + "/TaxRate", sUnformattedValue);
        },

        onTotalTaxChange: function (oEvent) {
            const oInput = oEvent.getSource();
            const sValue = oInput.getValue();
            const oContext = oInput.getBindingContext("ZID_DOC_AN_SRV");

            if (!oContext) { return; }

            const sPath = oContext.getPath();
            const oModel = oContext.getModel();

            const sUnformattedValue = sValue.replace(/\./g, '').replace(',', '.');
            oModel.setProperty(sPath + "/TotalTax", sUnformattedValue);
        }

    });
});