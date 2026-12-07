sap.ui.define([
  "sap/ui/core/mvc/ControllerExtension",
  "sap/ui/core/Icon",
  "sap/m/Dialog",
  "sap/m/Button",
  "sap/m/Text",
  "sap/m/Title",
  "sap/m/VBox",
  "sap/m/MessageStrip",
  "sap/m/MessageBox",
  "sap/ui/unified/FileUploader"
], function (
  ControllerExtension,
  Icon,
  Dialog,
  Button,
  Text,
  Title,
  VBox,
  MessageStrip,
  MessageBox,
  FileUploader
) {
  "use strict";

  const ACTION = "/Upload/com.sap.gateway.srvd.zfi_pay_grp.v0001.uploadExcel(...)";
  const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const XLSX_REGEX = /\.xlsx$/i;

  function readBase64(oFile) {
    return new Promise(function (resolve, reject) {
      const oReader = new FileReader();
      oReader.onload = function () {
        const sResult = oReader.result || "";
        const sBase64 = sResult.includes(",") ? sResult.split(",")[1] : sResult;
        if (!sBase64) {
          reject(new Error("Could not extract file content."));
          return;
        }
        resolve(sBase64);
      };
      oReader.onerror = function () {
        reject(new Error("The file could not be read."));
      };
      oReader.readAsDataURL(oFile);
    });
  }

  function extractErrorMessage(oError) {
    if (!oError) {
      return "An unexpected error occurred during upload.";
    }
    return (
      oError.error?.message ||
      oError.cause?.message ||
      oError.message ||
      String(oError)
    );
  }

  return ControllerExtension.extend("zfipaygrp.ext.controller.GroupingList", {

    override: {
      routing: {
        // Skip refresh on initial load; refresh only when returning to this view
        onAfterBinding: function () {
          if (this._bOpened) {
            this.base.getExtensionAPI().refresh();
          }
          this._bOpened = true;
        }
      }
    },

    openUpload: function () {
      const oView = this.base.getView();
      const oModel = oView.getModel();
      const oExtensionAPI = this.base.getExtensionAPI();
      let oFile;
      let oDialog;
      let oUploader;

      // Returns the currently chosen file: our cached one, else the native input's file
      function getSelectedFile() {
        if (oFile) {
          return oFile;
        }
        const aDomFiles = oUploader && oUploader.oFileUpload && oUploader.oFileUpload.files;
        return (aDomFiles && aDomFiles[0]) || undefined;
      }

      const oUploadButton = new Button({
        text: "Upload and Preview",
        icon: "sap-icon://upload",
        type: "Emphasized",
        enabled: false,
        press: async function () {
          const oTargetFile = getSelectedFile();

          // Separate messages so it is obvious which check failed
          if (!oTargetFile) {
            MessageBox.error("Please choose a file first (build v2).");
            return;
          }
          if (!XLSX_REGEX.test(oTargetFile.name)) {
            MessageBox.error("Only .xlsx files are allowed. Selected: " + oTargetFile.name);
            return;
          }

          oDialog.setBusy(true);
          try {
            const sBase64 = await readBase64(oTargetFile);
            const oOperation = oModel.bindContext(ACTION);

            oOperation.setParameter("Dummy", false);
            oOperation.setParameter("_File", [{
              Attachment: sBase64,
              MimeType: MIME,
              FileName: oTargetFile.name
            }]);

            await oOperation.invoke();

            const oResult = oOperation.getBoundContext().getObject() || {};
            const sUploadUuid = oResult.UploadUuid || oResult.value?.UploadUuid;

            if (!sUploadUuid) {
              throw new Error("Upload succeeded, but no UploadUuid was returned.");
            }

            oDialog.close();

            // Verify parameter names against the "UploadObjectPage" route in manifest.json
            oExtensionAPI.getRouting().navigateToRoute("UploadObjectPage", {
              key: "UploadUuid=" + sUploadUuid + ",IsActiveEntity=false"
            });
          } catch (oError) {
            MessageBox.error(extractErrorMessage(oError));
          } finally {
            if (oDialog && !oDialog.isDestroyed()) {
              oDialog.setBusy(false);
            }
          }
        }
      });

      oUploader = new FileUploader({
        width: "100%",
        fileType: ["xlsx"],
        sameFilenameAllowed: true,
        placeholder: "No file selected",
        buttonText: "Browse",
        change: function (oEvent) {
          const aFiles = oEvent.getParameter("files");
          const oPicked = (aFiles && aFiles[0]) || undefined;

          // Do NOT clear a previously chosen file when the event comes back empty
          // (happens with sameFilenameAllowed / cancelled file dialog)
          if (oPicked) {
            if (!XLSX_REGEX.test(oPicked.name)) {
              oFile = undefined;
              oUploadButton.setEnabled(false);
              MessageBox.error("Only .xlsx files are allowed. Selected: " + oPicked.name);
              return;
            }
            oFile = oPicked;
          }
          oUploadButton.setEnabled(!!getSelectedFile());
        },
        typeMissmatch: function (oEvent) {
          oFile = undefined;
          oUploadButton.setEnabled(false);
          MessageBox.error(
            "Only .xlsx files are allowed. Selected: " + (oEvent.getParameter("fileName") || "")
          );
        }
      });

      const oContent = new VBox({
        alignItems: "Center",
        items: [
          new Icon({
            src: "sap-icon://excel-attachment",
            size: "3rem",
            color: "#107e3e"
          }).addStyleClass("sapUiSmallMarginBottom"),
          new Title({ text: "Select your Excel file" }),
          new Text({ text: "Only .xlsx files. The first sheet is read." })
            .addStyleClass("sapUiTinyMarginTop sapUiSmallMarginBottom"),
          oUploader,
          new MessageStrip({
            text: "Column order: Company Code, Supplier, Name of Supplier, Payables Grouping",
            showIcon: true
          }).addStyleClass("sapUiSmallMarginTop")
        ]
      });

      oDialog = new Dialog({
        title: "Upload Grouping Data",
        contentWidth: "32rem",
        draggable: true,
        content: [oContent],
        beginButton: oUploadButton,
        endButton: new Button({
          text: "Cancel",
          press: function () {
            oDialog.close();
          }
        }),
        afterClose: function () {
          oDialog.destroy();
          oDialog = null;
        }
      });

      oDialog.addStyleClass("sapUiContentPadding");
      oView.addDependent(oDialog);
      oDialog.open();
    }

  });
});